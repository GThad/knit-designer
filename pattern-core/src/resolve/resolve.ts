import type { Pattern, Piece, Seam } from "../model/schema/types.ts";
import { checkEdges, deriveEdges, edgeStretch } from "./edges.ts";
import { createEvaluator } from "./evaluate.ts";
import { layOutRows } from "./layout.ts";
import type { ResolvedPattern, ResolvedSeam } from "./model/resolved.ts";
import type {
	EdgePointState,
	PieceState,
	PieceWork,
	Simulation,
} from "./model/state.ts";
import { liveLoops, workRowEntry } from "./rows.ts";

const resolvePiece = (
	simulation: Simulation,
	definition: Piece,
	index: number,
): PieceState => {
	const piece: PieceState = {
		index,
		slug: definition.slug,
		label: definition.label,
		firstRow: definition.firstRow,
		rows: [],
		patternRows: 0,
		segments: [],
		markers: new Map(),
		edges: { left: [], right: [], top: [], bottom: [] },
	};
	const [first] = definition.segments;
	if (first === undefined) {
		return piece;
	}
	const work: PieceWork = {
		simulation,
		piece,
		segment: first,
		segmentIndex: 0,
		previousSide: undefined,
	};
	definition.segments.forEach((segment, segmentIndex) => {
		work.segment = segment;
		work.segmentIndex = segmentIndex;
		const rowsBefore = piece.patternRows;
		for (const entry of segment.rows) {
			workRowEntry(work, entry);
		}
		piece.segments.push({
			rows: piece.patternRows - rowsBefore,
			stitches: liveLoops(simulation),
		});
	});
	simulation.left = [];
	simulation.right = [];
	layOutRows(piece.rows);
	piece.edges = deriveEdges(piece);
	simulation.issues.push(...checkEdges(piece));
	return piece;
};

/** Matches the points of two stretches evenly, from the start of each. */
const matchPoints = (
	a: readonly EdgePointState[],
	b: readonly EdgePointState[],
): (readonly [EdgePointState, EdgePointState])[] => {
	const count = Math.max(a.length, b.length);
	const pick = (points: readonly EdgePointState[], index: number) => {
		if (count === 1) {
			return points[0];
		}
		return points[Math.round((index * (points.length - 1)) / (count - 1))];
	};
	const pairs: (readonly [EdgePointState, EdgePointState])[] = [];
	for (let index = 0; index < count; index += 1) {
		const first = pick(a, index);
		const second = pick(b, index);
		if (first !== undefined && second !== undefined) {
			pairs.push([first, second]);
		}
	}
	return pairs;
};

const resolveSeam = (
	simulation: Simulation,
	seam: Seam,
	index: number,
): ResolvedSeam => {
	const a = edgeStretch(simulation, seam.seam[0]);
	const b = edgeStretch(simulation, seam.seam[1]);
	return {
		index,
		yarn: seam.yarn,
		method: seam.method,
		inset: seam.inset,
		stretches: seam.seam,
		points: [a, b],
		pairs: matchPoints(a, b),
	};
};

/**
 * Resolves a pattern in one size: runs its rows on a model of the needles,
 * piece by piece, and works out every row and loop it makes, laid out, with
 * the pieces' edges and the seams between them.
 *
 * @remarks
 * The pattern is assumed to be valid. Checking that is mostly future work; an
 * invalid pattern can resolve to nonsense, or never finish. The issues it
 * reports so far are loops its edge rules can't place.
 *
 * @param pattern - The pattern to resolve.
 * @param size - One of the pattern's size slugs, or `undefined` for a pattern
 * without sizes.
 * @returns What the pattern makes in that size.
 */
export const resolve = (
	pattern: Pattern,
	size: string | undefined,
): ResolvedPattern => {
	const simulation: Simulation = {
		pattern,
		evaluator: createEvaluator(pattern, size),
		loops: [],
		rows: [],
		pieces: [],
		holders: new Map(),
		left: [],
		right: [],
		pickPoint: undefined,
		issues: [],
	};
	pattern.pieces.forEach((definition, index) => {
		simulation.pieces.push(resolvePiece(simulation, definition, index));
	});
	return {
		size,
		pieces: simulation.pieces,
		rows: simulation.rows,
		loops: simulation.loops,
		seams: pattern.finishing.map((seam, index) =>
			resolveSeam(simulation, seam, index),
		),
		issues: simulation.issues,
	};
};
