interface CheckStatus {
	readonly context: string;
	readonly passed: boolean;
	readonly description: string;
}

interface TaskResult {
	readonly status: unknown;
	readonly duration?: unknown;
}

const msPerSecond = 1000;
const checkSuffix = /:check$/u;

const isTaskResult = (value: unknown): value is TaskResult =>
	typeof value === "object" && value !== null && "status" in value;

const tasksOf = (summary: unknown): [string, unknown][] => {
	if (
		typeof summary === "object" &&
		summary !== null &&
		"tasks" in summary &&
		typeof summary.tasks === "object" &&
		summary.tasks !== null
	) {
		return Object.entries(summary.tasks);
	}
	return [];
};

const describe = (result: TaskResult): string => {
	if (result.status === "passed" && typeof result.duration === "number") {
		return `Passed in ${(result.duration / msPerSecond).toFixed(1)} s`;
	}
	if (result.status === "skipped") {
		return "Skipped: a check it depends on failed";
	}
	return "Failed";
};

/**
 * One status per check task in a pnpm pipeline run's summary.json, named by
 * the task's script without its `:check` suffix. Tasks whose script starts
 * with `status:` post statuses themselves and are left out.
 */
const checkStatuses = (summary: unknown): CheckStatus[] =>
	tasksOf(summary).flatMap(([task, result]) => {
		const script = task.slice(task.indexOf("#") + 1);
		if (script.startsWith("status:") || !isTaskResult(result)) {
			return [];
		}
		return [
			{
				context: script.replace(checkSuffix, ""),
				passed: result.status === "passed",
				description: describe(result),
			},
		];
	});

export { checkStatuses };
