import type { EdgeStretch, Seam } from "../../model/schema/types.ts";
import type { Connection, Fabric, Through } from "../knit/model/fabric.ts";
import type { ResolveIssue } from "../model/issue.ts";
import { checkEdges, closingRows, pieceEdges } from "./edges.ts";
import type {
	EdgePoint,
	Edges,
	Joins,
	MatchedSeam,
	PickedUpLoop,
} from "./model/joins.ts";

/** Half a stitch's share of a stretch. */
const HALF = 0.5;

/** What a stretch with a marker that isn't on its edge reports. */
const MARKER_ISSUE =
	"A stretch runs from or to a marker that isn't clipped into a loop on its edge.";

/** The fabric's edges, and the issues found with the stretches along them. */
interface Edging {
	readonly fabric: Fabric;
	readonly edges: readonly Edges[];
	readonly issues: Map<string, ResolveIssue>;
}

/**
 * Finds the points of a stretch of a piece's edge, between its markers.
 * A marker that isn't clipped into the piece, or on the top or bottom edge
 * isn't clipped into a loop on that edge, is reported, and its stretch has
 * no points.
 */
function stretchPoints(
	edging: Edging,
	stretch: EdgeStretch,
): readonly EdgePoint[] {
	const { fabric, edges, issues } = edging;
	const index = fabric.pieces.findIndex(
		(candidate) => candidate.slug === stretch.piece,
	);
	const piece = fabric.pieces[index];
	const all = edges[index]?.[stretch.edge];
	if (piece === undefined || all === undefined) {
		return [];
	}
	const side = stretch.edge === "left" || stretch.edge === "right";
	// On a side edge a marker selects its row; on the top or bottom, its point.
	function position(point: EdgePoint, at: number): number {
		if (side) {
			return point.row;
		}
		return at;
	}
	function markerPosition(slug: string): number | undefined {
		const clip = piece?.clips.findLast((candidate) => candidate.slug === slug);
		let found: number | undefined;
		if (clip !== undefined && side) {
			found = fabric.loops[clip.loop]?.row;
		} else if (clip !== undefined) {
			const at = all?.findIndex((point) => point.loop === clip.loop) ?? -1;
			if (at !== -1) {
				found = at;
			}
		}
		if (found === undefined) {
			issues.set(`${index} marker`, {
				severity: "error",
				rule: "edges/marker",
				message: MARKER_ISSUE,
				piece: index,
				segment: null,
			});
		}
		return found;
	}
	let from = Number.NEGATIVE_INFINITY;
	let to = Number.POSITIVE_INFINITY;
	if (stretch.from !== null) {
		from = markerPosition(stretch.from) ?? Number.NaN;
	}
	if (stretch.to !== null) {
		to = markerPosition(stretch.to) ?? Number.NaN;
	}
	const points = all.filter((point, at) => {
		const here = position(point, at);
		return here >= from && here <= to;
	});
	if (stretch.reversed) {
		return points.toReversed();
	}
	return points;
}

/** Matches the points of two stretches evenly, from the start of each. */
function matchPoints(
	a: readonly EdgePoint[],
	b: readonly EdgePoint[],
): (readonly [EdgePoint, EdgePoint])[] {
	const count = Math.max(a.length, b.length);
	function pick(points: readonly EdgePoint[], index: number) {
		if (count === 1) {
			return points[0];
		}
		return points[Math.round((index * (points.length - 1)) / (count - 1))];
	}
	const pairs: (readonly [EdgePoint, EdgePoint])[] = [];
	for (let index = 0; index < count; index += 1) {
		const first = pick(a, index);
		const second = pick(b, index);
		if (first !== undefined && second !== undefined) {
			pairs.push([first, second]);
		}
	}
	return pairs;
}

/** What a connection's loop was pulled through; nothing for other connections. */
function connectedThrough(connection: Connection): readonly Through[] {
	if (connection.kind === "pulled-through") {
		return connection.through;
	}
	return [];
}

/** The point each loop picked up along an edge was picked up through. */
function pickUps(edging: Edging): PickedUpLoop[] {
	const picked: PickedUpLoop[] = [];
	for (const connection of edging.fabric.connections) {
		const [through] = connectedThrough(connection);
		if (through?.kind === "edge") {
			const points = stretchPoints(edging, through.stretch);
			// The point in the middle of this stitch's share of the stretch.
			const at = Math.floor(
				((through.stitch + HALF) * points.length) / through.stitches,
			);
			picked.push({
				loop: connection.loop,
				point: points[Math.min(points.length - 1, at)] ?? null,
			});
		}
	}
	return picked;
}

function matchSeam(edging: Edging, seam: Seam, index: number): MatchedSeam {
	const a = stretchPoints(edging, seam.seam[0]);
	const b = stretchPoints(edging, seam.seam[1]);
	return {
		index,
		yarn: seam.yarn,
		method: seam.method,
		inset: seam.inset,
		stretches: seam.seam,
		points: [a, b],
		pairs: matchPoints(a, b),
	};
}

/**
 * Works out where a fabric's pieces can be joined and how they are: each
 * piece's edges, the point each picked-up loop was picked up through, and
 * each seam's points matched evenly from the start of its two stretches.
 *
 * @remarks
 * Edges are decided by each row's segment type, so loops cast on, picked up
 * or bound off where their segment's type doesn't say how are reported, as
 * are stretches with a marker that isn't on their edge.
 *
 * @param fabric - The fabric.
 * @param finishing - The pattern's seams.
 * @returns The edges, pick-ups and seams, and the issues found.
 */
export function join(fabric: Fabric, finishing: readonly Seam[]): Joins {
	const closing = closingRows(fabric);
	const issues: ResolveIssue[] = [];
	const edges = fabric.pieces.map((piece) => {
		issues.push(...checkEdges(fabric, piece, closing));
		return pieceEdges(fabric, piece, closing);
	});
	const edging: Edging = { fabric, edges, issues: new Map() };
	const picked = pickUps(edging);
	const seams = finishing.map((seam, index) => matchSeam(edging, seam, index));
	return {
		edges,
		pickUps: picked,
		seams,
		issues: [...issues, ...edging.issues.values()],
	};
}
