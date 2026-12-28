import { fc } from "@fast-check/vitest";
import { describe, expect, it } from "vitest";
import { PATTERNS } from "./arbitraries.ts";
import { UNION_VARIANTS, unionVariantsIn } from "./unions.ts";

// The properties of read and write over PATTERNS hold only for what it
// generates, so it is checked to reach every variant of every union.

/**
 * Patterns enough to reach every variant: the rarest, a hold's or repeat's
 * times `untilMarker`, was missed in 1 of 50 runs of 100 and none of 50 runs
 * of 200.
 */
const SAMPLES = 300;

describe("PATTERNS", () => {
	describe(`${SAMPLES} patterns`, () => {
		it("have every variant of every union in the format", async () => {
			const patterns = await fc.sample(PATTERNS, { numRuns: SAMPLES });

			const variants = unionVariantsIn(patterns);

			expect(variants).toEqual(UNION_VARIANTS);
		});
	});
});
