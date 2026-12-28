import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Pattern, read, resolve } from "@knit-designer/pattern-core";
import { describe, expect, it } from "vitest";
import {
	chartPiece,
	type PieceChart,
} from "../../src/renderer/chart/layout.ts";
import { chartFabric } from "../../src/renderer/chart/symbols.ts";

// reference-charts.json holds the chart drawn for every piece of each example
// in each size. The chart layout was ported from the chart view in the format
// spec (docs/spec.html, since deleted; git history keeps it) and matched it
// on the examples of the time. When the examples were replaced, the fixture
// was made again with the chart code of then, before pattern-core's
// resolving was split into stages, so it holds the chart as it was drawn
// before that change. `digest` covers every cell's column, symbol and yarn,
// line by line; the other fields say roughly what changed.

const EXAMPLES_DIR = join(
	import.meta.dirname,
	"../../../pattern-core/test/unit/data/example-files",
);
const REFERENCE: Record<string, unknown[]> = JSON.parse(
	readFileSync(join(import.meta.dirname, "fixtures/reference-charts.json"), {
		encoding: "utf8",
	}),
);

const DIGEST_LENGTH = 16;

function load(name: string): Pattern {
	const result = read(readFileSync(join(EXAMPLES_DIR, `${name}.json`)));
	if (!result.ok) {
		throw new Error(`${name} can't be read`);
	}
	return result.pattern;
}

function summarize(chart: PieceChart) {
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
}

const EXAMPLES = readdirSync(EXAMPLES_DIR)
	.filter((name) => name.endsWith(".json"))
	.map((name) => name.slice(0, -".json".length));

describe("chartPiece on the example patterns", () => {
	it("has a reference chart for every example", () => {
		function byName(a: string, b: string): number {
			return a.localeCompare(b);
		}
		expect(Object.keys(REFERENCE).toSorted(byName)).toEqual(
			EXAMPLES.toSorted(byName),
		);
	});

	it.each(EXAMPLES)("%s matches the reference charts in every size", (name) => {
		const pattern = load(name);
		const sizes: (string | undefined)[] = pattern.sizes.map(
			(size) => size.slug,
		);
		if (sizes.length === 0) {
			sizes.push(undefined);
		}
		const charts = sizes.map((size) => {
			const chart = chartFabric(resolve(pattern, size));
			return chart.resolved.fabric.pieces.map((piece) =>
				summarize(chartPiece(chart, piece)),
			);
		});
		expect(charts).toEqual(REFERENCE[name]);
	});
});
