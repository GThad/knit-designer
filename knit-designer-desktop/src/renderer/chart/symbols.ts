import type { Loop, ResolvedRow } from "@knit-designer/pattern-core";

// What each chart cell shows: how its stitch looks from the right side, read
// from how the loop was made.

type Lean = "r" | "l" | "c";
type PurlSide = "" | "p";

/** What a cell shows, named like the format spec's chart symbols. */
type ChartSymbol =
	| "k"
	| "p"
	| "tk"
	| "tp"
	| "yo"
	| "co"
	| "sl"
	| "slf"
	| "bo"
	| "?"
	| `d${Lean}${PurlSide}`
	| `dd${Lean}${PurlSide}`
	| `m1${"r" | "l"}${PurlSide}`;

type LoopParent = Extract<Loop["parents"][number], { kind: "loop" }>;
type StrandParent = Extract<Loop["parents"][number], { kind: "strand" }>;

const PURL_SIDE: Readonly<Record<string, PurlSide>> = { true: "p", false: "" };
const TWIST: Readonly<Record<string, "t" | "">> = { true: "t", false: "" };

/** Parents that are loops, passed-over ones included, front to back. */
const loopParents = (loop: Loop): LoopParent[] =>
	loop.parents.filter((parent): parent is LoopParent => parent.kind === "loop");

/** Loops a loop was made from, passed-over ones included, front to back. */
const parentLoops = (loop: Loop): Loop[] =>
	loopParents(loop).map((parent) => parent.loop);

const strandOf = (loop: Loop): StrandParent | undefined =>
	loop.parents.find(
		(parent): parent is StrandParent => parent.kind === "strand",
	);

/** Of a stitch's parents, the one on top as seen from the right side. */
const topOf = <Item>(
	items: readonly Item[],
	row: ResolvedRow,
): Item | undefined => {
	if (row.side === "rs") {
		return items[0];
	}
	return items.at(-1);
};

const leanOf = (top: Loop, parents: readonly Loop[]): Lean => {
	const xs = parents.map((parent) => parent.x);
	if (top.x === Math.min(...xs)) {
		return "r";
	}
	if (top.x === Math.max(...xs)) {
		return "l";
	}
	return "c";
};

/** A loop the row did not make, but shows: slipped, or waiting after a short row. */
const passedThrough = (
	loop: Loop,
	row: ResolvedRow,
): ChartSymbol | undefined => {
	const slip = row.slips.get(loop);
	if (slip === undefined) {
		return undefined;
	}
	if ((slip.held === "front") === (row.side === "rs")) {
		return "slf";
	}
	return "sl";
};

/** A stitch worked through loops, or a lifted strand. */
const workedSymbol = (loop: Loop, row: ResolvedRow): ChartSymbol => {
	const purl =
		PURL_SIDE[String((loop.pull === "front") === (row.side === "ws"))] ?? "";
	const strand = strandOf(loop);
	if (strand?.mount === "left") {
		return `m1r${purl}`;
	}
	if (strand?.mount === "right") {
		return `m1l${purl}`;
	}
	const parents = loopParents(loop);
	const top = topOf(parents, row);
	if (parents.length > 2 && top !== undefined) {
		return `dd${leanOf(
			top.loop,
			parents.map((parent) => parent.loop),
		)}${purl}`;
	}
	if (parents.length === 2 && top !== undefined) {
		return `d${leanOf(
			top.loop,
			parents.map((parent) => parent.loop),
		)}${purl}`;
	}
	if (parents.length === 1 && top !== undefined) {
		const twist = TWIST[String(top.twisted)] ?? "";
		if (purl === "") {
			return `${twist}k` as "k" | "tk";
		}
		return `${twist}p` as "p" | "tp";
	}
	return "?";
};

/** How a loop looks from the right side, in a row that shows it; undefined to leave it out. */
const symbolOf = (loop: Loop, row: ResolvedRow): ChartSymbol | undefined => {
	if (loop.row !== row.index) {
		return passedThrough(loop, row);
	}
	if (loop.kind === "yarn-over") {
		return "yo";
	}
	if (loop.kind === "long-tail" || loop.kind === "slip-knot") {
		return "co";
	}
	return workedSymbol(loop, row);
};

export type { ChartSymbol };
export { parentLoops, strandOf, symbolOf, topOf };
