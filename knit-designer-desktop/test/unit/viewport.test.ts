import { describe, expect, it } from "vitest";
import {
	actualSize,
	applyWheel,
	fitViewport,
	zoomAt,
} from "../../src/renderer/chart/viewport.ts";

// A view is 1000 × 600 pixels, and fitting leaves 24 pixels around the
// content, so the room for it is 952 × 552.

const VIEW = { width: 1000, height: 600 };

const STILL_WHEEL = {
	deltaX: 0,
	deltaY: 0,
	shiftKey: false,
	zoom: false,
	at: { x: 0, y: 0 },
} as const;

describe("fitViewport", () => {
	describe("content that fits the room twice over", () => {
		it("enlarges it to 200%, centred", () => {
			const content = { width: 476, height: 276 };

			const viewport = fitViewport(content, VIEW);

			// 952 / 476 and 552 / 276 are both 2, the most fitting enlarges.
			// Centred: (1000 − 952) / 2 and (600 − 552) / 2.
			expect(viewport).toEqual({ scale: 2, x: 24, y: 24 });
		});
	});

	describe("content wider than the view", () => {
		it("shrinks it to fit the width, centred", () => {
			const content = { width: 1904, height: 100 };

			const viewport = fitViewport(content, VIEW);

			// 952 / 1904 is 0.5. Centred: (1000 − 952) / 2 and (600 − 50) / 2.
			expect(viewport).toEqual({ scale: 0.5, x: 24, y: 275 });
		});
	});
});

describe("zoomAt", () => {
	describe("a zoom at a point", () => {
		it("keeps the point in place", () => {
			const start = { scale: 1, x: 40, y: 20 };

			const zoomed = zoomAt(start, 3, { x: 300, y: 200 });

			// The point is 260 and 180 pixels from the origin, so 780 and 540
			// at 3×: the origin moves to 300 − 780 and 200 − 540.
			expect(zoomed).toEqual({ scale: 3, x: -480, y: -340 });
		});
	});

	describe.each([
		["in past 800%", 100, 8],
		["out past 5%", 0, 0.05],
	])("a zoom %s", (_, factor, scale) => {
		it(`stops at ${scale * 100}%`, () => {
			const start = { scale: 1, x: 0, y: 0 };

			const zoomed = zoomAt(start, factor, { x: 0, y: 0 });

			expect(zoomed).toEqual({ scale, x: 0, y: 0 });
		});
	});
});

describe("actualSize", () => {
	describe("a chart at 250%", () => {
		it("goes to 100% around the view's centre", () => {
			const start = { scale: 2.5, x: -100, y: 50 };

			const actual = actualSize(start, VIEW);

			// The centre, (500, 300), is 600 and 250 pixels from the origin at
			// 250%, so 240 and 100 at 100%.
			expect(actual).toEqual({ scale: 1, x: 260, y: 200 });
		});
	});
});

describe("applyWheel", () => {
	const start = { scale: 1, x: 0, y: 0 };

	describe("a wheel turned down and right", () => {
		it("pans the chart up and left", () => {
			const wheel = { ...STILL_WHEEL, deltaX: 5, deltaY: 30 };

			const panned = applyWheel(start, wheel);

			expect(panned).toEqual({ scale: 1, x: -5, y: -30 });
		});
	});

	describe("a wheel turned down with Shift", () => {
		it("pans the chart left", () => {
			const wheel = { ...STILL_WHEEL, deltaY: 30, shiftKey: true };

			const panned = applyWheel(start, wheel);

			expect(panned).toEqual({ scale: 1, x: -30, y: 0 });
		});
	});

	describe.each([
		["up", "in", -100, 1.221_402_758_160_169_9],
		["down", "out", 100, 0.818_730_753_077_981_8],
	])("a wheel turned %s with Ctrl or Cmd", (_, zoom, deltaY, scale) => {
		it(`zooms ${zoom} at the pointer by e^(−deltaY / 500)`, () => {
			const wheel = { ...STILL_WHEEL, deltaY, zoom: true };

			const zoomed = applyWheel(start, wheel);

			// e^0.2 and e^−0.2, at the origin, which stays put.
			expect(zoomed).toEqual({ scale, x: 0, y: 0 });
		});
	});
});
