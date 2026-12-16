export function addTask(tasks, text) {
	const newTask = {
		text: text,
		completed: false
	};

	return [...tasks, newTask];
}

export function toggleTask(tasks, task) {
	return tasks.map(function (currentTask) {
		if (currentTask === task) {
			return {
				...currentTask,
				completed: !currentTask.completed
			};
		}

		return currentTask;
	});
}

export function removeTask(tasks, task) {
	return tasks.filter(function (currentTask) {
		return currentTask !== task;
	});
}

export function editTask(tasks, task, newText) {
	return tasks.map(function (currentTask) {
		if (currentTask === task) {
			return {
				...currentTask,
				text: newText
			};
		}

		return currentTask;
	});
}

export function filterTasks(tasks, filter) {
	if (filter === "todo") {
		return tasks.filter(function (task) {
			return !task.completed;
		});
	}

	if (filter === "completed") {
		return tasks.filter(function (task) {
			return task.completed;
		});
	}

	return [...tasks];
}

export function sortTasks(tasks) {
	return [...tasks].sort(function (firstTask, secondTask) {
		if (firstTask.completed !== secondTask.completed) {
			return firstTask.completed ? 1 : -1;
		}

		const firstOrder = Number.isFinite(firstTask.sort_order)
			? firstTask.sort_order
			: Number.MAX_SAFE_INTEGER;
		const secondOrder = Number.isFinite(secondTask.sort_order)
			? secondTask.sort_order
			: Number.MAX_SAFE_INTEGER;

		if (firstOrder !== secondOrder) {
			return firstOrder - secondOrder;
		}

		const firstCreatedAt = firstTask.created_at || "";
		const secondCreatedAt = secondTask.created_at || "";

		if (firstCreatedAt !== secondCreatedAt) {
			return firstCreatedAt < secondCreatedAt ? -1 : 1;
		}

		return String(firstTask.id || "").localeCompare(String(secondTask.id || ""));
	});
}

export function getReorderedTaskIds(tasks, taskId, action) {
	const task = tasks.find(function (currentTask) {
		return String(currentTask.id) === String(taskId);
	});

	if (!task) {
		return [];
	}

	const taskGroup = sortTasks(tasks).filter(function (currentTask) {
		return currentTask.completed === task.completed;
	});
	const taskIndex = taskGroup.findIndex(function (currentTask) {
		return String(currentTask.id) === String(taskId);
	});

	if (action === "top" && taskIndex > 0) {
		taskGroup.unshift(taskGroup.splice(taskIndex, 1)[0]);
	} else if (action === "up" && taskIndex > 0) {
		[taskGroup[taskIndex - 1], taskGroup[taskIndex]] = [
			taskGroup[taskIndex],
			taskGroup[taskIndex - 1]
		];
	} else if (action === "down" && taskIndex < taskGroup.length - 1) {
		[taskGroup[taskIndex], taskGroup[taskIndex + 1]] = [
			taskGroup[taskIndex + 1],
			taskGroup[taskIndex]
		];
	}

	return taskGroup.map(function (currentTask) {
		return currentTask.id;
	});
}

export function countTodo(tasks) {
	return tasks.filter(function (task) {
		return task.completed === false;
	}).length;
}
