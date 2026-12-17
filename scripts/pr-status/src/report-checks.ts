// Runs after the pre-merge pipeline, outside it: a task that depends on a
// failed check never runs, so only a step after the pipeline can report
// failures. It reads the summary pnpm wrote for this commit's run.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { checkStatuses } from "./check-results.ts";
import { currentPullRequest, postStatus, runTask } from "./pull-request.ts";

// Where pnpm keeps pipeline runs by default on Linux:
// ~/.cache/pnpm/pipeline/<workspace>/runs/<run>/.
const pipelineCache = join(homedir(), ".cache/pnpm/pipeline");

const runDirs = (): string[] => {
	if (!existsSync(pipelineCache)) {
		return [];
	}
	return readdirSync(pipelineCache).flatMap((workspace) => {
		const runs = join(pipelineCache, workspace, "runs");
		if (!existsSync(runs)) {
			return [];
		}
		return readdirSync(runs).map((run) => join(runs, run));
	});
};

interface RunSummary {
	readonly runId: string;
	readonly pipeline: unknown;
	readonly revision: unknown;
}

const isRunSummary = (value: unknown): value is RunSummary =>
	typeof value === "object" &&
	value !== null &&
	"runId" in value &&
	typeof value.runId === "string" &&
	"pipeline" in value &&
	"revision" in value;

/** The newest run's summary for this commit, if that run was pre-merge. */
const latestPreMergeSummary = (revision: string): RunSummary | null => {
	const summaries = runDirs()
		.map((dir) => join(dir, "summary.json"))
		.filter((file) => existsSync(file))
		.map((file): unknown => JSON.parse(readFileSync(file, "utf8")))
		.filter(isRunSummary)
		.filter((summary) => summary.revision === revision);
	// Run ids start with the run's start time in milliseconds, newest last.
	summaries.sort((a, b) => a.runId.localeCompare(b.runId));
	const latest = summaries.at(-1);
	if (latest?.pipeline === "pre-merge") {
		return latest;
	}
	return null;
};

runTask("status:checks", () => {
	const pr = currentPullRequest();
	const statuses = checkStatuses(latestPreMergeSummary(pr.headRefOid));
	if (statuses.length === 0) {
		process.stderr.write(
			"status:checks: found no pre-merge pipeline run for this commit; run pnpm check:pre-merge.\n",
		);
		return false;
	}
	for (const status of statuses) {
		postStatus(
			pr.headRefOid,
			status.context,
			status.passed,
			status.description,
		);
	}
	return statuses.every((status) => status.passed);
});
