import {
	filterTasks,
	sortTasks,
	getReorderedTaskIds,
	countTodo
} from "./tasks.js";
import { renderTasks, renderTodoCount } from "./ui.js";
import {
	signIn,
	signUp,
	processSignupCallback,
	saveSession,
	getValidSession,
	signOut,
	clearSession,
	fetchTasks,
	insertTask,
	reorderTasks,
	updateTaskCompleted,
	updateTaskText,
	deleteTask
} from "./supabase.js";

const loginForm = document.querySelector("#login-form");
const loginSection = document.querySelector("#login-section");
const loginEmail = document.querySelector("#login-email");
const loginPassword = document.querySelector("#login-password");
const loginError = document.querySelector("#login-error");
const signupForm = document.querySelector("#signup-form");
const signupEmail = document.querySelector("#signup-email");
const signupPassword = document.querySelector("#signup-password");
const signupStatus = document.querySelector("#signup-status");
const todoSection = document.querySelector("#todo-section");
const accountMenu = document.querySelector(".account-menu");
const logoutButton = document.querySelector("#logout-button");
const form = document.querySelector("#task-form");
const taskInput = document.querySelector("#new-task");
const taskStatus = document.querySelector("#task-status");
const filterButtons = document.querySelectorAll("[data-filter]");
let tasks = [];
let currentFilter = "all";

function updateAuthUI(isAuthenticated) {
	loginSection.hidden = isAuthenticated;
	todoSection.hidden = !isAuthenticated;
	accountMenu.hidden = !isAuthenticated;
	logoutButton.hidden = !isAuthenticated;
}

function renderCurrentTasks() {
	const visibleTasks = sortTasks(filterTasks(tasks, currentFilter));
	renderTodoCount(countTodo(tasks));
	renderTasks(visibleTasks, taskCallbacks);
}

function handleToggle(task) {
	updateTaskCompleted(task.id, !task.completed)
		.then(function (updatedTask) {
			tasks = tasks.map(function (currentTask) {
				return currentTask.id === updatedTask.id ? updatedTask : currentTask;
			});
			renderCurrentTasks();
		})
		.catch(function (error) {
			console.error("Nie udało się zaktualizować statusu zadania w Supabase:", error.message);
			renderCurrentTasks();
		});

	return task;
}

function handleDelete(task) {
	deleteTask(task.id)
		.then(function (deletedTask) {
			tasks = tasks.filter(function (currentTask) {
				return currentTask.id !== deletedTask.id;
			});
			renderCurrentTasks();
		})
		.catch(function (error) {
			console.error("Nie udało się usunąć zadania z Supabase:", error.message);
			renderCurrentTasks();
		});
}

function handleEdit(task, newText) {
	updateTaskText(task.id, newText)
		.then(function (updatedTask) {
			tasks = tasks.map(function (currentTask) {
				return currentTask.id === updatedTask.id ? updatedTask : currentTask;
			});
			renderCurrentTasks();
		})
		.catch(function (error) {
			console.error("Nie udało się zaktualizować tekstu zadania w Supabase:", error.message);
			renderCurrentTasks();
		});

	return task;
}

async function handleReorder(task, action) {
	const taskIds = getReorderedTaskIds(tasks, task.id, action).map(String);
	const currentTaskIds = sortTasks(tasks)
		.filter(function (currentTask) {
			return currentTask.completed === task.completed;
		})
		.map(function (currentTask) {
			return String(currentTask.id);
		});
	const hasChanged = taskIds.some(function (taskId, index) {
		return taskId !== currentTaskIds[index];
	});

	if (!hasChanged) {
		return;
	}

	taskStatus.textContent = "";

	try {
		await reorderTasks(taskIds);
		tasks = await fetchTasks();
		renderCurrentTasks();
	} catch (error) {
		taskStatus.textContent = "Nie udało się zmienić kolejności zadań. Spróbuj ponownie.";
		console.error("Nie udało się zapisać kolejności zadań w Supabase:", error.message);
	}
}

const taskCallbacks = {
	onToggle: handleToggle,
	onDelete: handleDelete,
	onEdit: handleEdit,
	onReorder: handleReorder
};

filterButtons.forEach(function (button) {
	button.addEventListener("click", function () {
		currentFilter = button.dataset.filter;
		filterButtons.forEach(function (filterButton) {
			filterButton.setAttribute("aria-pressed", String(filterButton === button));
		});
		renderCurrentTasks();
	});
});

async function initializeTasks() {
	let session;

	try {
		session = await getValidSession();
	} catch (error) {
		updateAuthUI(false);
		tasks = [];
		renderCurrentTasks();
		console.error("Nie udało się zainicjalizować sesji lub pobrać zadań:", error.message);
		return;
	}

	if (!session) {
		updateAuthUI(false);
		tasks = [];
		return;
	}

	updateAuthUI(true);

	try {
		tasks = await fetchTasks();
	} catch (error) {
		tasks = [];
		renderCurrentTasks();
		console.error("Nie udało się zainicjalizować sesji lub pobrać zadań:", error.message);
		return;
	}

	renderCurrentTasks();
}

async function initializeApp() {
	try {
		const session = await processSignupCallback();

		if (session) {
			saveSession(session);
		}
	} catch (error) {
		signupStatus.textContent = "Nie udało się dokończyć potwierdzenia e-maila. Spróbuj zalogować się ręcznie.";
	}

	await initializeTasks();
}

initializeApp();

loginForm.addEventListener("submit", async function (event) {
	event.preventDefault();
	loginError.textContent = "";

	try {
		const session = await signIn(loginEmail.value, loginPassword.value);
		saveSession(session);
		updateAuthUI(true);
		console.log("Zalogowano użytkownika", session.user.id);
		tasks = await fetchTasks();
		renderCurrentTasks();
		loginPassword.value = "";
	} catch (error) {
		loginError.textContent = error.message;
	}
});

signupForm.addEventListener("submit", async function (event) {
	event.preventDefault();
	signupStatus.textContent = "";

	const email = signupEmail.value;
	const password = signupPassword.value;

	try {
		const signupResponse = await signUp(email, password);
		const hasActiveSession = Boolean(
			signupResponse &&
			signupResponse.access_token &&
			signupResponse.refresh_token
		);

		if (!hasActiveSession) {
			signupStatus.textContent = "Konto zostało utworzone. Sprawdź pocztę i potwierdź adres e-mail, a następnie zaloguj się.";
			return;
		}

		saveSession(signupResponse);
		updateAuthUI(true);
		tasks = await fetchTasks();
		renderCurrentTasks();
		signupForm.reset();
	} catch (error) {
		signupStatus.textContent = error instanceof Error
			? error.message
			: "Nie udało się utworzyć konta. Spróbuj ponownie.";
	}
});

logoutButton.addEventListener("click", async function () {
	accountMenu.open = false;

	try {
		const session = await getValidSession();

		if (session && session.access_token) {
			await signOut(session.access_token);
		}
	} catch (error) {
		console.error("Nie udało się wylogować użytkownika z Supabase:", error.message);
	} finally {
		clearSession();
		tasks = [];
		renderCurrentTasks();
		updateAuthUI(false);
	}
});

form.addEventListener("submit", async function (event) {
	event.preventDefault();

	const taskText = taskInput.value.trim();

	if (taskText === "") {
		return;
	}

	try {
		const createdTask = await insertTask(taskText);
		tasks = [...tasks, createdTask];
		renderCurrentTasks();
		taskInput.value = "";
	} catch (error) {
		console.error("Nie udało się zapisać zadania w Supabase:", error);
	}
});
