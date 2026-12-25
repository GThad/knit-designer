import { glyphs } from "./glyphs.ts";
import type { ChartLine } from "./layout.ts";
import { CELL, labelOffsets, type PlacedChart, type Scene } from "./scene.ts";
import { type Size, type Viewport, visibleArea } from "./viewport.ts";

// Draws the chart scene on a canvas, only what is in view. Everything is
// drawn in chart units under the viewport's transform.

const colors = {
	background: "#f6f6f6",
	cell: "#ffffff",
	noStitch: "#8a8680",
	grid: "#bdb7ad",
	ink: "#222222",
	muted: "#6b665e",
} as const;

const GRID_WIDTH = 0.6;
const GLYPH_WIDTH = 1.7;
const SEPARATOR_WIDTH = 2.2;
const FONT = "Inter, system-ui, sans-serif";
const LABEL_SIZE = 11;
const TITLE_SIZE = 13;
const TITLE_GAP = 14;
const COLUMN_NUMBERS_GAP = 16;
const COLUMN_NUMBER_EVERY = 5;
/** Below these sizes on screen, in pixels, glyphs and text are left out. */
const MIN_GLYPH_CELL = 7;
const MIN_TEXT = 4;

type Area = ReturnType<typeof visibleArea>;

interface Span {
	readonly first: number;
	readonly last: number;
}

/** Cells in a row: `count` cells of `size` from `start`. */
interface Run {
	readonly start: number;
	readonly size: number;
	readonly count: number;
}

/** The cells of a run that fall between `from` and `to`. */
const spanInView = (run: Run, from: number, to: number): Span => ({
	first: Math.max(0, Math.floor((from - run.start) / run.size)),
	last: Math.min(run.count - 1, Math.floor((to - run.start) / run.size)),
});

const lineTop = (placed: PlacedChart, index: number): number =>
	placed.top + (placed.chart.lines.length - 1 - index) * CELL;

const drawGlyph = (
	context: CanvasRenderingContext2D,
	symbol: keyof typeof glyphs,
	x: number,
	y: number,
): void => {
	const glyph = glyphs[symbol];
	context.save();
	context.translate(x, y);
	context.scale(CELL, CELL);
	context.lineWidth = GLYPH_WIDTH / CELL;
	if (glyph.stroke !== undefined) {
		context.stroke(new Path2D(glyph.stroke));
	}
	if (glyph.fill !== undefined) {
		context.fill(new Path2D(glyph.fill));
	}
	if (glyph.text !== undefined) {
		context.font = `${glyph.text.size}px ${FONT}`;
		context.fillText(glyph.text.label, 1 / 2, glyph.text.y);
	}
	context.restore();
};

interface LineView {
	readonly top: number;
	readonly columns: Span;
	readonly glyphsShown: boolean;
}

const drawLine = (
	context: CanvasRenderingContext2D,
	placed: PlacedChart,
	line: ChartLine,
	{ top, columns, glyphsShown }: LineView,
): void => {
	const { left } = placed;
	context.fillStyle = colors.noStitch;
	context.fillRect(
		left + columns.first * CELL,
		top,
		(columns.last - columns.first + 1) * CELL,
		CELL,
	);
	const shown = line.cells.filter(
		(cell) => cell.column >= columns.first && cell.column <= columns.last,
	);
	context.fillStyle = colors.cell;
	for (const cell of shown) {
		context.fillRect(left + cell.column * CELL, top, CELL, CELL);
	}
	if (!glyphsShown) {
		return;
	}
	context.fillStyle = colors.ink;
	for (const cell of shown) {
		drawGlyph(context, cell.symbol, left + cell.column * CELL, top);
	}
};

const drawGrid = (
	context: CanvasRenderingContext2D,
	placed: PlacedChart,
	lines: Span,
	columns: Span,
): void => {
	const left = placed.left + columns.first * CELL;
	const right = placed.left + (columns.last + 1) * CELL;
	const top = lineTop(placed, lines.last);
	const bottom = lineTop(placed, lines.first) + CELL;
	context.beginPath();
	for (let column = columns.first; column <= columns.last + 1; column += 1) {
		const x = placed.left + column * CELL;
		context.moveTo(x, top);
		context.lineTo(x, bottom);
	}
	for (let y = top; y <= bottom; y += CELL) {
		context.moveTo(left, y);
		context.lineTo(right, y);
	}
	context.strokeStyle = colors.grid;
	context.lineWidth = GRID_WIDTH;
	context.stroke();
};

const drawLabels = (
	context: CanvasRenderingContext2D,
	placed: PlacedChart,
	lines: Span,
): void => {
	const { left, chart } = placed;
	const right = left + chart.width * CELL;
	context.font = `${LABEL_SIZE}px ${FONT}`;
	context.textBaseline = "middle";
	for (let index = lines.first; index <= lines.last; index += 1) {
		const labels = placed.labels[index];
		const top = lineTop(placed, index);
		if (labels !== undefined) {
			const middle = top + CELL / 2;
			context.fillStyle = colors.muted;
			context.textAlign = "right";
			context.fillText(labels.left, left - labelOffsets.rowNumbers, middle);
			context.textAlign = "left";
			context.fillText(labels.right, right + labelOffsets.rowNumbers, middle);
			context.fillStyle = colors.ink;
			context.fillText(
				labels.segments,
				right + labelOffsets.segmentNames,
				middle,
			);
		}
		if (labels?.separator === true) {
			context.beginPath();
			context.moveTo(left, top + CELL);
			context.lineTo(right, top + CELL);
			context.strokeStyle = colors.ink;
			context.lineWidth = SEPARATOR_WIDTH;
			context.stroke();
		}
	}
};

/** The title above the grid, and column numbers below it, counted from the right. */
const drawFrame = (
	context: CanvasRenderingContext2D,
	placed: PlacedChart,
): void => {
	const { left, top, chart } = placed;
	context.fillStyle = colors.ink;
	context.textAlign = "left";
	context.textBaseline = "alphabetic";
	context.font = `600 ${TITLE_SIZE}px ${FONT}`;
	context.fillText(placed.title, left, top - TITLE_GAP);
	context.fillStyle = colors.muted;
	context.textAlign = "center";
	context.font = `${LABEL_SIZE}px ${FONT}`;
	const below = top + chart.lines.length * CELL + COLUMN_NUMBERS_GAP;
	for (let column = 0; column < chart.width; column += 1) {
		const number = chart.width - column;
		if (number === 1 || number % COLUMN_NUMBER_EVERY === 0) {
			context.fillText(String(number), left + (column + 1 / 2) * CELL, below);
		}
	}
};

/** How far labels reach past a grid's sides. */
const REACH = { left: 56, right: 220 };

const drawChart = (
	context: CanvasRenderingContext2D,
	placed: PlacedChart,
	area: Area,
	scale: number,
): void => {
	const { chart } = placed;
	const gridRight = placed.left + chart.width * CELL;
	if (
		gridRight + REACH.right < area.left ||
		placed.left - REACH.left > area.right
	) {
		return;
	}
	const count = chart.lines.length;
	const bottom = placed.top + count * CELL;
	// Line 0 is at the bottom: count lines up from there.
	const lines = spanInView(
		{ start: -bottom, size: CELL, count },
		-area.bottom,
		-area.top,
	);
	const columns = spanInView(
		{ start: placed.left, size: CELL, count: chart.width },
		area.left,
		area.right,
	);
	if (lines.first <= lines.last && columns.first <= columns.last) {
		context.lineCap = "round";
		context.lineJoin = "round";
		context.strokeStyle = colors.ink;
		const glyphsShown = CELL * scale >= MIN_GLYPH_CELL;
		for (let index = lines.first; index <= lines.last; index += 1) {
			const line = chart.lines[index];
			if (line !== undefined) {
				drawLine(context, placed, line, {
					top: lineTop(placed, index),
					columns,
					glyphsShown,
				});
			}
		}
		drawGrid(context, placed, lines, columns);
	}
	if (LABEL_SIZE * scale >= MIN_TEXT) {
		drawLabels(context, placed, lines);
		drawFrame(context, placed);
	}
};

/** Where the scene is drawn: through a viewport, on a canvas of a size. */
interface Frame {
	readonly viewport: Viewport;
	/** The canvas's size in CSS pixels. */
	readonly view: Size;
	/** The screen's device pixel ratio. */
	readonly pixelRatio: number;
}

/** Draws what of the scene is in view. */
const drawScene = (
	context: CanvasRenderingContext2D,
	scene: Scene,
	{ viewport, view, pixelRatio }: Frame,
): void => {
	context.setTransform(1, 0, 0, 1, 0, 0);
	context.fillStyle = colors.background;
	context.fillRect(0, 0, view.width * pixelRatio, view.height * pixelRatio);
	const { scale } = viewport;
	context.setTransform(
		pixelRatio * scale,
		0,
		0,
		pixelRatio * scale,
		pixelRatio * viewport.x,
		pixelRatio * viewport.y,
	);
	const area = visibleArea(viewport, view);
	for (const placed of scene.charts) {
		drawChart(context, placed, area, scale);
	}
};

export { drawScene };
