import type { Side } from "../model/schema/types.ts";
import type { Motion } from "./model/motions.ts";
import type {
	Movement,
	NeedleItem,
	Needles,
	OnNeedle,
	Workable,
} from "./model/needles.ts";

// What each motion and needle operation does to the needles: which loops it
// takes and where it puts them. Expanding a pattern and knitting it both run
// these, so a stitch's effect on the needles is described once.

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

/**
 * Takes up to `count` loops or strands from the left needle's tip, stopping
 * at a marker.
 */
function takeWorkable<Loop>(
	needles: Needles<Loop>,
	count: number,
): Workable<Loop>[] {
	const taken: Workable<Loop>[] = [];
	while (taken.length < count) {
		const [tip] = needles.left;
		if (!isWorkable(tip)) {
			break;
		}
		needles.left.shift();
		taken.push(tip);
		if (isLoop(tip)) {
			needles.lastTaken = tip.loop;
		}
	}
	return taken;
}

/**
 * Makes needles with nothing on them and no holders in use.
 *
 * @returns The needles.
 */
export function createNeedles<Loop>(): Needles<Loop> {
	return { left: [], right: [], holders: new Map(), lastTaken: undefined };
}

/**
 * Counts the loops and lifted strands among a needle's items.
 *
 * @param items - The items.
 * @returns How many are loops or lifted strands.
 */
export function countWorkable<Loop>(
	items: readonly NeedleItem<Loop>[],
): number {
	return items.reduce((total, item) => total + Number(isWorkable(item)), 0);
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
	const at = needles.left.findIndex(
		(item) => item.kind === "marker" && item.slug === slug,
	);
	if (at === -1) {
		return undefined;
	}
	return countWorkable(needles.left.slice(0, at));
}

/**
 * Runs one motion on the needles.
 *
 * @param needles - The needles, changed in place.
 * @param motion - The motion.
 * @param make - Makes the loop the motion makes, if it makes one.
 * @returns What the motion did.
 */
export function move<Loop>(
	needles: Needles<Loop>,
	motion: Motion,
	make: (motion: Motion) => Loop,
): Movement<Loop> {
	switch (motion.do) {
		case "knit":
		case "purl": {
			const worked = takeWorkable(needles, motion.loops);
			const made = make(motion);
			needles.right.unshift({ kind: "loop", loop: made });
			return {
				do: "work",
				worked,
				made,
				short: worked.length < motion.loops,
			};
		}
		case "slip": {
			const [tip] = needles.left;
			if (!isLoop(tip)) {
				return { do: "slip", loop: undefined, short: true };
			}
			needles.left.shift();
			needles.lastTaken = tip.loop;
			needles.right.unshift(tip);
			return { do: "slip", loop: tip.loop, short: false };
		}
		case "returnToLeft":
			for (const item of needles.right.splice(0, motion.loops)) {
				needles.left.unshift(item);
			}
			return { do: "other" };
		case "liftStrand":
			needles.left.unshift({
				kind: "strand",
				between: [needles.lastTaken, needles.left.find(isLoop)?.loop],
				mount: STRAND_MOUNT[motion.from],
			});
			return { do: "other" };
		case "slipKnot":
		case "knitHeld":
		case "pickUp":
		case "yarnOver": {
			const made = make(motion);
			needles.right.unshift({ kind: "loop", loop: made });
			return { do: "make", made };
		}
		case "passOver": {
			const [top, behind] = needles.right;
			if (!isLoop(behind)) {
				return {
					do: "pass",
					passed: undefined,
					over: undefined,
					short: true,
				};
			}
			needles.right.splice(1, 1);
			let over: Loop | undefined;
			if (isLoop(top)) {
				over = top.loop;
			}
			return { do: "pass", passed: behind.loop, over, short: false };
		}
		case "pullThrough": {
			const [top] = needles.right;
			if (!isLoop(top)) {
				return { do: "fasten", loop: undefined, short: true };
			}
			needles.right.shift();
			return { do: "fasten", loop: top.loop, short: false };
		}
		case "formLoop":
		case "cutYarn":
			return { do: "other" };
		default:
			return motion satisfies never;
	}
}

/**
 * Places a ring marker on the right needle.
 *
 * @param needles - The needles, changed in place.
 * @param slug - The marker's slug.
 */
export function placeMarker<Loop>(needles: Needles<Loop>, slug: string): void {
	needles.right.unshift({ kind: "marker", slug });
}

/**
 * Moves a ring marker from the left needle's tip to the right needle.
 *
 * @param needles - The needles, changed in place.
 * @param slug - The marker's slug.
 * @returns `false`, changing nothing, when the left needle's tip isn't that
 * marker.
 */
export function slipMarker<Loop>(
	needles: Needles<Loop>,
	slug: string,
): boolean {
	const [tip] = needles.left;
	if (tip?.kind !== "marker" || tip.slug !== slug) {
		return false;
	}
	needles.left.shift();
	needles.right.unshift(tip);
	return true;
}

/**
 * Takes a ring marker off the left needle's tip.
 *
 * @param needles - The needles, changed in place.
 * @param slug - The marker's slug.
 * @returns `false`, changing nothing, when the left needle's tip isn't that
 * marker.
 */
export function removeMarker<Loop>(
	needles: Needles<Loop>,
	slug: string,
): boolean {
	const [tip] = needles.left;
	if (tip?.kind !== "marker" || tip.slug !== slug) {
		return false;
	}
	needles.left.shift();
	return true;
}

/**
 * Moves the loop at the left needle's tip to a stitch holder.
 *
 * @param needles - The needles, changed in place.
 * @param slug - The holder's slug; a holder not in use yet is started.
 * @param side - The side of the row the loop is held from.
 * @returns The loop held, or `undefined`, changing nothing, when the left
 * needle's tip isn't a loop.
 */
export function hold<Loop>(
	needles: Needles<Loop>,
	slug: string,
	side: Side,
): Loop | undefined {
	const [tip] = needles.left;
	if (!isLoop(tip)) {
		return undefined;
	}
	needles.left.shift();
	const holder = needles.holders.get(slug) ?? { loops: [], side };
	holder.side = side;
	holder.loops.push(tip.loop);
	needles.holders.set(slug, holder);
	return tip.loop;
}

/**
 * Puts a stitch holder's loops back on the left needle, ready to work, and
 * frees the holder.
 *
 * @param needles - The needles, changed in place.
 * @param slug - The holder's slug.
 * @param side - The side of the row they're resumed in: on the side they
 * were held from they come back in the order held, and on the other side
 * reversed.
 * @returns The loops resumed, in the order they're on the left needle: none
 * when the holder isn't in use.
 */
export function resume<Loop>(
	needles: Needles<Loop>,
	slug: string,
	side: Side,
): readonly Loop[] {
	const holder = needles.holders.get(slug);
	if (holder === undefined) {
		return [];
	}
	let { loops } = holder;
	if (holder.side !== side) {
		loops = loops.toReversed();
	}
	needles.left.unshift(
		...loops.map((loop) => ({ kind: "loop", loop }) as const),
	);
	needles.holders.delete(slug);
	return loops;
}

/**
 * Turns the work at the end of a row: the needles swap hands. A short row's
 * unworked loops wait on what is now the right needle.
 *
 * @param needles - The needles, changed in place.
 */
export function turn<Loop>(needles: Needles<Loop>): void {
	[needles.left, needles.right] = [needles.right, needles.left];
	needles.lastTaken = undefined;
}

/**
 * Takes everything off the needles at the end of a piece. Holders stay in
 * use, so a later piece can resume them.
 *
 * @param needles - The needles, changed in place.
 */
export function clearNeedles<Loop>(needles: Needles<Loop>): void {
	needles.left = [];
	needles.right = [];
	needles.lastTaken = undefined;
}
