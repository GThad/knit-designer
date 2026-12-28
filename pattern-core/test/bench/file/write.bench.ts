import { describe, expect, it } from "vitest";
import { write } from "../../../src/index.ts";
import { EXAMPLE_FILES } from "../../unit/data/example-files.ts";

describe("write", () => {
	describe("each example file's pattern", () => {
		it("writes a file the size of the example file", async ({ bench }) => {
			// Each file's last bytes, kept so the engine can't skip the work,
			// and checked so every benchmark times writing the whole file.
			const written = new Map<string, Uint8Array>();

			await bench.compare(
				...EXAMPLE_FILES.map(({ name, bytes, pattern }) =>
					bench(
						`${name} (${bytes.length} bytes)`,
						{ writeResult: `./bench-results/write/${name}.json` },
						() => {
							written.set(name, write(pattern));
						},
					),
				),
			);

			expect(
				EXAMPLE_FILES.filter(
					({ name, bytes }) => written.get(name)?.length !== bytes.length,
				).map(({ name }) => name),
			).toEqual([]);
		});
	});
});
