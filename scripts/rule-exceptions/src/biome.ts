import { findNodeAtLocation, type Node } from "jsonc-parser";
import type { RuleException } from "./exception.ts";
import { entries, firstReason, type JsoncFile, propertyOf } from "./jsonc.ts";

const biomeTools = ["linter", "formatter", "assist"] as const;

/**
 * One part of a Biome config: the top level, or one entry of `overrides`.
 * `scope` names the files an override covers, and `reason` is the comment on
 * the whole part.
 */
interface Section {
	readonly json: JsoncFile;
	readonly node: Node;
	readonly scope: string;
	readonly reason: string;
}

const report = (
	section: Section,
	node: Node,
	what: string,
	...reasons: string[]
): RuleException =>
	section.json.exception(
		node,
		"Biome",
		`${what}${section.scope}`,
		firstReason(...reasons, section.reason),
	);

/** `linter`, `formatter` or `assist` set to `"enabled": false`. */
const toolsOff = (section: Section): RuleException[] =>
	biomeTools.flatMap((tool) => {
		const enabled = findNodeAtLocation(section.node, [tool, "enabled"]);
		if (enabled?.value !== false) {
			return [];
		}
		return [
			report(
				section,
				enabled,
				`${tool} off`,
				section.json.commentAbove(propertyOf(enabled)),
			),
		];
	});

const ruleLevel = (value: Node): unknown => {
	if (value.type === "object") {
		return findNodeAtLocation(value, ["level"])?.value;
	}
	return value.value;
};

/** A rule group, or each rule in it, set below error level. */
const groupBelowError = (
	section: Section,
	group: string,
	value: Node,
): RuleException[] => {
	const groupReason = section.json.commentAbove(propertyOf(value));
	if (value.type === "string") {
		if (group === "preset" || value.value === "error") {
			return [];
		}
		return [report(section, value, `${group} ${value.value}`, groupReason)];
	}
	return entries(value).flatMap(([rule, ruleValue]) => {
		const level = ruleLevel(ruleValue);
		if (typeof level !== "string" || level === "error") {
			return [];
		}
		return [
			report(
				section,
				ruleValue,
				`${group}/${rule} ${level}`,
				section.json.commentAbove(propertyOf(ruleValue)),
				groupReason,
			),
		];
	});
};

const sectionExceptions = (section: Section): RuleException[] => [
	...toolsOff(section),
	...entries(findNodeAtLocation(section.node, ["linter", "rules"])).flatMap(
		([group, value]) => groupBelowError(section, group, value),
	),
];

/** Paths excluded with a `!` pattern in `files.includes`. */
const excludedPaths = (json: JsoncFile): RuleException[] => {
	const includes = findNodeAtLocation(json.root, ["files", "includes"]);
	return (includes?.children ?? [])
		.filter(
			(pattern) =>
				typeof pattern.value === "string" && pattern.value.startsWith("!"),
		)
		.map((pattern) =>
			json.exception(
				pattern,
				"Biome",
				`excludes ${String(pattern.value).slice(1)} from every check`,
				firstReason(
					json.commentAbove(pattern),
					json.commentAbove(propertyOf(includes)),
				),
			),
		);
};

const overrideSection = (json: JsoncFile, override: Node): Section => {
	const patterns = findNodeAtLocation(override, ["includes"])?.children ?? [];
	let scope = "";
	if (patterns.length > 0) {
		scope = ` for ${patterns.map((pattern) => String(pattern.value)).join(", ")}`;
	}
	const [firstProperty] = override.children ?? [];
	return {
		json,
		node: override,
		scope,
		reason: firstReason(
			json.commentAbove(override),
			json.commentAbove(firstProperty),
		),
	};
};

/**
 * Biome settings that switch checks off: paths excluded from every check,
 * and, at the top level and in each override, a tool turned off or rules set
 * below error level.
 */
export const biomeExceptions = (json: JsoncFile): RuleException[] => [
	...excludedPaths(json),
	...sectionExceptions({ json, node: json.root, scope: "", reason: "" }),
	...(findNodeAtLocation(json.root, ["overrides"])?.children ?? []).flatMap(
		(override) => sectionExceptions(overrideSection(json, override)),
	),
];
