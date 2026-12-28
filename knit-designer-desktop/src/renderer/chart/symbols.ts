import type {
	Connection,
	FabricRow,
	ResolvedPattern,
	Side,
	Through,
} from "@knit-designer/pattern-core";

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

type PulledThrough = Extract<Connection, { kind: "pulled-through" }>;
type LoopThrough = Extract<Through, { kind: "loop" }>;
type StrandThrough = Extract<Through, { kind: "strand" }>;

/** A resolved pattern, with what the chart looks up about each loop and row. */
interface ChartFabric {
	readonly resolved: ResolvedPattern;
	/** The connection each loop was pulled through with, by loop id; none for a yarn over or slip knot. */
	readonly pulled: readonly (PulledThrough | undefined)[];
	/** Each row's slipped loops, by row index: the side of the fabric each one's strand lies on, by loop id. */
	readonly slips: readonly ReadonlyMap<number, Side>[];
}

const TWIST: Readonly<Record<string, "t" | "">> = { true: "t", false: "" };

/** Indexes a resolved pattern's connections for the chart. */
function chartFabric(resolved: ResolvedPattern): ChartFabric {
	const { fabric } = resolved;
	const pulled: (PulledThrough | undefined)[] = fabric.loops.map(
		() => undefined,
	);
	const slips = fabric.rows.map(() => new Map<number, Side>());
	for (const connection of fabric.connections) {
		if (connection.kind === "pulled-through") {
			pulled[connection.loop] = connection;
		} else if (connection.kind === "slipped") {
			slips[connection.row]?.set(connection.loop, connection.side);
		}
	}
	return { resolved, pulled, slips };
}

/** The loops a loop was pulled through, front to back. */
function loopsThrough(chart: ChartFabric, loop: number): LoopThrough[] {
	return (chart.pulled[loop]?.through ?? []).filter(
		(item): item is LoopThrough => item.kind === "loop",
	);
}

/** The ids of the loops a loop was pulled through, front to back. */
function parentLoops(chart: ChartFabric, loop: number): number[] {
	return loopsThrough(chart, loop).map((item) => item.loop);
}

/** The strand a loop was pulled through, if it was made from a lifted strand. */
function strandOf(chart: ChartFabric, loop: number): StrandThrough | undefined {
	return chart.pulled[loop]?.through.find(
		(item): item is StrandThrough => item.kind === "strand",
	);
}

/** Of a stitch's parents, the one on top as seen from the right side. */
function topOf<Item>(items: readonly Item[], row: FabricRow): Item | undefined {
	if (row.side === "rs") {
		return items[0];
	}
	return items.at(-1);
}

function leanOf(
	chart: ChartFabric,
	top: number,
	parents: readonly number[],
): Lean {
	const { loops } = chart.resolved.layout;
	const xs = parents.map((parent) => loops[parent]?.x ?? 0);
	const topX = loops[top]?.x;
	if (topX === Math.min(...xs)) {
		return "r";
	}
	if (topX === Math.max(...xs)) {
		return "l";
	}
	return "c";
}

/** A loop the row did not make, but shows: slipped, or waiting after a short row. */
function passedThrough(
	chart: ChartFabric,
	loop: number,
	row: FabricRow,
): ChartSymbol | undefined {
	const side = chart.slips[row.index]?.get(loop);
	if (side === undefined) {
		return undefined;
	}
	if (side === "rs") {
		return "slf";
	}
	return "sl";
}

/** A stitch worked through loops, or a lifted strand. */
function workedSymbol(
	chart: ChartFabric,
	loop: number,
	row: FabricRow,
): ChartSymbol {
	let purl: PurlSide = "";
	if (chart.pulled[loop]?.face === "purl") {
		purl = "p";
	}
	const strand = strandOf(chart, loop);
	if (strand?.mount === "left") {
		return `m1r${purl}`;
	}
	if (strand?.mount === "right") {
		return `m1l${purl}`;
	}
	const parents = loopsThrough(chart, loop);
	const top = topOf(parents, row);
	const ids = parents.map((parent) => parent.loop);
	if (parents.length > 2 && top !== undefined) {
		return `dd${leanOf(chart, top.loop, ids)}${purl}`;
	}
	if (parents.length === 2 && top !== undefined) {
		return `d${leanOf(chart, top.loop, ids)}${purl}`;
	}
	if (parents.length === 1 && top !== undefined) {
		const twist = TWIST[String(top.twisted)] ?? "";
		if (purl === "") {
			return `${twist}k` as "k" | "tk";
		}
		return `${twist}p` as "p" | "tp";
	}
	return "?";
}

/** How a loop looks from the right side, in a row that shows it; undefined to leave it out. */
function symbolOf(
	chart: ChartFabric,
	loop: number,
	row: FabricRow,
): ChartSymbol | undefined {
	const made = chart.resolved.fabric.loops[loop];
	if (made?.row !== row.index) {
		return passedThrough(chart, loop, row);
	}
	if (made.kind === "yarn-over") {
		return "yo";
	}
	if (made.kind === "long-tail" || made.kind === "slip-knot") {
		return "co";
	}
	return workedSymbol(chart, loop, row);
}

export type { ChartFabric, ChartSymbol };
export { chartFabric, parentLoops, strandOf, symbolOf, topOf };
