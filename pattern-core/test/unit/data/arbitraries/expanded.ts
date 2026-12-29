import type { fc } from "@fast-check/vitest";
import type { ExpandedPattern } from "../../../../src/index.ts";
import { expanded } from "../expanded.ts";
import { WORKABLE_PATTERNS } from "./workable.ts";

/** Patterns in one size whose every row can be worked, with their rows written out. */
const EXPANDED_PATTERNS: fc.Arbitrary<ExpandedPattern> =
	WORKABLE_PATTERNS.map(expanded);

export { EXPANDED_PATTERNS };
