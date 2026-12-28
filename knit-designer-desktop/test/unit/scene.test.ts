import { readFileSync } from "node:fs";
import { join } from "node:path";
import { read, resolve } from "@knit-designer/pattern-core";
import { describe, expect, it } from "vitest";
import {
	chartPiece,
	type PieceChart,
} from "../../src/renderer/chart/layout.ts";
import {
	CELL,
	layOutScene,
	lineLabels,
} from "../../src/renderer/chart/scene.ts";
import { chartFabric } from "../../src/renderer/chart/symbols.ts";

/** The chart of each piece of an example pattern, which has no sizes. */
function chartsOf(name: string): PieceChart[] {
	const result = read(
		readFileSync(
			join(
				import.meta.dirname,
				`../../../pattern-core/test/unit/data/example-files/${name}.json`,
			),
		),
	);
	if (!result.ok) {
		throw new Error(`${name}.json can't be read`);
	}
	const chart = chartFabric(resolve(result.pattern, undefined));
	return chart.resolved.fabric.pieces.map((piece) => chartPiece(chart, piece));
}

describe("lineLabels", () => {
	const [kerchief] = chartsOf("kerchief-garter-worsted");
	if (kerchief === undefined) {
		throw new Error("The kerchief has no piece");
	}
	const names = ["Cast on", "Increases", "Edge", "Bind off"];
	const labels = lineLabels(kerchief, names);

	it("numbers right-side rows on the right and wrong-side rows on the left", () => {
		expect(labels.slice(0, 3)).toMatchObject([
			{ right: "1 ←", left: "" },
			{ right: "", left: "→ 2" },
			{ right: "3", left: "" },
		]);
	});

	it("labels the bind off row BO", () => {
		expect(labels.at(-1)?.right).toBe("BO");
	});

	it("names each segment where it starts, with a line below all but the first", () => {
		// The cast on isn't charted. The increases take the kerchief from 5
		// stitches to 181, 2 every 2 rows: 176 rows, so the edge starts on
		// line 176.
		expect(labels[0]).toMatchObject({
			segments: "Increases",
			separator: false,
		});
		expect(labels[176]).toMatchObject({ segments: "Edge", separator: true });
		expect(labels[1]).toMatchObject({ segments: "", separator: false });
	});
});

describe("layOutScene", () => {
	// Three single-piece examples of different heights.
	const charts = [
		"kerchief-garter-worsted",
		"gauge-swatch-garter-bulky",
		"scarf-garter-dk",
	].flatMap(chartsOf);
	const scene = layOutScene(
		charts.map((chart, index) => ({
			chart,
			title: `Piece ${index}`,
			segmentNames: [],
		})),
	);

	it("places pieces left to right without overlapping", () => {
		const spans = scene.charts.map((placed) => [
			placed.left,
			placed.left + placed.chart.width * CELL,
		]);
		const ends = spans.flat();
		expect(spans).toHaveLength(3);
		expect(ends).toEqual(ends.toSorted((a, b) => a - b));
		expect(new Set(ends).size).toBe(ends.length);
	});

	it("aligns the pieces' bottoms", () => {
		const bottoms = scene.charts.map(
			(placed) => placed.top + placed.chart.lines.length * CELL,
		);
		expect(new Set(bottoms).size).toBe(1);
		expect(scene.height).toBeGreaterThan(bottoms[0] ?? 0);
	});
});
