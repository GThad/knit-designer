import { fc } from "@fast-check/vitest";
import { EDGES } from "../../../../src/file/model/schema/finishing.ts";
import { SEGMENT_TYPES } from "../../../../src/file/model/schema/rows.ts";
import {
	type Evaluated,
	type Operation,
	type OperationTimes,
	type RowEntry,
	type SizedPattern,
	type SizedPiece,
	STITCHES,
} from "../../../../src/index.ts";
import {
	beforeMarker,
	type Count,
	firstMarker,
	liveLoops,
	loopCount,
	loopsAtTip,
	withStitch,
	workOperation,
	workRowEntry,
} from "./knitting.ts";
import { PATTERNS, SLUGS } from "./patterns.ts";

// Patterns in one size whose every row can be worked. A pattern is built a
// step at a time on a knitter's count of the needles (knitting.ts). Each
// operation or row entry is drawn from those that can be worked from where
// the count is. The count says only whether something can be worked, not what
// expanding writes out: that's for the tests to say. The patterns aren't
// realistic, only workable: they reach every operation, every kind of repeat
// and stop, nested, short rows, and holders resumed in later pieces.

/** What a pattern is built with as it goes. */
interface Building {
	/** Draws the pattern's values. */
	readonly draw: fc.GeneratorValue;
	/** The yarn every stitch is worked in. */
	readonly yarn: string;
	/** Whether repeats and holds may stop by a count on the needles, or only work a number of times. */
	readonly stops: boolean;
	/** Makes a slug no other definition in the pattern has. */
	readonly fresh: () => string;
}

/** Entries built, and the count after them. */
interface Built<Entry> {
	readonly entries: readonly Entry[];
	readonly count: Count;
}

/** The deepest a repeat is nested in another. */
const MAX_DEPTH = 2;

/** The most times a repeat is worked here, and the most entries it repeats. */
const MAX_TIMES = 3;

/** The kinds of operation, a stitch more often than the rest. */
const OPERATION_KINDS = [
	"work",
	"work",
	"work",
	"work",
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

function oneOf<Choice>({ draw }: Building, items: readonly Choice[]): Choice {
	return draw(() => fc.constantFrom(...items));
}

/** The kinds of operation that can be worked from where the count is. */
function kindsFor(count: Count, depth: number) {
	const atMarker = typeof count.left[0] === "object";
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

/** A hold that can be worked: a number of stitches or, with stops, until one. */
function holdFor(building: Building, count: Count): Evaluated<Operation> {
	const atTip = loopsAtTip(count.left);
	const marker = firstMarker(count);
	const slugs = [...count.holders.keys(), building.fresh()];
	const holder = { slug: oneOf(building, slugs), label: "" };
	const stitches = integer(building, 0, atTip);
	const kinds = (["number", "untilRemaining", "untilMarker"] as const).filter(
		(each) =>
			each === "number" ||
			(building.stops && (each !== "untilMarker" || marker !== undefined)),
	);
	const kind = oneOf(building, kinds);
	if (kind === "untilMarker" && marker !== undefined) {
		const before = (beforeMarker(count, marker) ?? 0) - stitches;
		return {
			type: "hold",
			holder,
			stitches: { type: "untilMarker", marker, before },
		};
	}
	if (kind === "untilRemaining") {
		const remaining = loopCount(count.left) - stitches;
		return {
			type: "hold",
			holder,
			stitches: { type: "untilRemaining", stitches: remaining },
		};
	}
	return { type: "hold", holder, stitches };
}

/**
 * A repeat of operations built from where the count is: a number of times
 * or, with stops, until where that many passes leave the needles.
 */
function repeatFor(
	building: Building,
	count: Count,
	depth: number,
): Evaluated<Operation> {
	const body = operationsFor(building, count, depth + 1, MAX_TIMES).entries;
	const passes = integer(building, 0, MAX_TIMES);
	const after = workOperation(count, {
		type: "repeat",
		operations: body,
		times: passes,
	});
	const marker = after && firstMarker(after);
	let kinds: readonly ("number" | "untilRemaining" | "untilMarker")[] = [
		"number",
	];
	if (building.stops) {
		kinds = ["number", "untilRemaining", "untilMarker"];
	}
	const kind = oneOf(building, kinds);
	let times: Evaluated<OperationTimes> = passes;
	if (kind === "untilRemaining" && after !== undefined) {
		times = { type: "untilRemaining", stitches: loopCount(after.left) };
	}
	if (kind === "untilMarker" && after !== undefined && marker !== undefined) {
		times = {
			type: "untilMarker",
			marker,
			before: beforeMarker(after, marker) ?? 0,
		};
	}
	const entry = { type: "repeat", operations: body, times } as const;
	if (workOperation(count, entry) === undefined) {
		// The body worked once, as it was built: always workable.
		return { type: "repeat", operations: body, times: 1 };
	}
	return entry;
}

/** An operation that can be worked from where the count is. */
function operationFor(
	building: Building,
	count: Count,
	depth: number,
): Evaluated<Operation> {
	const { yarn } = building;
	const kind = oneOf(building, kindsFor(count, depth));
	const [tip] = count.left;
	switch (kind) {
		case "work": {
			const stitches = STITCHES.filter((stitch) => withStitch(count, stitch));
			return { type: "work", stitch: oneOf(building, stitches), yarn };
		}
		case "pm":
			return { type: "pm", marker: { slug: building.fresh(), label: "" } };
		case "sm":
		case "rm":
			if (typeof tip !== "object") {
				return { type: "catch", yarn };
			}
			return { type: kind, marker: tip.marker };
		case "clip":
			return { type: "clip", marker: { slug: building.fresh(), label: "" } };
		case "catch":
			return { type: "catch", yarn };
		case "hold":
			return holdFor(building, count);
		case "resume":
			return {
				type: "resume",
				holder: oneOf(building, [...count.holders.keys(), building.fresh()]),
			};
		case "pickUp":
			return {
				type: "pickUp",
				along: {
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
			return repeatFor(building, count, depth);
		default:
			return kind satisfies never;
	}
}

/** Up to `most` operations built one after another, each workable after the ones before. */
function operationsFor(
	building: Building,
	count: Count,
	depth: number,
	most: number,
): Built<Evaluated<Operation>> {
	// A repeat's body works something; a row or segment may work nothing.
	let least = 1;
	if (depth === 0) {
		least = 0;
	}
	const length = integer(building, least, most);
	let built: Built<Evaluated<Operation>> = { entries: [], count };
	for (let index = 0; index < length; index += 1) {
		const entry = operationFor(building, built.count, depth);
		const after = workOperation(built.count, entry);
		if (after !== undefined) {
			built = { entries: [...built.entries, entry], count: after };
		}
	}
	return built;
}

/**
 * A row built from where the count is: operations, and as often as not a
 * repeat that knits every loop up to the first marker, or the needle's end.
 */
function rowFor(building: Building, count: Count): Evaluated<RowEntry> {
	const built = operationsFor(building, count, 0, 6);
	const marker = firstMarker(built.count);
	let times: Evaluated<OperationTimes> = loopsAtTip(built.count.left);
	if (building.stops && marker !== undefined) {
		times = { type: "untilMarker", marker, before: 0 };
	} else if (building.stops) {
		times = { type: "untilRemaining", stitches: 0 };
	}
	const across: Evaluated<Operation> = {
		type: "repeat",
		operations: [{ type: "work", stitch: "k", yarn: building.yarn }],
		times,
	};
	const knitAcross = workOperation(built.count, across);
	if (oneOf(building, [false, true]) && knitAcross !== undefined) {
		return {
			type: "row",
			operations: [...built.entries, across],
			short: knitAcross.left.length > 0,
		};
	}
	// A row turned with loops left to work on the needle is a short row.
	return {
		type: "row",
		operations: built.entries,
		short: built.count.left.length > 0,
	};
}

/**
 * A repeat of rows built from where the count is: a number of times or,
 * with stops, until as many stitches as that many passes leave.
 */
function rowRepeatFor(
	building: Building,
	count: Count,
	depth: number,
): Evaluated<RowEntry> {
	const body = rowEntriesFor(building, count, depth + 1, 2).entries;
	const passes = integer(building, 0, MAX_TIMES);
	const after = workRowEntry(count, {
		type: "repeat",
		rows: body,
		times: passes,
	});
	let entry: Evaluated<RowEntry> = {
		type: "repeat",
		rows: body,
		times: passes,
	};
	if (building.stops && oneOf(building, [false, true]) && after) {
		entry = {
			type: "repeat",
			rows: body,
			times: { type: "untilStitches", stitches: liveLoops(after) },
		};
	}
	if (workRowEntry(count, entry) === undefined) {
		return { type: "repeat", rows: body, times: 1 };
	}
	return entry;
}

/** Up to `most` row entries built one after another, each workable after the ones before. */
function rowEntriesFor(
	building: Building,
	count: Count,
	depth: number,
	most: number,
): Built<Evaluated<RowEntry>> {
	// A repeat's body works something; a row or segment may work nothing.
	let least = 1;
	if (depth === 0) {
		least = 0;
	}
	const length = integer(building, least, most);
	let built: Built<Evaluated<RowEntry>> = { entries: [], count };
	for (let index = 0; index < length; index += 1) {
		const kind = oneOf(building, ["row", "row", "row", "cut", "repeat"]);
		let entry = rowFor(building, built.count);
		if (kind === "cut") {
			entry = { type: "cut", yarn: building.yarn };
		}
		if (kind === "repeat" && depth < MAX_DEPTH) {
			entry = rowRepeatFor(building, built.count, depth);
		}
		const after = workRowEntry(built.count, entry);
		if (after !== undefined) {
			built = { entries: [...built.entries, entry], count: after };
		}
	}
	return built;
}

/** A piece built on needles that start bare, the holders keeping their loops from before. */
function pieceFor(
	building: Building,
	holders: Count["holders"],
): Built<SizedPiece> {
	let count: Count = { left: [], right: [], holders };
	let segments: readonly SizedPiece["segments"][number][] = [];
	const segmentCount = integer(building, 1, MAX_TIMES);
	for (let index = 0; index < segmentCount; index += 1) {
		const built = rowEntriesFor(building, count, 0, 4);
		const segment = {
			type: oneOf(building, SEGMENT_TYPES),
			slug: building.fresh(),
			label: "",
			rows: built.entries,
		};
		segments = [...segments, segment];
		({ count } = built);
	}
	const piece: SizedPiece = {
		slug: building.fresh(),
		label: "",
		firstRow: oneOf(building, ["rs", "ws"] as const),
		segments,
	};
	return { entries: [piece], count };
}

/** Workable patterns, their repeats and holds stopping by a count on the needles or not, as `stops` says. */
function workablePatterns(stops: boolean): fc.Arbitrary<SizedPattern> {
	return fc.tuple(fc.gen(), PATTERNS, SLUGS).map(([draw, base, yarn]) => {
		let slugs = 0;
		const building: Building = {
			draw,
			yarn,
			stops,
			fresh: () => {
				slugs += 1;
				return `slug-${slugs}`;
			},
		};
		const { sizes, formulas: _, pieces: __, ...rest } = base;
		let holders: Count["holders"] = new Map();
		let pieces: readonly SizedPiece[] = [];
		const pieceCount = integer(building, 1, 2);
		for (let index = 0; index < pieceCount; index += 1) {
			const built = pieceFor(building, holders);
			pieces = [...pieces, ...built.entries];
			({ holders } = built.count);
		}
		return { ...rest, size: sizes[0], pieces };
	});
}

/** Patterns in one size whose every row can be worked. */
const WORKABLE_PATTERNS = workablePatterns(true);

/**
 * Patterns in one size whose every row can be worked, every repeat and hold
 * in them a number of times.
 */
const COUNTED_PATTERNS = workablePatterns(false);

export { COUNTED_PATTERNS, WORKABLE_PATTERNS };
