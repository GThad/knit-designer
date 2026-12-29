import type { EdgeName, SegmentType, Side } from "../../model/schema/types.ts";
import type {
	Fabric,
	FabricPiece,
	FabricRow,
	LoopKind,
} from "../knit/model/fabric.ts";
import type { ResolveIssue, ResolveRule } from "../model/issue.ts";
import { MOTIONS } from "../stitches.ts";
import type { EdgePoint, Edges } from "./model/joins.ts";

// A piece's edges, from its rows: the ends of its rows up the sides, the
// loops cast on or picked up along the bottom, and the loops bound off along
// the top, or up a side for a row that starts by binding off.

/** The edge a row on each side starts at: right-side rows are worked from right to left. */
const START_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "right",
	ws: "left",
};

/** The edge a row on each side ends at. */
const END_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "left",
	ws: "right",
};

/** The resolve rules about where loops go on the edges. */
type EdgeRule = Extract<
	ResolveRule,
	"edges/cast-on" | "edges/pick-up" | "edges/bind-off"
>;

/** What each edge rule check reports, by its rule. */
const EDGE_ISSUES: Readonly<Record<EdgeRule, string>> = {
	"edges/cast-on":
		"Stitches cast on outside a cast-on segment aren't on any edge yet.",
	"edges/pick-up":
		"Stitches picked up outside a pick-up segment aren't on any edge yet.",
	"edges/bind-off":
		"Stitches bound off after a live stitch in the same row, outside a bind-off segment, are put on the wrong edge.",
};

/**
 * The loops the edge rules put on the bottom edge: the segment type each must
 * be made in to get there, and the rule that reports one made elsewhere.
 */
const BOTTOM_LOOPS: Partial<
	Readonly<
		Record<LoopKind, { readonly segment: SegmentType; readonly rule: EdgeRule }>
	>
> = {
	"slip-knot": { segment: "castOn", rule: "edges/cast-on" },
	"long-tail": { segment: "castOn", rule: "edges/cast-on" },
	"pick-up": { segment: "pickUp", rule: "edges/pick-up" },
};

/** The loops a row made, left to right as seen from the right side. */
function acrossRightSide(row: FabricRow): readonly number[] {
	if (row.side === "rs") {
		return row.loops.toReversed();
	}
	return row.loops;
}

function rowEnds(
	piece: FabricPiece,
	row: FabricRow,
	previous: FabricRow | undefined,
	edges: Record<EdgeName, EdgePoint[]>,
): void {
	if (row.rightSideOrder.length === 0 && row.loops.length === 0) {
		return;
	}
	function point(edge: "left" | "right"): EdgePoint {
		return {
			piece: piece.index,
			edge,
			row: row.index,
			kind: "row-end",
			loop: null,
		};
	}
	// A short row ends inside the fabric, and the row after it starts there.
	if (previous?.short !== true) {
		edges[START_EDGE[row.side]].push(point(START_EDGE[row.side]));
	}
	if (!row.short) {
		edges[END_EDGE[row.side]].push(point(END_EDGE[row.side]));
	}
}

/** Whether a row binds off a loop after one of its stitches made a loop that stays live. */
function bindsOffLate(
	fabric: Fabric,
	row: FabricRow,
	closing: ReadonlyMap<number, number>,
): boolean {
	let liveMade = false;
	for (const id of row.loops) {
		const loop = fabric.loops[id];
		if (loop !== undefined) {
			const passesOver = MOTIONS[loop.stitch].some(
				(motion) => motion.do === "passOver",
			);
			if (passesOver && liveMade) {
				return true;
			}
			liveMade ||= closing.get(id) !== row.index;
		}
	}
	return false;
}

/** The edge rules a row breaks. */
function rowRules(
	fabric: Fabric,
	row: FabricRow,
	closing: ReadonlyMap<number, number>,
): EdgeRule[] {
	const broken: EdgeRule[] = [];
	for (const id of row.loops) {
		const bottom = BOTTOM_LOOPS[fabric.loops[id]?.kind ?? "stitch"];
		if (bottom !== undefined && row.segmentType !== bottom.segment) {
			broken.push(bottom.rule);
		}
	}
	if (row.segmentType !== "bindOff" && bindsOffLate(fabric, row, closing)) {
		broken.push("edges/bind-off");
	}
	return broken;
}

/**
 * The index of the row each closed loop was closed in, by the loop's id: the
 * row of the loop it was passed over, or the row it was fastened off in.
 *
 * @param fabric - The fabric.
 * @returns The rows, by loop id; open loops have none.
 */
export function closingRows(fabric: Fabric): ReadonlyMap<number, number> {
	const closing = new Map<number, number>();
	for (const connection of fabric.connections) {
		if (connection.kind === "passed-over") {
			const over = fabric.loops[connection.over];
			if (over !== undefined) {
				closing.set(connection.loop, over.row);
			}
		} else if (connection.kind === "fastened") {
			closing.set(connection.loop, connection.row);
		}
	}
	return closing;
}

/**
 * Derives a piece's edges from its rows.
 *
 * @param fabric - The fabric the piece is part of.
 * @param piece - The piece.
 * @param closing - The row each closed loop was closed in, by loop id.
 * @returns Each edge's points, in order along it.
 */
export function pieceEdges(
	fabric: Fabric,
	piece: FabricPiece,
	closing: ReadonlyMap<number, number>,
): Edges {
	const edges: Record<EdgeName, EdgePoint[]> = {
		left: [],
		right: [],
		top: [],
		bottom: [],
	};
	const across = new Map<number, number>();
	piece.rows.forEach((index, position) => {
		const row = fabric.rows[index];
		if (row === undefined) {
			return;
		}
		rowEnds(piece, row, fabric.rows[piece.rows[position - 1] ?? -1], edges);
		acrossRightSide(row).forEach((loop, at) => {
			across.set(loop, at);
			if (row.segmentType === "castOn" || row.segmentType === "pickUp") {
				edges.bottom.push({
					piece: piece.index,
					edge: "bottom",
					row: row.index,
					kind: "stitch",
					loop,
				});
			}
		});
	});
	for (const index of piece.rows) {
		for (const loop of fabric.rows[index]?.loops ?? []) {
			const closedIn = fabric.rows[closing.get(loop) ?? -1];
			if (closedIn !== undefined) {
				// Loops bound off in a bind off segment make the top edge. Loops
				// bound off at the start of a pattern row (a stepped armhole) belong
				// to that row's starting edge.
				let edge: EdgeName = START_EDGE[closedIn.side];
				if (closedIn.segmentType === "bindOff") {
					edge = "top";
				}
				edges[edge].push({
					piece: piece.index,
					edge,
					row: closedIn.index,
					kind: "bound",
					loop,
				});
			}
		}
	}
	edges.top.sort(
		(a, b) =>
			a.row - b.row ||
			(across.get(a.loop ?? -1) ?? 0) - (across.get(b.loop ?? -1) ?? 0),
	);
	edges.left.sort((a, b) => a.row - b.row);
	edges.right.sort((a, b) => a.row - b.row);
	return edges;
}

/**
 * Checks a piece for loops the edge rules can't place: the rules decide edges
 * by segment type, and these loops are made or bound off where their segment's
 * type doesn't say how.
 *
 * @remarks
 * Each rule reports once per segment. The rules go when edges are derived
 * from the piece's outline instead.
 *
 * @param fabric - The fabric the piece is part of.
 * @param piece - The piece.
 * @param closing - The row each closed loop was closed in, by loop id.
 * @returns The issues found, in the order of the piece's segments.
 */
export function checkEdges(
	fabric: Fabric,
	piece: FabricPiece,
	closing: ReadonlyMap<number, number>,
): ResolveIssue[] {
	const found = new Map<string, ResolveIssue>();
	function report(row: FabricRow, rule: EdgeRule): void {
		found.set(`${row.segment} ${rule}`, {
			severity: "error",
			rule,
			message: EDGE_ISSUES[rule],
			piece: piece.index,
			segment: row.segment,
		});
	}
	for (const index of piece.rows) {
		const row = fabric.rows[index];
		if (row !== undefined) {
			for (const rule of rowRules(fabric, row, closing)) {
				report(row, rule);
			}
		}
	}
	return [...found.values()];
}
