import type { ChartSymbol } from "./symbols.ts";

// Chart symbols, as the format spec draws them, in a unit cell: (0, 0) is
// the cell's top left, (1, 1) its bottom right. Paths use SVG path syntax.

interface Glyph {
	/** Drawn as lines. */
	readonly stroke?: string;
	/** Filled. */
	readonly fill?: string;
	/** Text centred across the cell, at a height and size in cell units. */
	readonly text?: {
		readonly label: string;
		readonly y: number;
		readonly size: number;
	};
}

const TEXT_SIZE = 0.36;
/** A lifted increase's letters, raised to make room for a purl bar. */
const RAISED = 0.42;
const CAST_ON_SIZE = 0.3;
const MIDDLE = 0.5;

const PURL_BAR = "M.32 .8L.68 .8";
const TWISTED = "M.3 .84L.62 .5A.17 .17 0 1 0 .38 .5L.7 .84";
const DECREASE = {
	r: "M.2 .8L.8 .2",
	l: "M.2 .2L.8 .8",
};
const DOUBLE_DECREASE = {
	r: "M.2 .82L.76 .18M.52 .82L.76 .18",
	l: "M.8 .82L.24 .18M.48 .82L.24 .18",
	c: "M.2 .82L.5 .18M.5 .82L.5 .18M.8 .82L.5 .18",
};
/** The dot that marks a decrease as seen from its purl side, by symbol. */
const PURL_DOT = {
	dr: "M.67 .76a.07 .07 0 1 0 .14 0a.07 .07 0 1 0 -.14 0",
	dl: "M.19 .76a.07 .07 0 1 0 .14 0a.07 .07 0 1 0 -.14 0",
	ddr: "M.75 .7a.07 .07 0 1 0 .14 0a.07 .07 0 1 0 -.14 0",
	ddl: "M.11 .7a.07 .07 0 1 0 .14 0a.07 .07 0 1 0 -.14 0",
	ddc: "M.75 .3a.07 .07 0 1 0 .14 0a.07 .07 0 1 0 -.14 0",
};
const UNKNOWN: Glyph = { text: { label: "?", y: MIDDLE, size: TEXT_SIZE } };

const glyphs: Readonly<Record<ChartSymbol, Glyph>> = {
	k: {},
	p: { stroke: "M.28 .5L.72 .5" },
	tk: { stroke: TWISTED },
	tp: { stroke: `${TWISTED}M.62 .2L.82 .2` },
	yo: { stroke: "M.28 .5a.22 .22 0 1 0 .44 0a.22 .22 0 1 0 -.44 0" },
	co: { text: { label: "CO", y: MIDDLE, size: CAST_ON_SIZE } },
	sl: { stroke: "M.26 .22L.5 .8M.5 .8L.74 .22" },
	slf: {
		stroke: "M.26 .16L.5 .66M.5 .66L.74 .16M.18 .84L.82 .84",
	},
	bo: { fill: "M.2 .5a.3 .16 0 1 0 .6 0a.3 .16 0 1 0 -.6 0" },
	"?": UNKNOWN,
	dr: { stroke: DECREASE.r },
	drp: { stroke: DECREASE.r, fill: PURL_DOT.dr },
	dl: { stroke: DECREASE.l },
	dlp: { stroke: DECREASE.l, fill: PURL_DOT.dl },
	// The spec has no symbol for a two-stitch decrease with neither stitch on top.
	dc: UNKNOWN,
	dcp: UNKNOWN,
	ddr: { stroke: DOUBLE_DECREASE.r },
	ddrp: { stroke: DOUBLE_DECREASE.r, fill: PURL_DOT.ddr },
	ddl: { stroke: DOUBLE_DECREASE.l },
	ddlp: { stroke: DOUBLE_DECREASE.l, fill: PURL_DOT.ddl },
	ddc: { stroke: DOUBLE_DECREASE.c },
	ddcp: { stroke: DOUBLE_DECREASE.c, fill: PURL_DOT.ddc },
	m1r: { text: { label: "MR", y: MIDDLE, size: TEXT_SIZE } },
	m1rp: {
		text: { label: "MR", y: RAISED, size: TEXT_SIZE },
		stroke: PURL_BAR,
	},
	m1l: { text: { label: "ML", y: MIDDLE, size: TEXT_SIZE } },
	m1lp: {
		text: { label: "ML", y: RAISED, size: TEXT_SIZE },
		stroke: PURL_BAR,
	},
};

export { glyphs };
