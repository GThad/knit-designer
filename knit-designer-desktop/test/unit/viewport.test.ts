import { describe, expect, it } from "vitest";
import {
	actualSize,
	applyWheel,
	fitViewport,
	type Viewport,
	zoomAt,
} from "../../src/renderer/chart/viewport.ts";

const VIEW = { width: 1000, height: 600 };

/** Where a chart point lands on screen. */
function onScreen(viewport: Viewport, x: number, y: number) {
	return {
		x: x * viewport.scale + viewport.x,
		y: y * viewport.scale + viewport.y,
	};
}

describe("fitViewport", () => {
	it("centres the content, as large as fits with padding", () => {
		const viewport = fitViewport({ width: 476, height: 276 }, VIEW);
		expect(viewport.scale).toBe(2);
		expect(onScreen(viewport, 238, 138)).toEqual({ x: 500, y: 300 });
	});

	it("shrinks content larger than the view", () => {
		const viewport = fitViewport({ width: 1904, height: 100 }, VIEW);
		expect(viewport.scale).toBe(0.5);
	});
});

describe("zoomAt", () => {
	it("keeps the point under the pointer in place", () => {
		const start = { scale: 1, x: 40, y: 20 };
		const zoomed = zoomAt(start, 3, { x: 300, y: 200 });
		expect(zoomed.scale).toBe(3);
		const point = { x: (300 - start.x) / start.scale, y: 200 - start.y };
		expect(onScreen(zoomed, point.x, point.y)).toEqual({ x: 300, y: 200 });
	});

	it("stays between 5% and 800%", () => {
		expect(zoomAt({ scale: 1, x: 0, y: 0 }, 100, { x: 0, y: 0 }).scale).toBe(8);
		expect(zoomAt({ scale: 1, x: 0, y: 0 }, 0, { x: 0, y: 0 }).scale).toBe(
			0.05,
		);
	});
});

describe("actualSize", () => {
	it("goes to 100% around the view's centre", () => {
		const start = { scale: 2.5, x: -100, y: 50 };
		const actual = actualSize(start, VIEW);
		expect(actual.scale).toBe(1);
		const centre = { x: (500 - start.x) / 2.5, y: (300 - start.y) / 2.5 };
		const after = onScreen(actual, centre.x, centre.y);
		expect(after.x).toBeCloseTo(500);
		expect(after.y).toBeCloseTo(300);
	});
});

describe("applyWheel", () => {
	const start = { scale: 1, x: 0, y: 0 };
	const wheel = {
		deltaX: 0,
		deltaY: 0,
		shiftKey: false,
		zoom: false,
		at: { x: 10, y: 10 },
	};

	it("pans with the wheel, sideways with Shift", () => {
		expect(applyWheel(start, { ...wheel, deltaX: 5, deltaY: 30 })).toEqual({
			scale: 1,
			x: -5,
			y: -30,
		});
		expect(applyWheel(start, { ...wheel, deltaY: 30, shiftKey: true })).toEqual(
			{ scale: 1, x: -30, y: 0 },
		);
	});

	it("zooms in when the wheel turns up with Ctrl or Cmd, out when down", () => {
		expect(
			applyWheel(start, { ...wheel, deltaY: -100, zoom: true }).scale,
		).toBeGreaterThan(1);
		expect(
			applyWheel(start, { ...wheel, deltaY: 100, zoom: true }).scale,
		).toBeLessThan(1);
	});
});
