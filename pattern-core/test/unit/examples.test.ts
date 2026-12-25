import { describe, expect, it } from "vitest";
import { read, write } from "../../src/index.ts";
import { EXAMPLES, exampleBytes } from "./examples.ts";

describe("read and write", () => {
	describe("the example patterns", () => {
		it("are the ones listed", () => {
			expect(EXAMPLES).toEqual([
				"edge-decreases",
				"edge-increases",
				"garter-seed",
				"graded-panel",
				"heel-stitch",
				"long-floats",
				"markers",
				"mosaic",
				"neck-split",
				"picked-up-band",
				"rib-hem",
				"seamed-panels",
				"short-rows",
				"sized-panel",
				"stockinette",
				"stranded",
				"stripes",
				"vest",
			]);
		});

		it.each(EXAMPLES)("round-trip byte for byte: %s", (name) => {
			const bytes = exampleBytes(name);

			// The action is the round trip: read, then write what was read.
			const result = read(bytes);
			const written = result.ok && Buffer.from(write(result.pattern));

			expect(written).toEqual(bytes);
		});
	});
});
