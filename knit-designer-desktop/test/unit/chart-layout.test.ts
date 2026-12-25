import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Pattern, read, resolve } from "@knit-designer/pattern-core";
import { describe, expect, it } from "vitest";
import {
	chartPiece,
	type PieceChart,
} from "../../src/renderer/chart/layout.ts";

// reference-charts.json holds the chart the reference engine (the chart view
// in docs/spec.html, which the chart layout is ported from; that page has
// since been deleted from docs/, and git history keeps it) draws for every
// piece of each example in each size. `digest` covers every cell's column,
// symbol and yarn, line by line; the other fields say roughly what changed.

const examplesDir = join(
	import.meta.dirname,
	"../../../pattern-core/test/unit/data/example-files",
);
const reference: Record<string, unknown[]> = JSON.parse(
	readFileSync(join(import.meta.dirname, "fixtures/reference-charts.json"), {
		encoding: "utf8",
	}),
);

const DIGEST_LENGTH = 16;

const load = (name: string): Pattern => {
	const result = read(readFileSync(join(examplesDir, `${name}.json`)));
	if (!result.ok) {
		throw new Error(`${name} can't be read`);
	}
	return result.pattern;
};

const summarize = (chart: PieceChart) => {
	const lines = chart.lines.map((line) =>
		line.cells.map((cell) => [cell.column, cell.symbol, cell.yarn ?? null]),
	);
	const symbols: Record<string, number> = {};
	for (const line of chart.lines) {
		for (const { symbol } of line.cells) {
			symbols[symbol] = (symbols[symbol] ?? 0) + 1;
		}
	}
	return {
		width: chart.width,
		lines: lines.length,
		symbols,
		digest: createHash("sha256")
			.update(JSON.stringify(lines))
			.digest("hex")
			.slice(0, DIGEST_LENGTH),
	};
};

const examples = readdirSync(examplesDir)
	.filter((name) => name.endsWith(".json"))
	.map((name) => name.slice(0, -".json".length));

describe("chartPiece on the example patterns", () => {
	it("has a reference chart for every example", () => {
		const byName = (a: string, b: string) => a.localeCompare(b);
		expect(Object.keys(reference).toSorted(byName)).toEqual(
			examples.toSorted(byName),
		);
	});

	it.each(examples)("%s matches the reference charts in every size", (name) => {
		const pattern = load(name);
		const sizes: (string | undefined)[] = pattern.sizes.map(
			(size) => size.slug,
		);
		if (sizes.length === 0) {
			sizes.push(undefined);
		}
		const charts = sizes.map((size) =>
			resolve(pattern, size).pieces.map((piece) =>
				summarize(chartPiece(piece)),
			),
		);
		expect(charts).toEqual(reference[name]);
	});
});
