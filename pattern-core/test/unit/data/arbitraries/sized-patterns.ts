import { fc } from "@fast-check/vitest";
import type {
	Evaluated,
	Operation,
	Pattern,
	RowEntry,
	SizedPattern,
} from "../../../../src/index.ts";
import { labelled, withoutLabels } from "./labels.ts";
import { lInstructionsWith, lPiecesOf, PATTERNS } from "./patterns.ts";
import { WORKABLE_PATTERNS } from "./workable.ts";

// Patterns in one size, of any shape, and the changes to them that expanding
// mustn't see. Most can't be worked: their stitches work loops that aren't
// there, their repeats never reach their stops and their markers aren't where
// they're slipped. Their counts are small, so that their repeats written out
// stay small.

/** The most a count in the pieces of SIZED_PATTERNS is. */
const MAX_COUNT = 3;

/** Pieces of any shape, every count in them a small whole number. */
const PIECES = lPiecesOf(
	lInstructionsWith({
		expression: () =>
			labelled(fc.integer({ min: 0, max: MAX_COUNT }), "expression"),
		count: () => labelled(fc.integer({ min: 0, max: MAX_COUNT }), "count"),
		positiveCount: () =>
			labelled(fc.integer({ min: 1, max: MAX_COUNT }), "positive-count"),
	}).rowEntry,
).map(
	// Every count in them is a number, as it is in a sized pattern.
	(pieces) =>
		withoutLabels<Pattern["pieces"]>(pieces) as SizedPattern["pieces"],
);

/**
 * Patterns in one size, of any shape: the workable ones, and ones whose pieces
 * are anything the format allows, most of which can't be worked.
 */
const SIZED_PATTERNS: fc.Arbitrary<SizedPattern> = fc.oneof(
	WORKABLE_PATTERNS,
	fc.tuple(PATTERNS, PIECES).map(([base, pieces]) => {
		const { sizes, formulas: _, pieces: __, ...rest } = base;
		return { ...rest, size: sizes[0], pieces };
	}),
);

/** Operations with every repeat of a number of times written out that many times. */
function writtenOutOperations(
	operations: readonly Evaluated<Operation>[],
): readonly Evaluated<Operation>[] {
	return operations.flatMap((entry) => {
		if (entry.type !== "repeat") {
			return [entry];
		}
		const body = writtenOutOperations(entry.operations);
		if (typeof entry.times !== "number") {
			return [{ ...entry, operations: body }];
		}
		return Array.from({ length: entry.times }, () => body).flat();
	});
}

/** Row entries with every repeat of a number of times written out that many times. */
function writtenOutRows(
	entries: readonly Evaluated<RowEntry>[],
): readonly Evaluated<RowEntry>[] {
	return entries.flatMap((entry) => {
		switch (entry.type) {
			case "row":
				return [
					{ ...entry, operations: writtenOutOperations(entry.operations) },
				];
			case "cut":
				return [entry];
			case "repeat": {
				const body = writtenOutRows(entry.rows);
				if (typeof entry.times !== "number") {
					return [{ ...entry, rows: body }];
				}
				return Array.from({ length: entry.times }, () => body).flat();
			}
			default:
				return entry satisfies never;
		}
	});
}

/** Row entries without their cuts, at any depth. */
function withoutCutsIn(
	entries: readonly Evaluated<RowEntry>[],
): readonly Evaluated<RowEntry>[] {
	return entries.flatMap((entry): readonly Evaluated<RowEntry>[] => {
		switch (entry.type) {
			case "cut":
				return [];
			case "repeat":
				return [{ ...entry, rows: withoutCutsIn(entry.rows) }];
			case "row":
				return [entry];
			default:
				return entry satisfies never;
		}
	});
}

/** A pattern with its rows changed by `change`, in every segment. */
function withRows(
	pattern: SizedPattern,
	change: (
		entries: readonly Evaluated<RowEntry>[],
	) => readonly Evaluated<RowEntry>[],
): SizedPattern {
	return {
		...pattern,
		pieces: pattern.pieces.map((piece) => ({
			...piece,
			segments: piece.segments.map((segment) => ({
				...segment,
				rows: change(segment.rows),
			})),
		})),
	};
}

/**
 * The pattern with every repeat of a number of times, of rows or of
 * operations, replaced by what it repeats, that many times over.
 */
function withRepeatsWrittenOut(pattern: SizedPattern): SizedPattern {
	return withRows(pattern, writtenOutRows);
}

/** The pattern without its cuts. */
function withoutCuts(pattern: SizedPattern): SizedPattern {
	return withRows(pattern, withoutCutsIn);
}

/**
 * The pattern with its outermost stops counted as `count` says. A stop is
 * a repeat that works until a count on the needles, or a hold of stitches
 * until one; the outermost are those in no repeat. `count` is given each
 * stop's place among them, in order, and says how many times its repeat or
 * hold is worked instead, or `undefined` to keep the stop.
 */
function withOutermostStops(
	pattern: SizedPattern,
	count: (stop: number) => number | undefined,
): SizedPattern {
	let stops = 0;
	function next(): number | undefined {
		const times = count(stops);
		stops += 1;
		return times;
	}
	function operation(entry: Evaluated<Operation>): Evaluated<Operation> {
		if (entry.type === "repeat" && typeof entry.times !== "number") {
			const times = next();
			if (times !== undefined) {
				return { ...entry, times };
			}
		}
		if (entry.type === "hold" && typeof entry.stitches !== "number") {
			const stitches = next();
			if (stitches !== undefined) {
				return { ...entry, stitches };
			}
		}
		return entry;
	}
	function rowEntry(entry: Evaluated<RowEntry>): Evaluated<RowEntry> {
		if (entry.type === "row") {
			return { ...entry, operations: entry.operations.map(operation) };
		}
		if (entry.type === "repeat" && typeof entry.times !== "number") {
			const times = next();
			if (times !== undefined) {
				return { ...entry, times };
			}
		}
		return entry;
	}
	return withRows(pattern, (entries) => entries.map(rowEntry));
}

/** How many outermost stops the pattern has: see {@link withOutermostStops}. */
function outermostStopCount(pattern: SizedPattern): number {
	let stops = 0;
	withOutermostStops(pattern, () => {
		stops += 1;
	});
	return stops;
}

/**
 * The pattern with one of its outermost stops (see
 * {@link withOutermostStops}) replaced by a number of times.
 */
function withStopCounted(
	pattern: SizedPattern,
	at: number,
	times: number,
): SizedPattern {
	const counts = new Map([[at, times]]);
	return withOutermostStops(pattern, (stop) => counts.get(stop));
}

export {
	outermostStopCount,
	SIZED_PATTERNS,
	withoutCuts,
	withRepeatsWrittenOut,
	withStopCounted,
};
