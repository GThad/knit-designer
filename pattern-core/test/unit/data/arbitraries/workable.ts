import { fc } from "@fast-check/vitest";
import {
	type Evaluated,
	type ExpandedPattern,
	type ExpandedPiece,
	type ExpandedRow,
	type ExpandedSegment,
	type Operation,
	type OperationTimes,
	type RowEntry,
	type Side,
	type SizedPattern,
	type SizedPiece,
	STITCHES,
} from "../../../../src/index.ts";
import { EDGES } from "../../../../src/model/schema/finishing.ts";
import { SEGMENT_TYPES } from "../../../../src/model/schema/rows.ts";
import {
	BARE,
	beforeMarker,
	type Knitting,
	liveLoops,
	loopCount,
	loopsAtTip,
	type Worked,
	type WorkedRow,
	withStitch,
	workOperation,
	workRowEntry,
} from "./knitting.ts";
import { PATTERNS, SLUGS } from "./patterns.ts";

// Patterns in one size whose every row can be worked, and what expanding each
// comes to. A pattern is built a step at a time, on a knitter's count of the
// needles (knitting.ts): each operation or row entry is drawn from those that
// can be worked from where the needles are, and what it writes out is kept.
// They aren't realistic, only workable: they reach every operation, every
// kind of repeat and stop, nested, short rows, and holders resumed in later
// pieces, so expanding's every way of working a valid pattern is tried.

/** A pattern in one size whose every row can be worked, and what expanding it comes to. */
interface WorkablePattern {
	readonly pattern: SizedPattern;
	readonly expanded: ExpandedPattern;
}

/** Draws values while a pattern is built. */
type Draw = fc.GeneratorValue;

/** What a pattern is built with as it goes: what it draws from, and its next fresh slug. */
interface Building {
	readonly draw: Draw;
	/** The yarn every stitch is worked in. */
	readonly yarn: string;
	/** Makes a slug no other definition in the pattern has. */
	readonly fresh: () => string;
}

/** Entries built, and how the needles are after them. */
interface Built<Entry> {
	readonly entries: readonly Entry[];
	readonly knitting: Knitting;
}

/** Row entries built, how the needles are after them, and the rows they write out. */
interface BuiltRows extends Built<Evaluated<RowEntry>>, Worked<WorkedRow> {}

/** How many entries to build: from `min` to `max`. */
interface Range {
	readonly min: number;
	readonly max: number;
}

/** The deepest a repeat is nested in another. */
const MAX_DEPTH = 2;

/** The most times a repeat is worked here, and the most entries it repeats. */
const MAX_TIMES = 3;

/** Opposite sides of the fabric. */
const OPPOSITE: { readonly [S in Side]: Side } = { rs: "ws", ws: "rs" };

/** The kinds of operation, a stitch more often than the rest. */
const OPERATION_KINDS = [
	"stitch",
	"stitch",
	"stitch",
	"stitch",
	"pm",
	"sm",
	"rm",
	"clip",
	"catch",
	"hold",
	"resume",
	"pickUp",
	"repeat",
] as const;

/** The stitches that make a loop from nothing on the needles, as a pick-up's are. */
const MADE_FROM_NOTHING = [
	"pick-up-and-knit",
	"slip-knot",
	"long-tail-cast-on",
	"m1l",
	"m1r",
] as const;

function integer({ draw }: Building, min: number, max: number): number {
	return draw(fc.integer, { min, max });
}

function oneOf<Item>({ draw }: Building, items: readonly Item[]): Item {
	return draw(() => fc.constantFrom(...items));
}

/** The first ring marker on the left needle, if it has one. */
function firstMarker({ left }: Knitting): string | undefined {
	for (const item of left) {
		if (typeof item === "object") {
			return item.marker;
		}
	}
	return undefined;
}

/** How many loops are at the left needle's tip, before anything else. */
function loopsAtLeftTip({ left }: Knitting): number {
	let count = 0;
	while (loopsAtTip(left, count + 1)) {
		count += 1;
	}
	return count;
}

/** The kinds of operation that can be worked from where the needles are. */
function kindsFor(knitting: Knitting, depth: number) {
	const [tip] = knitting.left;
	const atMarker = typeof tip === "object";
	const kinds = OPERATION_KINDS.filter(
		(kind) =>
			(kind !== "repeat" || depth < MAX_DEPTH) &&
			(atMarker || (kind !== "sm" && kind !== "rm")),
	);
	if (atMarker) {
		// A marker at the tip is slipped or removed as often as a stitch is
		// worked, as only now is there a marker to slip or remove.
		return [...kinds, "sm", "sm", "rm", "rm"] as const;
	}
	return kinds;
}

/** A hold that can be worked, of any kind: a number of stitches, or until a stop. */
function holdFor(building: Building, knitting: Knitting): Evaluated<Operation> {
	const atTip = loopsAtLeftTip(knitting);
	const marker = firstMarker(knitting);
	const slugs = [...knitting.holders.keys(), building.fresh()];
	const hold = { slug: oneOf(building, slugs), label: "" };
	const kinds = (["untilRemaining", "number", "untilMarker"] as const).filter(
		(each) =>
			(each !== "number" || atTip > 0) &&
			(each !== "untilMarker" || marker !== undefined),
	);
	const kind = oneOf(building, kinds);
	if (kind === "number") {
		return { hold, stitches: integer(building, 1, atTip) };
	}
	const count = integer(building, 0, atTip);
	if (kind === "untilMarker" && marker !== undefined) {
		const before = (beforeMarker(knitting, marker) ?? 0) - count;
		return { hold, stitches: { untilMarker: marker, before } };
	}
	const untilRemaining = loopCount(knitting.left) - count;
	return { hold, stitches: { untilRemaining } };
}

/** A repeat of operations built from where the needles are, worked as it can be. */
function repeatFor(
	building: Building,
	knitting: Knitting,
	depth: number,
): Evaluated<Operation> {
	const body = operationsFor(building, knitting, depth + 1, {
		min: 1,
		max: MAX_TIMES,
	}).entries;
	const count = integer(building, 0, MAX_TIMES);
	const passes = workOperation(knitting, { repeat: body, times: count });
	const marker = passes && firstMarker(passes.knitting);
	const kind = oneOf(building, ["number", "untilRemaining", "untilMarker"]);
	let times: Evaluated<OperationTimes> = count;
	if (kind === "untilRemaining" && passes !== undefined) {
		times = { untilRemaining: loopCount(passes.knitting.left) };
	}
	if (kind === "untilMarker" && passes !== undefined && marker !== undefined) {
		const before = beforeMarker(passes.knitting, marker) ?? 0;
		times = { untilMarker: marker, before };
	}
	const entry = { repeat: body, times };
	if (workOperation(knitting, entry) === undefined) {
		// The body worked once, as it was built: always workable.
		return { repeat: body, times: 1 };
	}
	return entry;
}

/** An operation that can be worked from where the needles are. */
function operationFor(
	building: Building,
	knitting: Knitting,
	depth: number,
): Evaluated<Operation> {
	const { yarn } = building;
	const kind = oneOf(building, kindsFor(knitting, depth));
	const [tip] = knitting.left;
	switch (kind) {
		case "stitch": {
			const stitches = STITCHES.filter((stitch) =>
				withStitch(knitting, stitch),
			);
			return { stitch: oneOf(building, stitches), yarn };
		}
		case "pm":
			return { pm: { slug: building.fresh(), label: "" } };
		case "sm":
		case "rm":
			if (typeof tip !== "object") {
				return { catch: yarn };
			}
			if (kind === "sm") {
				return { sm: tip.marker };
			}
			return { rm: tip.marker };
		case "clip":
			return { clip: { slug: building.fresh(), label: "" } };
		case "catch":
			return { catch: yarn };
		case "hold":
			return holdFor(building, knitting);
		case "resume":
			return {
				resume: oneOf(building, [...knitting.holders.keys(), building.fresh()]),
			};
		case "pickUp":
			return {
				pickUp: {
					piece: building.fresh(),
					edge: oneOf(building, EDGES),
					from: null,
					to: null,
					reversed: oneOf(building, [false, true]),
				},
				with: { stitch: oneOf(building, MADE_FROM_NOTHING), yarn },
				stitches: integer(building, 1, MAX_TIMES),
			};
		case "repeat":
			return repeatFor(building, knitting, depth);
		default:
			return kind satisfies never;
	}
}

/** Operations built one after another, each workable after the ones before. */
function operationsFor(
	building: Building,
	knitting: Knitting,
	depth: number,
	{ min, max }: Range,
): Built<Evaluated<Operation>> {
	const count = integer(building, min, max);
	let built: Built<Evaluated<Operation>> = { entries: [], knitting };
	for (let index = 0; index < count; index += 1) {
		const entry = operationFor(building, built.knitting, depth);
		const worked = workOperation(built.knitting, entry);
		if (worked !== undefined) {
			built = { entries: [...built.entries, entry], knitting: worked.knitting };
		}
	}
	return built;
}

/**
 * A row built from where the needles are: operations, and as often as not a
 * repeat that works every loop up to the first marker, or the needle's end.
 */
function rowFor(building: Building, knitting: Knitting): Evaluated<RowEntry> {
	const built = operationsFor(building, knitting, 0, { min: 0, max: 6 });
	const marker = firstMarker(built.knitting);
	let times: Evaluated<OperationTimes> = { untilRemaining: 0 };
	if (marker !== undefined) {
		times = { untilMarker: marker, before: 0 };
	}
	const across = {
		repeat: [{ stitch: "k", yarn: building.yarn }],
		times,
	} as const;
	const knitAcross = workOperation(built.knitting, across);
	if (oneOf(building, [false, true]) && knitAcross !== undefined) {
		const operations = [...built.entries, across];
		return { operations, short: knitAcross.knitting.left.length > 0 };
	}
	// A row turned with loops left to work on the needle is a short row.
	return {
		operations: built.entries,
		short: built.knitting.left.length > 0,
	};
}

/** A repeat of rows built from where the needles are, worked as it can be. */
function rowRepeatFor(
	building: Building,
	knitting: Knitting,
	depth: number,
): Evaluated<RowEntry> {
	const body = rowEntriesFor(building, knitting, depth + 1, {
		min: 1,
		max: 2,
	}).entries;
	const count = integer(building, 0, MAX_TIMES);
	const passes = workRowEntry(knitting, { repeat: body, times: count });
	let entry: Evaluated<RowEntry> = { repeat: body, times: count };
	if (oneOf(building, [false, true]) && passes !== undefined) {
		entry = {
			repeat: body,
			times: { untilStitches: liveLoops(passes.knitting) },
		};
	}
	if (workRowEntry(knitting, entry) === undefined) {
		return { repeat: body, times: 1 };
	}
	return entry;
}

/** Row entries built one after another, each workable after the ones before. */
function rowEntriesFor(
	building: Building,
	knitting: Knitting,
	depth: number,
	{ min, max }: Range,
): BuiltRows {
	const count = integer(building, min, max);
	let built: BuiltRows = {
		entries: [],
		knitting,
		written: [],
	};
	for (let index = 0; index < count; index += 1) {
		const kind = oneOf(building, ["row", "row", "row", "cut", "repeat"]);
		let entry = rowFor(building, built.knitting);
		if (kind === "cut") {
			entry = { cut: building.yarn };
		}
		if (kind === "repeat" && depth < MAX_DEPTH) {
			entry = rowRepeatFor(building, built.knitting, depth);
		}
		const worked = workRowEntry(built.knitting, entry);
		if (worked !== undefined) {
			built = {
				entries: [...built.entries, entry],
				knitting: worked.knitting,
				written: [...built.written, ...worked.written],
			};
		}
	}
	return built;
}

/** A piece built, what expanding it comes to, and the holders' loops after it. */
interface BuiltPiece {
	readonly piece: SizedPiece;
	readonly expanded: ExpandedPiece;
	readonly holders: Knitting["holders"];
}

/** The side a piece's row is worked on: its cast on row the opposite of its first row, then alternately. */
function sideOf(firstRow: Side, row: number): Side {
	if (row % 2 === 0) {
		return OPPOSITE[firstRow];
	}
	return firstRow;
}

/** A piece built on needles that start bare, the holders keeping their loops from before. */
function pieceFor(
	building: Building,
	holders: Knitting["holders"],
): BuiltPiece {
	const firstRow = oneOf(building, ["rs", "ws"] as const);
	const segmentCount = integer(building, 1, MAX_TIMES);
	let knitting: Knitting = { ...BARE, holders };
	let rowsWorked = 0;
	let segments: readonly SizedPiece["segments"][number][] = [];
	let expanded: readonly ExpandedSegment[] = [];
	for (let index = 0; index < segmentCount; index += 1) {
		const built = rowEntriesFor(building, knitting, 0, { min: 0, max: 4 });
		const segment = {
			type: oneOf(building, SEGMENT_TYPES),
			slug: building.fresh(),
			label: "",
		};
		const before = rowsWorked;
		const rows = built.written.map(
			(row, at): ExpandedRow => ({
				side: sideOf(firstRow, before + at),
				...row,
			}),
		);
		segments = [...segments, { ...segment, rows: built.entries }];
		expanded = [
			...expanded,
			{ ...segment, rows, stitches: liveLoops(built.knitting) },
		];
		rowsWorked += rows.length;
		({ knitting } = built);
	}
	const piece = { slug: building.fresh(), label: "", firstRow };
	return {
		piece: { ...piece, segments },
		expanded: { ...piece, segments: expanded },
		holders: knitting.holders,
	};
}

/** Patterns in one size whose every row can be worked, and what expanding each comes to. */
const WORKABLE_PATTERNS: fc.Arbitrary<WorkablePattern> = fc
	.tuple(fc.gen(), PATTERNS, SLUGS)
	.map(([draw, base, yarn]) => {
		let slugs = 0;
		const building: Building = {
			draw,
			yarn,
			fresh: () => {
				slugs += 1;
				return `slug-${slugs}`;
			},
		};
		const { sizes, formulas: _, pieces: __, ...rest } = base;
		const [size] = sizes;
		const pieceCount = integer(building, 1, 2);
		let holders: Knitting["holders"] = new Map();
		let pieces: readonly SizedPiece[] = [];
		let expandedPieces: readonly ExpandedPiece[] = [];
		for (let index = 0; index < pieceCount; index += 1) {
			const built = pieceFor(building, holders);
			pieces = [...pieces, built.piece];
			expandedPieces = [...expandedPieces, built.expanded];
			({ holders } = built);
		}
		return {
			pattern: { ...rest, size, pieces },
			expanded: {
				size,
				pieces: expandedPieces,
				finishing: rest.finishing,
				issues: [],
			},
		};
	});

export { WORKABLE_PATTERNS };
