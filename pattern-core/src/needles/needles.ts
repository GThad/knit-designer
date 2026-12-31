import type { Side } from "../file/model/schema/types.ts";
import type { Making, Motion } from "./model/motions.ts";
import type {
	Movement,
	NeedleItem,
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

function isMarker<Loop>(
	item: NeedleItem<Loop> | undefined,
	slug: string,
): boolean {
	return item?.kind === "marker" && item.slug === slug;
}

/** How many of a needle's items are loops or lifted strands. */
function countWorkable<Loop>(needle: readonly NeedleItem<Loop>[]): number {
	let count = 0;
	for (const item of needle) {
		count += Number(isWorkable(item));
	}
	return count;
}

/** A stitch holder, keeping loops off the needles until they're resumed. */
interface Holder<Loop> {
	/** The held loops, in the order they were held. */
	readonly loops: Loop[];
	/** The side of the row they were last held from. */
	side: Side;
}

/**
 * The two needles and the stitch holders, worked one motion at a time.
 *
 * @remarks
 * Each needle is a list of what it holds, its tip at the end. The needles
 * are generic in what a loop is: expanding a pattern only counts loops, and
 * knitting it makes them, but both move them the same way.
 *
 * @typeParam Loop - What a loop is.
 */
export class Needles<Loop> {
	/** The needle the next stitch is worked from. */
	#left: NeedleItem<Loop>[] = [];
	/** The needle new stitches go onto. */
	#right: NeedleItem<Loop>[] = [];
	/** The stitch holders in use, by slug. */
	readonly #holders = new Map<string, Holder<Loop>>();
	/** The last loop taken from the left needle in this row: the left end of the running strand. */
	#lastTaken: Loop | undefined;

	/**
	 * Counts the live loops on both needles.
	 *
	 * @returns How many loops, lifted strands included, are on them.
	 */
	liveCount(): number {
		return countWorkable(this.#left) + countWorkable(this.#right);
	}

	/**
	 * Counts the loops left to work on the left needle.
	 *
	 * @returns How many loops or lifted strands are on it.
	 */
	remainingCount(): number {
		return countWorkable(this.#left);
	}

	/**
	 * Counts the loops on the left needle before a ring marker.
	 *
	 * @param slug - The marker's slug.
	 * @returns How many loops or lifted strands come before the marker, or
	 * `undefined` when the marker isn't on the left needle.
	 */
	countBeforeMarker(slug: string): number | undefined {
		let count = 0;
		for (let index = this.#left.length - 1; index >= 0; index -= 1) {
			const item = this.#left[index];
			if (isMarker(item, slug)) {
				return count;
			}
			count += Number(isWorkable(item));
		}
		return undefined;
	}

	/**
	 * Counts the loops on a stitch holder.
	 *
	 * @param slug - The holder's slug.
	 * @returns How many loops it holds: none when it isn't in use.
	 */
	heldCount(slug: string): number {
		return this.#holders.get(slug)?.loops.length ?? 0;
	}

	/**
	 * Runs one motion on the needles.
	 *
	 * @param motion - The motion.
	 * @param make - Makes the loop the motion makes, if it makes one, given
	 * the motion that makes it.
	 * @returns What the motion did.
	 */
	move(motion: Motion, make: (making: Making) => Loop): Movement<Loop> {
		switch (motion.do) {
			case "knit":
			case "purl": {
				const worked = this.#takeWorkable(motion.loops);
				const made = make(motion.do);
				this.#right.push({ kind: "loop", loop: made });
				return {
					do: "work",
					worked,
					made,
					short: worked.length < motion.loops,
				};
			}
			case "slip":
				return this.#slip();
			case "returnToLeft":
				this.#returnToLeft(motion.loops);
				return { do: "other" };
			case "liftStrand":
				this.#left.push({
					kind: "strand",
					between: [this.#lastTaken, this.#firstLoopOnLeft()],
					mount: STRAND_MOUNT[motion.from],
				});
				return { do: "other" };
			case "slipKnot":
			case "knitHeld":
			case "pickUp":
			case "yarnOver": {
				const made = make(motion.do);
				this.#right.push({ kind: "loop", loop: made });
				return { do: "make", made };
			}
			case "passOver":
				return this.#passOver();
			case "pullThrough":
				return this.#pullThrough();
			case "formLoop":
			case "cutYarn":
				return { do: "other" };
			default:
				return motion satisfies never;
		}
	}

	/**
	 * Lists what the right needle holds.
	 *
	 * @returns Its loops, lifted strands and ring markers, from the end
	 * farthest from its tip to its tip.
	 */
	onRight(): readonly NeedleItem<Loop>[] {
		return [...this.#right];
	}

	/**
	 * Places a ring marker at the right needle's tip.
	 *
	 * @param slug - The marker's slug.
	 */
	placeMarker(slug: string): void {
		this.#right.push({ kind: "marker", slug });
	}

	/**
	 * Moves a ring marker from the left needle's tip to the right needle.
	 *
	 * @param slug - The marker's slug.
	 * @returns Whether it was moved: not when the left needle's tip isn't that
	 * marker.
	 */
	slipMarker(slug: string): boolean {
		const tip = this.#left.at(-1);
		if (tip === undefined || !isMarker(tip, slug)) {
			return false;
		}
		this.#left.pop();
		this.#right.push(tip);
		return true;
	}

	/**
	 * Takes a ring marker off the left needle's tip.
	 *
	 * @param slug - The marker's slug.
	 * @returns Whether it was taken off: not when the left needle's tip isn't
	 * that marker.
	 */
	removeMarker(slug: string): boolean {
		if (!isMarker(this.#left.at(-1), slug)) {
			return false;
		}
		this.#left.pop();
		return true;
	}

	/**
	 * Moves the loop at the left needle's tip to a stitch holder.
	 *
	 * @param slug - The holder's slug; a holder not in use yet is started.
	 * @param side - The side of the row the loop is held from.
	 * @returns The loop, or `undefined` when the left needle's tip isn't a
	 * loop.
	 */
	hold(slug: string, side: Side): Loop | undefined {
		const tip = this.#left.at(-1);
		if (!isLoop(tip)) {
			return undefined;
		}
		this.#left.pop();
		const holder = this.#holders.get(slug);
		if (holder === undefined) {
			this.#holders.set(slug, { loops: [tip.loop], side });
		} else {
			holder.loops.push(tip.loop);
			holder.side = side;
		}
		return tip.loop;
	}

	/**
	 * Puts a stitch holder's loops back on the left needle, ready to work, and
	 * frees the holder.
	 *
	 * @param slug - The holder's slug.
	 * @param side - The side of the row they're resumed in: on the side they
	 * were held from they come back in the order held, and on the other side
	 * reversed.
	 * @returns The loops, in the order they're on the left needle from its
	 * tip: none when the holder isn't in use.
	 */
	resume(slug: string, side: Side): readonly Loop[] {
		const holder = this.#holders.get(slug);
		if (holder === undefined) {
			return [];
		}
		this.#holders.delete(slug);
		let { loops } = holder;
		if (holder.side !== side) {
			loops = loops.toReversed();
		}
		for (const loop of loops.toReversed()) {
			this.#left.push({ kind: "loop", loop });
		}
		return loops;
	}

	/**
	 * Turns the work at the end of a row: the needles swap hands. A short
	 * row's unworked loops wait on what is now the right needle.
	 */
	turn(): void {
		[this.#left, this.#right] = [this.#right, this.#left];
		this.#lastTaken = undefined;
	}

	/**
	 * Takes everything off the needles at the end of a piece. Holders stay in
	 * use, so a later piece can resume them.
	 */
	clear(): void {
		this.#left = [];
		this.#right = [];
		this.#lastTaken = undefined;
	}

	/** The first loop on the left needle, from its tip. */
	#firstLoopOnLeft(): Loop | undefined {
		return this.#left.findLast(isLoop)?.loop;
	}

	/**
	 * Takes up to `count` loops or strands from the left needle's tip,
	 * stopping at a marker.
	 */
	#takeWorkable(count: number): readonly Workable<Loop>[] {
		const taken: Workable<Loop>[] = [];
		let tip = this.#left.at(-1);
		while (taken.length < count && isWorkable(tip)) {
			this.#left.pop();
			taken.push(tip);
			if (isLoop(tip)) {
				this.#lastTaken = tip.loop;
			}
			tip = this.#left.at(-1);
		}
		return taken;
	}

	/** Slips the loop at the left needle's tip to the right needle. */
	#slip(): Movement<Loop> {
		const tip = this.#left.at(-1);
		if (!isLoop(tip)) {
			return { do: "slip", loop: undefined, short: true };
		}
		this.#left.pop();
		this.#right.push(tip);
		this.#lastTaken = tip.loop;
		return { do: "slip", loop: tip.loop, short: false };
	}

	/** Moves up to `count` items from the right needle's tip to the left's. */
	#returnToLeft(count: number): void {
		for (let moved = 0; moved < count; moved += 1) {
			const tip = this.#right.pop();
			if (tip === undefined) {
				return;
			}
			this.#left.push(tip);
		}
	}

	/** Passes the loop behind the right needle's tip over the tip. */
	#passOver(): Movement<Loop> {
		const behind = this.#right.at(-2);
		if (!isLoop(behind)) {
			return { do: "pass", passed: undefined, over: undefined, short: true };
		}
		const tip = this.#right.at(-1);
		this.#right.splice(-2, 1);
		let over: Loop | undefined;
		if (isLoop(tip)) {
			over = tip.loop;
		}
		return { do: "pass", passed: behind.loop, over, short: false };
	}

	/** Takes the right needle's tip off, the yarn's tail drawn through it. */
	#pullThrough(): Movement<Loop> {
		const tip = this.#right.at(-1);
		if (!isLoop(tip)) {
			return { do: "fasten", loop: undefined, short: true };
		}
		this.#right.pop();
		return { do: "fasten", loop: tip.loop, short: false };
	}
}
