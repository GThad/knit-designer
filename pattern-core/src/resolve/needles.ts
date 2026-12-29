import type { Side } from "../model/schema/types.ts";
import type { Motion } from "./model/motions.ts";
import type {
	Moved,
	Movement,
	NeedleItem,
	Needles,
	OnNeedle,
	Workable,
} from "./model/needles.ts";
import type { Stack } from "./model/stack.ts";
import { inOrder, itemsOf, push, pushAll } from "./stack.ts";

// What each motion and needle operation does to the needles: which loops it
// takes and where it puts them. Expanding a pattern and knitting it both run
// these, so a stitch's effect on the needles is described once. None changes
// the needles it's given: each returns new ones.

/** The mount a lifted strand gets, by the side it is lifted from. */
const STRAND_MOUNT = { back: "left", front: "right" } as const;

function isLoop<Loop>(
	item: NeedleItem<Loop> | undefined,
): item is OnNeedle<Loop> {
	return item?.kind === "loop";
}

function isWorkable<Loop>(
	item: NeedleItem<Loop> | undefined,
): item is Workable<Loop> {
	return item !== undefined && item.kind !== "marker";
}

function isMarker<Loop>(
	item: NeedleItem<Loop> | undefined,
	slug: string,
): boolean {
	return item?.kind === "marker" && item.slug === slug;
}

/** The first loop on a needle, from its tip. */
function firstLoop<Loop>(needle: Stack<NeedleItem<Loop>>): Loop | undefined {
	for (const item of itemsOf(needle)) {
		if (isLoop(item)) {
			return item.loop;
		}
	}
	return undefined;
}

/**
 * Takes up to `count` loops or strands from the left needle's tip, stopping
 * at a marker.
 */
function takeWorkable<Loop>(
	needles: Needles<Loop>,
	count: number,
): Moved<Loop, readonly Workable<Loop>[]> {
	let { left, lastTaken } = needles;
	let taken: readonly Workable<Loop>[] = [];
	while (taken.length < count && left !== undefined && isWorkable(left.top)) {
		const tip = left.top;
		taken = [...taken, tip];
		if (isLoop(tip)) {
			lastTaken = tip.loop;
		}
		left = left.rest;
	}
	return { needles: { ...needles, left, lastTaken }, result: taken };
}

/** The needles with a loop made at the right needle's tip. */
function withMade<Loop>(needles: Needles<Loop>, made: Loop): Needles<Loop> {
	return {
		...needles,
		right: push(needles.right, { kind: "loop", loop: made }),
	};
}

/** Moves up to `count` items from the right needle's tip to the left's. */
function returnToLeft<Loop>(
	needles: Needles<Loop>,
	count: number,
): Needles<Loop> {
	let { left, right } = needles;
	for (let moved = 0; moved < count && right !== undefined; moved += 1) {
		left = push(left, right.top);
		right = right.rest;
	}
	return { ...needles, left, right };
}

/** Passes the loop behind the right needle's tip over the tip. */
function passOver<Loop>(needles: Needles<Loop>): Moved<Loop, Movement<Loop>> {
	const { right } = needles;
	const behind = right?.rest?.top;
	if (right === undefined || !isLoop(behind)) {
		const result = {
			do: "pass",
			passed: undefined,
			over: undefined,
			short: true,
		} as const;
		return { needles, result };
	}
	let over: Loop | undefined;
	if (isLoop(right.top)) {
		over = right.top.loop;
	}
	return {
		needles: { ...needles, right: push(right.rest?.rest, right.top) },
		result: { do: "pass", passed: behind.loop, over, short: false },
	};
}

/** Takes the right needle's tip off, the yarn's tail drawn through it. */
function pullThrough<Loop>(
	needles: Needles<Loop>,
): Moved<Loop, Movement<Loop>> {
	const { right } = needles;
	if (right === undefined || !isLoop(right.top)) {
		return { needles, result: { do: "fasten", loop: undefined, short: true } };
	}
	return {
		needles: { ...needles, right: right.rest },
		result: { do: "fasten", loop: right.top.loop, short: false },
	};
}

/** Slips the loop at the left needle's tip to the right needle. */
function slip<Loop>(needles: Needles<Loop>): Moved<Loop, Movement<Loop>> {
	const { left } = needles;
	if (left === undefined || !isLoop(left.top)) {
		return { needles, result: { do: "slip", loop: undefined, short: true } };
	}
	return {
		needles: {
			...needles,
			left: left.rest,
			right: push(needles.right, left.top),
			lastTaken: left.top.loop,
		},
		result: { do: "slip", loop: left.top.loop, short: false },
	};
}

/**
 * Makes needles with nothing on them and no holders in use.
 *
 * @returns The needles.
 */
export function createNeedles<Loop>(): Needles<Loop> {
	return {
		left: undefined,
		right: undefined,
		holders: new Map(),
		lastTaken: undefined,
	};
}

/**
 * Counts the loops and lifted strands on a needle.
 *
 * @param needle - The needle's items.
 * @returns How many are loops or lifted strands.
 */
export function countWorkable<Loop>(needle: Stack<NeedleItem<Loop>>): number {
	let count = 0;
	// A loop over the nodes, not itemsOf: counting runs on every pass of a
	// repeat, and a generator is several times slower.
	for (let node = needle; node !== undefined; node = node.rest) {
		count += Number(isWorkable(node.top));
	}
	return count;
}

/**
 * Counts the live loops on both needles.
 *
 * @param needles - The needles.
 * @returns How many loops, lifted strands included, are on them.
 */
export function liveCount<Loop>(needles: Needles<Loop>): number {
	return countWorkable(needles.left) + countWorkable(needles.right);
}

/**
 * Counts the loops on the left needle before a ring marker.
 *
 * @param needles - The needles.
 * @param slug - The marker's slug.
 * @returns How many loops or lifted strands come before the marker, or
 * `undefined` when the marker isn't on the left needle.
 */
export function countBeforeMarker<Loop>(
	needles: Needles<Loop>,
	slug: string,
): number | undefined {
	let count = 0;
	for (let node = needles.left; node !== undefined; node = node.rest) {
		if (isMarker(node.top, slug)) {
			return count;
		}
		count += Number(isWorkable(node.top));
	}
	return undefined;
}

/**
 * Runs one motion on the needles.
 *
 * @param needles - The needles.
 * @param motion - The motion.
 * @param make - Makes the loop the motion makes, if it makes one.
 * @returns The needles afterwards, and what the motion did.
 */
export function move<Loop>(
	needles: Needles<Loop>,
	motion: Motion,
	make: (motion: Motion) => Loop,
): Moved<Loop, Movement<Loop>> {
	switch (motion.do) {
		case "knit":
		case "purl": {
			const { needles: taken, result: worked } = takeWorkable(
				needles,
				motion.loops,
			);
			const made = make(motion);
			return {
				needles: withMade(taken, made),
				result: {
					do: "work",
					worked,
					made,
					short: worked.length < motion.loops,
				},
			};
		}
		case "slip":
			return slip(needles);
		case "returnToLeft":
			return {
				needles: returnToLeft(needles, motion.loops),
				result: { do: "other" },
			};
		case "liftStrand": {
			const strand = {
				kind: "strand",
				between: [needles.lastTaken, firstLoop(needles.left)],
				mount: STRAND_MOUNT[motion.from],
			} as const;
			return {
				needles: { ...needles, left: push(needles.left, strand) },
				result: { do: "other" },
			};
		}
		case "slipKnot":
		case "knitHeld":
		case "pickUp":
		case "yarnOver": {
			const made = make(motion);
			return { needles: withMade(needles, made), result: { do: "make", made } };
		}
		case "passOver":
			return passOver(needles);
		case "pullThrough":
			return pullThrough(needles);
		case "formLoop":
		case "cutYarn":
			return { needles, result: { do: "other" } };
		default:
			return motion satisfies never;
	}
}

/**
 * Places a ring marker on the right needle.
 *
 * @param needles - The needles.
 * @param slug - The marker's slug.
 * @returns The needles with the marker at the right needle's tip.
 */
export function placeMarker<Loop>(
	needles: Needles<Loop>,
	slug: string,
): Needles<Loop> {
	return { ...needles, right: push(needles.right, { kind: "marker", slug }) };
}

/**
 * Moves a ring marker from the left needle's tip to the right needle.
 *
 * @param needles - The needles.
 * @param slug - The marker's slug.
 * @returns The needles with the marker moved, or `undefined` when the left
 * needle's tip isn't that marker.
 */
export function slipMarker<Loop>(
	needles: Needles<Loop>,
	slug: string,
): Needles<Loop> | undefined {
	const { left } = needles;
	if (left === undefined || !isMarker(left.top, slug)) {
		return undefined;
	}
	return { ...needles, left: left.rest, right: push(needles.right, left.top) };
}

/**
 * Takes a ring marker off the left needle's tip.
 *
 * @param needles - The needles.
 * @param slug - The marker's slug.
 * @returns The needles without the marker, or `undefined` when the left
 * needle's tip isn't that marker.
 */
export function removeMarker<Loop>(
	needles: Needles<Loop>,
	slug: string,
): Needles<Loop> | undefined {
	const { left } = needles;
	if (left === undefined || !isMarker(left.top, slug)) {
		return undefined;
	}
	return { ...needles, left: left.rest };
}

/**
 * Moves the loop at the left needle's tip to a stitch holder.
 *
 * @param needles - The needles.
 * @param slug - The holder's slug; a holder not in use yet is started.
 * @param side - The side of the row the loop is held from.
 * @returns The needles with the loop on the holder, and the loop, or
 * `undefined` when the left needle's tip isn't a loop.
 */
export function hold<Loop>(
	needles: Needles<Loop>,
	slug: string,
	side: Side,
): Moved<Loop, Loop> | undefined {
	const { left } = needles;
	if (left === undefined || !isLoop(left.top)) {
		return undefined;
	}
	const loops = push(needles.holders.get(slug)?.loops, left.top.loop);
	const holders = new Map([...needles.holders, [slug, { loops, side }]]);
	return {
		needles: { ...needles, left: left.rest, holders },
		result: left.top.loop,
	};
}

/**
 * Puts a stitch holder's loops back on the left needle, ready to work, and
 * frees the holder.
 *
 * @param needles - The needles.
 * @param slug - The holder's slug.
 * @param side - The side of the row they're resumed in: on the side they
 * were held from they come back in the order held, and on the other side
 * reversed.
 * @returns The needles with the loops on the left needle, and the loops, in
 * the order they're on it from its tip: none when the holder isn't in use.
 */
export function resume<Loop>(
	needles: Needles<Loop>,
	slug: string,
	side: Side,
): Moved<Loop, readonly Loop[]> {
	const holder = needles.holders.get(slug);
	if (holder === undefined) {
		return { needles, result: [] };
	}
	let loops = inOrder(holder.loops);
	if (holder.side !== side) {
		loops = loops.toReversed();
	}
	const holders = new Map(
		[...needles.holders].filter(([other]) => other !== slug),
	);
	const left = pushAll(
		needles.left,
		loops.map((loop) => ({ kind: "loop", loop }) as const),
	);
	return { needles: { ...needles, left, holders }, result: loops };
}

/**
 * Turns the work at the end of a row: the needles swap hands. A short row's
 * unworked loops wait on what is now the right needle.
 *
 * @param needles - The needles.
 * @returns The needles turned.
 */
export function turn<Loop>(needles: Needles<Loop>): Needles<Loop> {
	return {
		...needles,
		left: needles.right,
		right: needles.left,
		lastTaken: undefined,
	};
}

/**
 * Takes everything off the needles at the end of a piece. Holders stay in
 * use, so a later piece can resume them.
 *
 * @param needles - The needles.
 * @returns The needles, empty but for the holders.
 */
export function clearNeedles<Loop>(needles: Needles<Loop>): Needles<Loop> {
	return {
		...needles,
		left: undefined,
		right: undefined,
		lastTaken: undefined,
	};
}
