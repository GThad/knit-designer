// Reads the report pnpm writes for each `pnpm pipeline` run, in
// <pnpm cache path>/pipeline/<workspace>/runs/<run id>/: its summary.json holds
// each task's result. Tasks are named `<project directory>#<script>`, with `.`
// for the workspace root.

/** A commit status, as GitHub's statuses API takes it. */
interface CommitStatus {
	readonly context: string;
	readonly state: "success" | "failure" | "error";
	readonly description: string;
}

const msPerSecond = 1000;

const has = <Key extends string>(
	value: unknown,
	key: Key,
): value is Record<Key, unknown> =>
	typeof value === "object" && value !== null && key in value;

/**
 * The tasks of a run that have a script to run, from the output of
 * `pnpm pipeline --dry-run --json`. pnpm also lists a pipeline task for each
 * project without its script, and reports it skipped.
 */
const scriptedTasks = (dryRun: unknown): Set<string> => {
	if (!(has(dryRun, "tasks") && Array.isArray(dryRun.tasks))) {
		return new Set();
	}
	return new Set(
		dryRun.tasks.flatMap((task: unknown) => {
			if (
				has(task, "missingScript") &&
				has(task, "project") &&
				has(task, "script") &&
				task.missingScript === false
			) {
				return [`${String(task.project)}#${String(task.script)}`];
			}
			return [];
		}),
	);
};

/** Whether a summary.json is of the given pipeline's run on a commit. */
const isRunOf = (
	summary: unknown,
	pipeline: string,
	revision: string,
): boolean =>
	has(summary, "pipeline") &&
	has(summary, "revision") &&
	summary.pipeline === pipeline &&
	summary.revision === revision;

const contextOf = (task: string): string => {
	const separator = task.indexOf("#");
	const project = task.slice(0, separator);
	const script = task.slice(separator + 1);
	if (project === ".") {
		return `root / ${script}`;
	}
	return `${project} / ${script}`;
};

const passed = (
	result: Record<"status", unknown>,
): Pick<CommitStatus, "state" | "description"> => {
	if (has(result, "duration") && typeof result.duration === "number") {
		const seconds = (result.duration / msPerSecond).toFixed(1);
		return { state: "success", description: `Passed in ${seconds} s` };
	}
	return { state: "success", description: "Passed" };
};

const statusOf = (
	result: unknown,
): Pick<CommitStatus, "state" | "description"> => {
	if (!has(result, "status")) {
		return { state: "error", description: "No result" };
	}
	if (result.status === "passed") {
		return passed(result);
	}
	// pnpm skips a task when a task it depends on failed; tasks without a
	// script are left out before this.
	if (result.status === "skipped") {
		return {
			state: "error",
			description: "Skipped: a check it depends on failed",
		};
	}
	return { state: "failure", description: "Failed" };
};

/**
 * One status per task of a run that has a script, named
 * `<project> / <script>` (`root` for the workspace root), in order of name.
 */
const commitStatuses = (
	summary: unknown,
	scripted: ReadonlySet<string>,
): CommitStatus[] => {
	if (
		!has(summary, "tasks") ||
		typeof summary.tasks !== "object" ||
		summary.tasks === null
	) {
		return [];
	}
	return Object.entries(summary.tasks)
		.filter(([task]) => scripted.has(task))
		.map(([task, result]) => ({
			context: contextOf(task),
			...statusOf(result),
		}))
		.sort((a, b) => a.context.localeCompare(b.context));
};

export type { CommitStatus };
export { commitStatuses, isRunOf, scriptedTasks };
