export function renderTask(task, callbacks, moveOptions) {
	const taskItem = document.createElement("li");
	function showTaskView() {
		const taskLabel = document.createElement("label");
		const taskCheckbox = document.createElement("input");
		const taskText = document.createElement("span");
		const taskMenu = document.createElement("details");
		const taskMenuToggle = document.createElement("summary");
		const taskMenuPanel = document.createElement("div");
		const moveToTopButton = document.createElement("button");
		const moveUpButton = document.createElement("button");
		const moveDownButton = document.createElement("button");
		const menuDivider = document.createElement("div");
		const editButton = document.createElement("button");
		const deleteButton = document.createElement("button");

		taskItem.innerHTML = "";
		taskItem.classList.remove("editing");
		taskCheckbox.type = "checkbox";
		taskCheckbox.checked = task.completed;
		taskCheckbox.className = "task-checkbox";
		taskLabel.appendChild(taskCheckbox);
		taskText.className = "task-text";
		taskText.textContent = task.text;
		taskLabel.className = "task-label";
		taskLabel.appendChild(taskText);
		taskItem.appendChild(taskLabel);

		taskMenu.className = "task-menu";
		taskMenuToggle.setAttribute("aria-label", `Opcje zadania: ${task.text}`);
		taskMenuToggle.title = "Opcje zadania";
		taskMenuToggle.textContent = "⋮";
		taskMenu.appendChild(taskMenuToggle);

		taskMenuPanel.className = "task-menu-panel";
		moveToTopButton.type = "button";
		moveToTopButton.textContent = "Top";
		moveToTopButton.disabled = !moveOptions.canMoveUp;
		moveUpButton.type = "button";
		moveUpButton.textContent = "Up";
		moveUpButton.disabled = !moveOptions.canMoveUp;
		moveDownButton.type = "button";
		moveDownButton.textContent = "Down";
		moveDownButton.disabled = !moveOptions.canMoveDown;
		menuDivider.className = "task-menu-divider";
		menuDivider.setAttribute("role", "separator");
		editButton.type = "button";
		editButton.textContent = "Edytuj";
		editButton.className = "edit-button";
		deleteButton.type = "button";
		deleteButton.textContent = "Usuń";
		deleteButton.className = "delete-button";
		taskMenuPanel.appendChild(moveToTopButton);
		taskMenuPanel.appendChild(moveUpButton);
		taskMenuPanel.appendChild(moveDownButton);
		taskMenuPanel.appendChild(menuDivider);
		taskMenuPanel.appendChild(editButton);
		taskMenuPanel.appendChild(deleteButton);
		taskMenu.appendChild(taskMenuPanel);
		taskItem.appendChild(taskMenu);

		taskItem.classList.toggle("completed", task.completed);

		taskCheckbox.addEventListener("change", function () {
			task = callbacks.onToggle(task);
			taskItem.classList.toggle("completed", task.completed);
		});

		moveToTopButton.addEventListener("click", function () {
			taskMenu.open = false;
			callbacks.onReorder(task, "top");
		});

		moveUpButton.addEventListener("click", function () {
			taskMenu.open = false;
			callbacks.onReorder(task, "up");
		});

		moveDownButton.addEventListener("click", function () {
			taskMenu.open = false;
			callbacks.onReorder(task, "down");
		});

		editButton.addEventListener("click", function () {
			taskMenu.open = false;
			showEditView();
		});

		deleteButton.addEventListener("click", function () {
			taskMenu.open = false;
			callbacks.onDelete(task);
			taskItem.remove();
		});
	}

	function showEditView() {
		const editInput = document.createElement("input");
		const saveButton = document.createElement("button");
		const cancelButton = document.createElement("button");
		const editControls = document.createElement("div");

		taskItem.innerHTML = "";
		taskItem.classList.add("editing");
		editInput.type = "text";
		editInput.value = task.text;
		editInput.className = "edit-input";
		editInput.setAttribute("aria-label", "Treść zadania");
		taskItem.appendChild(editInput);

		saveButton.type = "button";
		saveButton.textContent = "Zapisz";
		saveButton.className = "save-button";
		cancelButton.type = "button";
		cancelButton.textContent = "Anuluj";
		cancelButton.className = "cancel-button";
		editControls.className = "edit-controls";
		editControls.appendChild(saveButton);
		editControls.appendChild(cancelButton);
		taskItem.appendChild(editControls);

		saveButton.addEventListener("click", function () {
			const newText = editInput.value.trim();

			if (newText === "") {
				editInput.focus();
				return;
			}

			task = callbacks.onEdit(task, newText);
		});

		cancelButton.addEventListener("click", showTaskView);
		editInput.focus();
	}

	showTaskView();

	document.querySelector("#task-list").appendChild(taskItem);
}

document.addEventListener("click", function (event) {
	document.querySelectorAll(".task-menu[open]").forEach(function (menu) {
		if (!menu.contains(event.target)) {
			menu.open = false;
		}
	});

	const accountMenu = document.querySelector(".account-menu[open]");

	if (accountMenu && !accountMenu.contains(event.target)) {
		accountMenu.open = false;
	}
});

document.addEventListener("keydown", function (event) {
	if (event.key !== "Escape") {
		return;
	}

	document.querySelectorAll(".task-menu[open], .account-menu[open]").forEach(function (menu) {
		menu.open = false;
		menu.querySelector("summary").focus();
	});
});

export function renderTasks(tasks, callbacks) {
	const taskList = document.querySelector("#task-list");
	taskList.innerHTML = "";

	tasks.forEach(function (task) {
		const taskGroup = tasks.filter(function (currentTask) {
			return currentTask.completed === task.completed;
		});
		const groupIndex = taskGroup.findIndex(function (currentTask) {
			return String(currentTask.id) === String(task.id);
		});

		renderTask(task, callbacks, {
			canMoveUp: groupIndex > 0,
			canMoveDown: groupIndex < taskGroup.length - 1
		});
	});
}

export function renderTodoCount(count) {
	const todoCount = document.querySelector("#todo-count");
	todoCount.textContent = `Do zrobienia: ${count}`;
}
