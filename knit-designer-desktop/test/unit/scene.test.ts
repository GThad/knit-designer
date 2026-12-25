import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse, resolve } from "@knit-designer/pattern-core";
import { describe, expect, it } from "vitest";
import { chartPiece } from "../../src/renderer/chart/layout.ts";
import {
	CELL,
	layOutScene,
	lineLabels,
} from "../../src/renderer/chart/scene.ts";

const vest = (() => {
	const result = parse(
		readFileSync(
			join(
				import.meta.dirname,
				"../../../pattern-core/test/fixtures/examples/vest.json",
			),
			"utf8",
		),
	);
	if (!result.ok) {
		throw new Error("vest.json doesn't parse");
	}
	return result.pattern;
})();

const charts = resolve(vest, "s").pieces.map(chartPiece);

describe("lineLabels", () => {
	const [back] = charts;
	if (back === undefined) {
		throw new Error("The vest has no back");
	}
	const names = ["Cast on", "Rib", "Body", "Armholes", "Shoulders"];
	const labels = lineLabels(back, names);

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
		expect(labels[0]).toMatchObject({ segments: "Rib", separator: false });
		expect(labels[2]).toMatchObject({ segments: "Body", separator: true });
		expect(labels[1]).toMatchObject({ segments: "", separator: false });
	});
});

describe("layOutScene", () => {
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
