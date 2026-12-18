import { basename } from "node:path";
import { findNodeAtLocation, type Node } from "jsonc-parser";
import { biomeExceptions } from "./biome.ts";
import type { RuleException } from "./exception.ts";
import { entries, firstReason, JsoncFile, propertyOf } from "./jsonc.ts";

/**
 * The strictest value of each TypeScript option that turns a check on or
 * off. A tsconfig that sets one of them to anything else weakens the check.
 */
// biome-ignore-start lint/security/noSecrets: these are TypeScript option names, not secrets.
const strictOptions: ReadonlyMap<string, boolean> = new Map([
	["strict", true],
	["noImplicitAny", true],
	["strictNullChecks", true],
	["strictFunctionTypes", true],
	["strictBindCallApply", true],
	["strictPropertyInitialization", true],
	["strictBuiltinIteratorReturn", true],
	["noImplicitThis", true],
	["useUnknownInCatchVariables", true],
	["alwaysStrict", true],
	["noUncheckedIndexedAccess", true],
	["exactOptionalPropertyTypes", true],
	["noPropertyAccessFromIndexSignature", true],
	["noImplicitOverride", true],
	["noImplicitReturns", true],
	["noFallthroughCasesInSwitch", true],
	["noUnusedLocals", true],
	["noUnusedParameters", true],
	["allowUnreachableCode", false],
	["allowUnusedLabels", false],
	["noUncheckedSideEffectImports", true],
	["erasableSyntaxOnly", true],
	["verbatimModuleSyntax", true],
	["isolatedModules", true],
	["forceConsistentCasingInFileNames", true],
	["skipLibCheck", false],
]);
// biome-ignore-end lint/security/noSecrets: these are TypeScript option names, not secrets.

const tsconfigExceptions = (json: JsoncFile): RuleException[] =>
	entries(findNodeAtLocation(json.root, ["compilerOptions"]))
		.filter(
			([option, value]) =>
				strictOptions.has(option) && strictOptions.get(option) !== value.value,
		)
		.map(([option, value]) =>
			json.exception(
				value,
				"TypeScript",
				`${option}: ${String(value.value)}`,
				json.commentAbove(propertyOf(value)),
			),
		);

const knipIgnored = (
	json: JsoncFile,
	name: string,
	value: Node,
): RuleException[] => {
	const reason = json.commentAbove(propertyOf(value));
	let items = [value];
	if (value.type === "array") {
		items = value.children ?? [];
	}
	return items
		.filter((item) => item.value !== false && item.value !== "")
		.map((item) =>
			json.exception(
				item,
				"Knip",
				`${name}: ${String(item.value)}`,
				firstReason(json.commentAbove(item), reason),
			),
		);
};

const knipRulesBelowError = (
	json: JsoncFile,
	name: string,
	value: Node,
): RuleException[] => {
	const reason = json.commentAbove(propertyOf(value));
	return entries(value)
		.filter(([, level]) => level.value !== "error")
		.map(([rule, level]) =>
			json.exception(
				level,
				"Knip",
				`${name}.${rule}: ${String(level.value)}`,
				firstReason(json.commentAbove(propertyOf(level)), reason),
			),
		);
};

/**
 * Knip settings that hide findings, anywhere in a Knip config (workspace
 * settings included): `ignore*` and `exclude` entries, and `rules` below
 * error level.
 */
const knipExceptions = (
	json: JsoncFile,
	object: Node | undefined,
	path = "",
): RuleException[] =>
	entries(object).flatMap(([key, value]) => {
		const name = `${path}${key}`;
		if (key.startsWith("ignore") || key === "exclude") {
			return knipIgnored(json, name, value);
		}
		if (key === "rules") {
			return knipRulesBelowError(json, name, value);
		}
		return knipExceptions(json, value, `${name}.`);
	});

const knipConfigNames = new Set([
	"knip.json",
	"knip.jsonc",
	".knip.json",
	".knip.jsonc",
]);

/** Whether a file is a config file that `configExceptions` reads. */
export const isConfigFile = (file: string): boolean => {
	const name = basename(file);
	return (
		name === "biome.json" ||
		name === "biome.jsonc" ||
		(name.startsWith("tsconfig") && name.endsWith(".json")) ||
		knipConfigNames.has(name) ||
		name === "package.json"
	);
};

/**
 * Finds the exceptions set in a config file: Biome rules turned off or
 * lowered and paths excluded, TypeScript strictness options weakened, and
 * Knip findings ignored (in a Knip config or package.json's `knip` field).
 */
export const configExceptions = (
	file: string,
	text: string,
): RuleException[] => {
	const json = new JsoncFile(file, text);
	const name = basename(file);
	if (name.startsWith("biome.")) {
		return biomeExceptions(json);
	}
	if (name.startsWith("tsconfig")) {
		return tsconfigExceptions(json);
	}
	if (name === "package.json") {
		return knipExceptions(json, findNodeAtLocation(json.root, ["knip"]));
	}
	return knipExceptions(json, json.root);
};
