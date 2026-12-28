import { describe, expect, it } from "vitest";
import { type ReadResult, read } from "../../../src/index.ts";
import { EXAMPLE_FILES } from "../../unit/data/example-files.ts";

describe("read", () => {
	describe("each example file", () => {
		it("reads every one", async ({ bench }) => {
			// Each file's last result, kept so the engine can't skip the work,
			// and checked so no benchmark times a file read rejects.
			const results = new Map<string, ReadResult>();

			await bench.compare(
				...EXAMPLE_FILES.map(({ name, bytes }) =>
					bench(
						`${name} (${bytes.length} bytes)`,
						{ writeResult: `./bench-results/read/${name}.json` },
						() => {
							results.set(name, read(bytes));
						},
					),
				),
			);

			expect(
				EXAMPLE_FILES.filter(({ name }) => !results.get(name)?.ok).map(
					({ name }) => name,
				),
			).toEqual([]);
		});
	});
});
