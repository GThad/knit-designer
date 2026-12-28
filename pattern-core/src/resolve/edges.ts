import type {
	EdgeName,
	EdgeStretch,
	SegmentType,
} from "../model/schema/types.ts";
import type { ResolveIssue, ResolveRule } from "./model/issue.ts";
import type { LoopKind } from "./model/resolved.ts";
import type {
	EdgePointState,
	LoopState,
	PieceState,
	RowState,
	Simulation,
} from "./model/state.ts";
import { END_EDGE, START_EDGE } from "./state.ts";
import { MOTIONS } from "./stitches.ts";

/** Tolerance when comparing positions along an edge. */
const EPSILON = 1e-6;

/** How far above its row a bound-off loop's edge point sits. */
const BOUND_OFFSET = 0.8;

/** Half a stitch: row ends sit this far beyond the outermost loops. */
const HALF = 0.5;

/** What positions points along each edge: the row on a side, else across. */
const POSITION_KEY = {
	left: "row",
	right: "row",
	top: "x",
	bottom: "x",
} as const satisfies Record<EdgeName, "row" | "x">;

function isPlaced(loop: LoopState): boolean {
	return !Number.isNaN(loop.x);
}

function rowEnds(
	piece: PieceState,
	row: RowState,
	previous: RowState | undefined,
	edges: Record<EdgeName, EdgePointState[]>,
): void {
	const xs = [...row.rightSideOrder, ...row.created]
		.filter(isPlaced)
		.map((loop) => loop.x);
	if (xs.length === 0) {
		return;
	}
	const bounds = {
		left: Math.min(...xs) - HALF,
		right: Math.max(...xs) + HALF,
	};
	function point(edge: "left" | "right"): EdgePointState {
		return {
			piece: piece.index,
			edge,
			row: row.index,
			kind: "row-end",
			x: bounds[edge],
			y: row.level + HALF,
			loop: undefined,
		};
	}
	// A short row ends inside the fabric, and the row after it starts there.
	const start = START_EDGE[row.side];
	const end = END_EDGE[row.side];
	if (previous?.short !== true) {
		edges[start].push(point(start));
	}
	if (!row.short) {
		edges[end].push(point(end));
	}
}

function boundPoint(
	piece: PieceState,
	row: RowState,
	loop: LoopState,
): EdgePointState {
	const closing =
		piece.rows.find((candidate) => candidate.index === loop.closedInRow) ?? row;
	// Loops bound off in a bind off segment make the top edge. Loops bound off
	// at the start of a pattern row (a stepped armhole) belong to that row's
	// starting edge.
	let edge: EdgeName = START_EDGE[closing.side];
	if (closing.segmentType === "bindOff") {
		edge = "top";
	}
	return {
		piece: piece.index,
		edge,
		row: closing.index,
		kind: "bound",
		x: loop.x,
		y: loop.level + BOUND_OFFSET,
		loop,
	};
}

/** The resolve rules about edges. */
type EdgeRule = Extract<ResolveRule, `edges/${string}`>;

/** What each edge rule check reports, by its rule. */
const EDGE_ISSUES: Record<EdgeRule, string> = {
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
	Record<LoopKind, { readonly segment: SegmentType; readonly rule: EdgeRule }>
> = {
	"slip-knot": { segment: "castOn", rule: "edges/cast-on" },
	"long-tail": { segment: "castOn", rule: "edges/cast-on" },
	"pick-up": { segment: "pickUp", rule: "edges/pick-up" },
};

/** Whether a row binds off a loop after one of its stitches made a loop that stays live. */
function bindsOffLate(row: RowState): boolean {
	let liveMade = false;
	for (const event of row.events) {
		if (event.kind === "stitch") {
			const passesOver = MOTIONS[event.stitch].some(
				(motion) => motion.do === "passOver",
			);
			if (passesOver && liveMade) {
				return true;
			}
			liveMade ||= event.created.some(
				(loop) => !loop.bound || loop.closedInRow !== row.index,
			);
		}
	}
	return false;
}

/**
 * Derives a piece's edges from its rows, which must already be laid out.
 *
 * @param piece - The piece.
 * @returns Each edge's points, in order along it: across for the top and
 * bottom, up for the sides.
 */
export function deriveEdges(
	piece: PieceState,
): Record<EdgeName, EdgePointState[]> {
	const edges: Record<EdgeName, EdgePointState[]> = {
		left: [],
		right: [],
		top: [],
		bottom: [],
	};
	piece.rows.forEach((row, index) => {
		rowEnds(piece, row, piece.rows[index - 1], edges);
		if (row.segmentType === "castOn" || row.segmentType === "pickUp") {
			for (const loop of row.created) {
				edges.bottom.push({
					piece: piece.index,
					edge: "bottom",
					row: row.index,
					kind: "stitch",
					x: loop.x,
					y: row.level,
					loop,
				});
			}
		}
	});
	for (const row of piece.rows) {
		for (const loop of row.created) {
			if (loop.bound || loop.fastened) {
				const point = boundPoint(piece, row, loop);
				edges[point.edge].push(point);
			}
		}
	}
	edges.top.sort((a, b) => a.x - b.x);
	edges.bottom.sort((a, b) => a.x - b.x);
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
 * Each rule reports once per segment. The rules go when
 * edges are derived from the piece's outline instead.
 *
 * @param piece - The piece, worked.
 * @returns The issues found, in the order of the piece's segments.
 */
export function checkEdges(piece: PieceState): ResolveIssue[] {
	const found = new Map<string, ResolveIssue>();
	function report(row: RowState, rule: EdgeRule): void {
		found.set(`${row.segment} ${rule}`, {
			severity: "error",
			rule,
			message: EDGE_ISSUES[rule],
			piece: piece.index,
			segment: row.segment,
		});
	}
	for (const row of piece.rows) {
		for (const loop of row.created) {
			const bottom = BOTTOM_LOOPS[loop.kind];
			if (bottom !== undefined && row.segmentType !== bottom.segment) {
				report(row, bottom.rule);
			}
		}
		if (row.segmentType !== "bindOff" && bindsOffLate(row)) {
			report(row, "edges/bind-off");
		}
	}
	return [...found.values()];
}

/**
 * Finds the points of a stretch of an earlier piece's edge.
 *
 * @param simulation - The run the piece was worked in.
 * @param stretch - The stretch, naming the piece, the edge, and optionally the
 * removable markers it runs between.
 * @returns The points between the markers, in the stretch's direction.
 */
export function edgeStretch(
	simulation: Simulation,
	stretch: EdgeStretch,
): EdgePointState[] {
	const piece = simulation.pieces.find(
		(candidate) => candidate.slug === stretch.piece,
	);
	if (piece === undefined) {
		return [];
	}
	// On a side edge a marker selects its row; on the top or bottom, its position.
	const key = POSITION_KEY[stretch.edge];
	const { markers } = piece;
	function position(point: EdgePointState): number {
		return point[key];
	}
	function markerPosition(slug: string): number {
		return markers.get(slug)?.[key] ?? Number.NaN;
	}
	let points = piece.edges[stretch.edge];
	if (stretch.from !== null) {
		const from = markerPosition(stretch.from);
		points = points.filter((point) => position(point) >= from - EPSILON);
	}
	if (stretch.to !== null) {
		const to = markerPosition(stretch.to);
		points = points.filter((point) => position(point) <= to + EPSILON);
	}
	if (stretch.reversed) {
		return points.toReversed();
	}
	return points;
}
