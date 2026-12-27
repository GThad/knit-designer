import { readFileSync } from "node:fs";
import process from "node:process";
import { parseArgs } from "node:util";
import { ownedFiles, parseCodeowners } from "./codeowners.ts";

function main(): void {
	const { values } = parseArgs({
		options: { codeowners: { type: "string" } },
	});

	if (values.codeowners === undefined) {
		process.stderr.write(
			"determine-risk: give the CODEOWNERS file with --codeowners.\n",
		);
		process.exitCode = 1;
	} else {
		// A missing or unreadable CODEOWNERS file throws, and an empty one is
		// an error too, so the gate fails closed instead of finding nothing
		// owned.
		const rules = parseCodeowners(readFileSync(values.codeowners, "utf8"));
		if (rules.length === 0) {
			throw new Error(`${values.codeowners} has no rules`);
		}
		const files = readFileSync(process.stdin.fd, "utf8")
			.split("\n")
			.filter((file) => file !== "");
		for (const file of ownedFiles(rules, files)) {
			process.stdout.write(`${file}\n`);
		}
	}
}

main();
