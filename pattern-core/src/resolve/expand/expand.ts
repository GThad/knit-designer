import type {
	Operation,
	OperationTimes,
	Piece,
	Row,
	RowEntry,
	Side,
	WorkStitch,
} from "../../model/schema/types.ts";
import type { Evaluated, SizedPattern } from "../evaluate/model/sized.ts";
import type { ResolveIssue, ResolveRule } from "../model/issue.ts";
import type { Needles } from "../model/needles.ts";
import type { Stack } from "../model/stack.ts";
import {
	clearNeedles,
	countBeforeMarker,
	countWorkable,
	createNeedles,
	hold,
	liveCount,
	move,
	placeMarker,
	removeMarker,
	resume,
	slipMarker,
	turn,
} from "../needles.ts";
import { inOrder, itemsOf, push } from "../stack.ts";
import { MOTIONS } from "../stitches.ts";
import type {
	ExpandedOperation,
	ExpandedPattern,
	ExpandedPiece,
	ExpandedRow,
	ExpandedSegment,
} from "./model/expanded.ts";

// Expanding works a pattern on needles that only count loops: enough to know
// when each repeat stops, so every row can be written out as the operations
// it works. Each step takes the expansion so far and returns a new one.

/** The rules expanding checks, and what each reports. */
const MESSAGES: Readonly<
	Record<
		Extract<
			ResolveRule,
			`needles/${string}` | `repeats/${string}` | `markers/${string}`
		>,
		string
	>
> = {
	"needles/too-few-stitches":
		"A stitch works more stitches than the left needle has before its next marker.",
	"repeats/never-stops":
		"A repeat doesn't come any closer to where it stops, so it would never stop.",
	"repeats/past-stop":
		"A repeat goes past where it stops, so it never stops there exactly.",
	"markers/missing":
		"A marker is slipped, removed or worked toward where it isn't on the left needle.",
};

/** Opposite sides of the fabric. */
const OPPOSITE: Readonly<Record<Side, Side>> = { rs: "ws", ws: "rs" };

/** A loop, as expanding sees it: only counted, so every loop is alike. */
type Loop = true;

/** Makes a loop: every one is the same. */
function makeLoop(): Loop {
	return true;
}

/** Where in the pattern expanding is. */
interface Place {
	/** The index of the piece. */
	readonly piece: number;
	/** The index of the segment in the piece. */
	readonly segment: number;
}

/** A pattern part-way through expanding. */
interface Expansion {
	/** The needles, holding the loops worked so far. */
	readonly needles: Needles<Loop>;
	/** The issues found so far, by piece, segment and rule, so each is reported once. */
	readonly issues: ReadonlyMap<string, ResolveIssue>;
	/** The operations written out so far in the row being worked, the last at the top. */
	readonly operations: Stack<ExpandedOperation>;
	/** The rows written out so far in the segment being worked, the last at the top. */
	readonly rows: Stack<ExpandedRow>;
	/** The side the last row in the piece was worked on. */
	readonly previousSide: Side | undefined;
}

function report(
	expansion: Expansion,
	{ piece, segment }: Place,
	rule: keyof typeof MESSAGES,
): Expansion {
	const key = `${piece} ${segment} ${rule}`;
	if (expansion.issues.has(key)) {
		return expansion;
	}
	const issue: ResolveIssue = {
		severity: "error",
		rule,
		message: MESSAGES[rule],
		piece,
		segment,
	};
	return { ...expansion, issues: new Map([...expansion.issues, [key, issue]]) };
}

/** Writes an operation out at the end of the row. */
function write(expansion: Expansion, operation: ExpandedOperation): Expansion {
	return { ...expansion, operations: push(expansion.operations, operation) };
}

function workStitch(
	expansion: Expansion,
	place: Place,
	entry: WorkStitch,
): Expansion {
	let state = expansion;
	for (const motion of MOTIONS[entry.stitch]) {
		const { needles, result } = move(state.needles, motion, makeLoop);
		state = { ...state, needles };
		if ("short" in result && result.short) {
			state = report(state, place, "needles/too-few-stitches");
		}
	}
	return state;
}

/** Does `once` `times` times. */
function repeatTimes(
	expansion: Expansion,
	times: number,
	once: (expansion: Expansion) => Expansion,
): Expansion {
	let state = expansion;
	for (let index = 0; index < times; index += 1) {
		state = once(state);
	}
	return state;
}

/** Where a repeat stops: when `measure` comes to `goal`. */
interface Stop {
	/** What the repeat measures on the needles; `undefined` when it can't. */
	readonly measure: (needles: Needles<Loop>) => number | undefined;
	readonly goal: number;
}

/**
 * Repeats `once` until it comes to `stop`, stopping early with an issue when a
 * pass doesn't come closer, goes past it, or the measure can't be taken.
 */
function repeatUntil(
	expansion: Expansion,
	place: Place,
	{ measure, goal }: Stop,
	once: (expansion: Expansion) => Expansion,
): Expansion {
	let state = expansion;
	let current = measure(state.needles);
	while (current !== undefined && current !== goal) {
		const before = current;
		state = once(state);
		current = measure(state.needles);
		if (current === undefined) {
			break;
		}
		if (Math.sign(current - goal) === -Math.sign(before - goal)) {
			return report(state, place, "repeats/past-stop");
		}
		if (Math.abs(current - goal) >= Math.abs(before - goal)) {
			return report(state, place, "repeats/never-stops");
		}
	}
	if (current === undefined) {
		return report(state, place, "markers/missing");
	}
	return state;
}

/**
 * Repeats `once` as `times` says: a number of times, or until a number of
 * loops remain on the left needle, in all or before a ring marker.
 */
function repeat(
	expansion: Expansion,
	place: Place,
	times: Evaluated<OperationTimes>,
	once: (expansion: Expansion) => Expansion,
): Expansion {
	if (typeof times === "number") {
		return repeatTimes(expansion, times, once);
	}
	if ("untilRemaining" in times) {
		const remaining: Stop = {
			measure: (needles) => countWorkable(needles.left),
			goal: times.untilRemaining,
		};
		return repeatUntil(expansion, place, remaining, once);
	}
	const beforeMarker: Stop = {
		measure: (needles) => countBeforeMarker(needles, times.untilMarker),
		goal: times.before,
	};
	return repeatUntil(expansion, place, beforeMarker, once);
}

/** Slips or removes a ring marker, writing it out if it's there to slip or remove. */
function slipOrRemove(
	expansion: Expansion,
	place: Place,
	entry: Extract<Evaluated<Operation>, { sm: string } | { rm: string }>,
): Expansion {
	let needles: Needles<Loop> | undefined;
	if ("sm" in entry) {
		needles = slipMarker(expansion.needles, entry.sm);
	} else {
		needles = removeMarker(expansion.needles, entry.rm);
	}
	if (needles === undefined) {
		return report(expansion, place, "markers/missing");
	}
	return write({ ...expansion, needles }, entry);
}

/** How many loops a stitch holder has. */
function heldOn(needles: Needles<Loop>, slug: string): number {
	return Array.from(itemsOf(needles.holders.get(slug)?.loops)).length;
}

/** Moves stitches to a holder, writing out how many it moved. */
function holdStitches(
	expansion: Expansion,
	place: Place,
	side: Side,
	entry: Extract<Evaluated<Operation>, { hold: unknown }>,
): Expansion {
	const { slug } = entry.hold;
	const held = repeat(expansion, place, entry.stitches, (state) => {
		const moved = hold(state.needles, slug, side);
		if (moved === undefined) {
			return report(state, place, "needles/too-few-stitches");
		}
		return { ...state, needles: moved.needles };
	});
	const stitches = heldOn(held.needles, slug) - heldOn(expansion.needles, slug);
	return write(held, { hold: entry.hold, stitches });
}

/** Works one operation on the needles, writing it out. */
function workOperation(
	expansion: Expansion,
	place: Place,
	side: Side,
	entry: Evaluated<Operation>,
): Expansion {
	const { needles } = expansion;
	if ("stitch" in entry) {
		return write(workStitch(expansion, place, entry), entry);
	}
	if ("repeat" in entry) {
		return repeat(expansion, place, entry.times, (state) =>
			entry.repeat.reduce(
				(worked, item) => workOperation(worked, place, side, item),
				state,
			),
		);
	}
	if ("pm" in entry) {
		return write(
			{ ...expansion, needles: placeMarker(needles, entry.pm.slug) },
			entry,
		);
	}
	if ("sm" in entry || "rm" in entry) {
		return slipOrRemove(expansion, place, entry);
	}
	if ("hold" in entry) {
		return holdStitches(expansion, place, side, entry);
	}
	if ("resume" in entry) {
		const resumed = resume(needles, entry.resume, side);
		return write({ ...expansion, needles: resumed.needles }, entry);
	}
	if ("pickUp" in entry) {
		const picked = repeatTimes(expansion, entry.stitches, (state) =>
			workStitch(state, place, entry.with),
		);
		return write(picked, entry);
	}
	return write(expansion, entry);
}

function workRow(
	expansion: Expansion,
	piece: Evaluated<Piece>,
	place: Place,
	entry: Evaluated<Row>,
): Expansion {
	// Rows alternate sides; a piece's cast on row is the opposite of its first row.
	const side = OPPOSITE[expansion.previousSide ?? piece.firstRow];
	const worked = entry.operations.reduce<Expansion>(
		(state, item) => workOperation(state, place, side, item),
		{ ...expansion, operations: undefined },
	);
	const row: ExpandedRow = {
		side,
		short: entry.short,
		operations: inOrder(worked.operations),
	};
	return {
		...worked,
		needles: turn(worked.needles),
		operations: undefined,
		rows: push(worked.rows, row),
		previousSide: side,
	};
}

function workRowEntry(
	expansion: Expansion,
	piece: Evaluated<Piece>,
	place: Place,
	entry: Evaluated<RowEntry>,
): Expansion {
	if ("operations" in entry) {
		return workRow(expansion, piece, place, entry);
	}
	if (!("repeat" in entry)) {
		// A cut only matters to validation: which yarns are attached.
		return expansion;
	}
	const { repeat: repeated, times } = entry;
	function once(state: Expansion): Expansion {
		return repeated.reduce(
			(worked, item) => workRowEntry(worked, piece, place, item),
			state,
		);
	}
	if (typeof times === "number") {
		return repeatTimes(expansion, times, once);
	}
	return repeatUntil(
		expansion,
		place,
		{ measure: liveCount, goal: times.untilStitches },
		once,
	);
}

/** A pattern part-way through expanding, and what it has written out. */
interface Written<Part> {
	readonly expansion: Expansion;
	readonly written: readonly Part[];
}

function expandPiece(
	expansion: Expansion,
	piece: Evaluated<Piece>,
	index: number,
): Written<ExpandedPiece> {
	const { expansion: expanded, written: segments } = piece.segments.reduce<
		Written<ExpandedSegment>
	>(
		({ expansion: state, written }, segment, segmentIndex) => {
			const place = { piece: index, segment: segmentIndex };
			const worked = segment.rows.reduce<Expansion>(
				(rowState, entry) => workRowEntry(rowState, piece, place, entry),
				{ ...state, rows: undefined },
			);
			const out: ExpandedSegment = {
				type: segment.type,
				slug: segment.slug,
				label: segment.label,
				rows: inOrder(worked.rows),
				stitches: liveCount(worked.needles),
			};
			return {
				expansion: { ...worked, rows: undefined },
				written: [...written, out],
			};
		},
		{ expansion: { ...expansion, previousSide: undefined }, written: [] },
	);
	const out: ExpandedPiece = {
		slug: piece.slug,
		label: piece.label,
		firstRow: piece.firstRow,
		segments,
	};
	return {
		expansion: { ...expanded, needles: clearNeedles(expanded.needles) },
		written: [out],
	};
}

/**
 * Writes a sized pattern's repeats out, row by row: works it on needles that
 * count loops, so that each repeat stops where its stop condition says.
 *
 * @remarks
 * A repeat that would never stop, or a stitch that works loops that aren't
 * there, is reported as an issue, and expanding carries on past it: the
 * repeat stops, and the stitch works what there is. A slipped or removed
 * marker that isn't at the left needle's tip is reported and left out.
 *
 * @param pattern - The pattern in one size.
 * @returns The pattern with every row written out, and the issues found.
 */
export function expand(pattern: SizedPattern): ExpandedPattern {
	const start: Expansion = {
		needles: createNeedles(),
		issues: new Map(),
		operations: undefined,
		rows: undefined,
		previousSide: undefined,
	};
	const { expansion, written: pieces } = pattern.pieces.reduce<
		Written<ExpandedPiece>
	>(
		({ expansion: state, written }, piece, index) => {
			const expanded = expandPiece(state, piece, index);
			return {
				expansion: expanded.expansion,
				written: [...written, ...expanded.written],
			};
		},
		{ expansion: start, written: [] },
	);
	return {
		size: pattern.size,
		pieces,
		finishing: pattern.finishing,
		issues: [...expansion.issues.values()],
	};
}
