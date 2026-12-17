// pnpm check:pre-merge: runs the pre-merge pipeline, then posts a commit
// status per task to the pull request's head commit. The statuses can't come
// from pipeline tasks, because pnpm skips a task when a task it depends on
// fails; only a step after the pipeline sees every result.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import process from "node:process";
import {
	type CommitStatus,
	commitStatuses,
	isRunOf,
	scriptedTasks,
} from "./run-report.ts";

const repoRoot = join(import.meta.dirname, "../../..");
const pipelineName = "pre-merge";
const pipeline = [
	"pipeline",
	pipelineName,
	"--full",
	"--include-workspace-root",
];

const run = (command: string, args: readonly string[]) =>
	spawnSync(command, args, { cwd: repoRoot, encoding: "utf8" });

const report = (message: string): void => {
	process.stderr.write(`report-ci-status: ${message}\n`);
};

const readJson = (file: string): unknown =>
	JSON.parse(readFileSync(file, "utf8"));

/**
 * Why the statuses can't be posted for this commit, if they can't: they
 * belong to the pull request's head commit, and say what was checked only
 * when that commit is what the working tree holds.
 */
const reasonNotToPost = (head: string): string | null => {
	const pr = run("gh", [
		"pr",
		"view",
		"--json",
		"headRefOid",
		"--jq",
		".headRefOid",
	]);
	if (pr.status !== 0) {
		return "this branch has no pull request; open one with `gh pr create`.";
	}
	if (pr.stdout.trim() !== head) {
		return "HEAD isn't the pull request's head commit; push the branch first.";
	}
	if (run("git", ["status", "--porcelain"]).stdout.trim() !== "") {
		return "the working tree has uncommitted changes; commit or stash them first.";
	}
	return null;
};

/** The run directories of every workspace's pipeline runs. */
const runDirs = (): string[] => {
	const pipelines = join(
		run("pnpm", ["cache", "path"]).stdout.trim(),
		"pipeline",
	);
	if (!existsSync(pipelines)) {
		return [];
	}
	return readdirSync(pipelines).flatMap((workspace) => {
		const runs = join(pipelines, workspace, "runs");
		if (!existsSync(runs)) {
			return [];
		}
		return readdirSync(runs).map((runId) => join(runs, runId));
	});
};

/**
 * The directory of this pipeline's newest run on the commit that started no
 * earlier than `since` (ms). Run ids start with the run's start time in ms.
 */
const latestRunDir = (revision: string, since: number): string | undefined =>
	runDirs()
		.filter((dir) => {
			const startedAt = Number.parseInt(basename(dir), 10);
			const summary = join(dir, "summary.json");
			return (
				startedAt >= since &&
				existsSync(summary) &&
				isRunOf(readJson(summary), pipelineName, revision)
			);
		})
		.sort((a, b) => basename(a).localeCompare(basename(b)))
		.at(-1);

const statusesOf = (dir: string): CommitStatus[] => {
	const dryRun = run("pnpm", [...pipeline, "--dry-run", "--json"]);
	return commitStatuses(
		readJson(join(dir, "summary.json")),
		scriptedTasks(JSON.parse(dryRun.stdout)),
	);
};

const post = (sha: string, status: CommitStatus): boolean => {
	const posted = run("gh", [
		"api",
		"--method",
		"POST",
		`repos/{owner}/{repo}/statuses/${sha}`,
		"--silent",
		"-f",
		`state=${status.state}`,
		"-f",
		`context=${status.context}`,
		"-f",
		`description=${status.description}`,
	]);
	if (posted.status !== 0) {
		report(`couldn't post "${status.context}": ${posted.stderr.trim()}`);
	}
	return posted.status === 0;
};

const main = (): boolean => {
	const head = run("git", ["rev-parse", "HEAD"]).stdout.trim();
	const notPosting = reasonNotToPost(head);
	const startedAt = Date.now();
	const pipelineRun = spawnSync("pnpm", pipeline, {
		cwd: repoRoot,
		stdio: "inherit",
	});
	if (notPosting !== null) {
		report(`statuses not posted: ${notPosting}`);
		return false;
	}
	const dir = latestRunDir(head, startedAt);
	if (dir === undefined) {
		report("statuses not posted: found no report of this pipeline run.");
		return false;
	}
	const statuses = statusesOf(dir);
	const posted = statuses.filter((status) => post(head, status));
	process.stdout.write(
		`report-ci-status: posted ${posted.length} of ${statuses.length} statuses to ${head}\n`,
	);
	return (
		pipelineRun.status === 0 &&
		statuses.length > 0 &&
		posted.length === statuses.length &&
		statuses.every((status) => status.state === "success")
	);
};

if (!main()) {
	process.exitCode = 1;
}
