import type {
	Evaluated,
	Operation,
	OperationTimes,
	RowEntry,
	Stitch,
} from "../../../../src/index.ts";

// A knitter's count of the needles, for building patterns that can be
// worked: each needle's loops and ring markers, tip first, and how many
// loops each stitch holder has. It knows only what each stitch and operation
// does to the count, as a knitter counts it, and whether it can be worked
// there: one that can't, because the loops it works aren't at the tip or a
// repeat doesn't come exactly to its stop, comes to `undefined`.

/** What a needle holds, as a knitter counts it: a loop, or a ring marker. */
type Item = "loop" | { readonly marker: string };

/** The needles and holders, as a knitter counts them. */
interface Count {
	/** The needle stitches are worked from, tip first. */
	readonly left: readonly Item[];
	/** The needle stitches are worked onto, tip first. */
	readonly right: readonly Item[];
	/** How many loops each stitch holder in use has, by slug. */
	readonly holders: ReadonlyMap<string, number>;
}

/** What a stop measures on the needles; `undefined` when it can't. */
type Measure = (count: Count) => number | undefined;

/** Works one entry on the count, or comes to `undefined` if it can't be worked. */
type Work<Entry> = (count: Count, entry: Entry) => Count | undefined;

/** The most passes a repeat that stops by a count makes here. */
const MAX_PASSES = 50;

/** How many loops are at a needle's tip, before a marker or its end. */
function loopsAtTip(needle: readonly Item[]): number {
	const marker = needle.findIndex((item) => item !== "loop");
	if (marker === -1) {
		return needle.length;
	}
	return marker;
}

/** How many loops a needle has. */
function loopCount(needle: readonly Item[]): number {
	return needle.filter((item) => item === "loop").length;
}

/** How many loops are on both needles. */
function liveLoops({ left, right }: Count): number {
	return loopCount(left) + loopCount(right);
}

/** How many loops the left needle has before a ring marker, if it has the marker. */
function beforeMarker({ left }: Count, slug: string): number | undefined {
	const at = left.findIndex(
		(item) => typeof item === "object" && item.marker === slug,
	);
	if (at === -1) {
		return undefined;
	}
	return loopCount(left.slice(0, at));
}

/** The first ring marker on the left needle, if it has one. */
function firstMarker({ left }: Count): string | undefined {
	for (const item of left) {
		if (typeof item === "object") {
			return item.marker;
		}
	}
	return undefined;
}

/** The count with `taken` loops taken from the left tip and `made` put on the right. */
function worked(count: Count, taken: number, made: number): Count | undefined {
	if (loopsAtTip(count.left) < taken) {
		return undefined;
	}
	const loops = Array.from({ length: made }, (): Item => "loop");
	return {
		...count,
		left: count.left.slice(taken),
		right: [...loops, ...count.right],
	};
}

/**
 * The count once a stitch is worked: how many loops it takes from the left
 * needle's tip and leaves on the right, as knitters count it.
 */
function withStitch(count: Count, stitch: Stitch): Count | undefined {
	switch (stitch) {
		case "slip-knot":
		case "long-tail-cast-on":
		case "pick-up-and-knit":
		case "m1l":
		case "m1r":
			return worked(count, 0, 1);
		case "k":
		case "p":
		case "sl1p-wyib":
		case "sl1p-wyif":
			return worked(count, 1, 1);
		case "k2tog":
		case "ssk":
			return worked(count, 2, 1);
		case "double-stitch":
			// The stitch slipped, and the yarn over that makes it look double.
			return worked(count, 1, 2);
		case "bo-kwise":
		case "bo-pwise":
			// Worked, then the stitch before it passed over it and off.
			if (loopsAtTip(count.right) < 1) {
				return undefined;
			}
			return worked({ ...count, right: count.right.slice(1) }, 1, 1);
		case "fasten-off":
			if (loopsAtTip(count.right) < 1) {
				return undefined;
			}
			return { ...count, right: count.right.slice(1) };
		default:
			return stitch satisfies never;
	}
}

/** What a stop measures, and the count it stops at. */
function stopOf(
	stop: Exclude<Evaluated<OperationTimes>, number>,
): readonly [Measure, number] {
	switch (stop.type) {
		case "untilRemaining":
			return [({ left }) => loopCount(left), stop.stitches];
		case "untilMarker":
			return [(count) => beforeMarker(count, stop.marker), stop.before];
		default:
			return stop satisfies never;
	}
}

/** Whether `next` is closer to `goal` than `current`, and not past it. */
function closer(current: number, next: number, goal: number): boolean {
	return (
		Math.abs(next - goal) < Math.abs(current - goal) &&
		Math.sign(next - goal) !== -Math.sign(current - goal)
	);
}

/** `once` worked until `measure` comes to `goal`, each pass coming closer to it. */
function until(
	count: Count,
	[measure, goal]: readonly [Measure, number],
	once: (count: Count) => Count | undefined,
): Count | undefined {
	let state = count;
	let current = measure(count);
	for (let pass = 0; current !== goal; pass += 1) {
		const next = once(state);
		const measured = next && measure(next);
		if (
			current === undefined ||
			pass === MAX_PASSES ||
			next === undefined ||
			measured === undefined ||
			!closer(current, measured, goal)
		) {
			return undefined;
		}
		state = next;
		current = measured;
	}
	return state;
}

/** `once` worked `times` times. */
function repeated(
	count: Count,
	times: number,
	once: (count: Count) => Count | undefined,
): Count | undefined {
	let state: Count | undefined = count;
	for (let pass = 0; pass < times && state !== undefined; pass += 1) {
		state = once(state);
	}
	return state;
}

/** Entries worked in order. */
function inOrder<Entry>(
	count: Count,
	entries: readonly Entry[],
	work: Work<Entry>,
): Count | undefined {
	let state: Count | undefined = count;
	for (const entry of entries) {
		state = state && work(state, entry);
	}
	return state;
}

/** Stitches moved to a holder, as many as `stitches` says. */
function held(
	count: Count,
	entry: Extract<Evaluated<Operation>, { type: "hold" }>,
): Count | undefined {
	let { stitches } = entry;
	if (typeof stitches !== "number") {
		const [measure, goal] = stopOf(stitches);
		stitches = (measure(count) ?? -1) - goal;
	}
	if (stitches < 0 || loopsAtTip(count.left) < stitches) {
		return undefined;
	}
	const { slug } = entry.holder;
	const holders = new Map(count.holders);
	if (stitches > 0) {
		holders.set(slug, (holders.get(slug) ?? 0) + stitches);
	}
	return { ...count, left: count.left.slice(stitches), holders };
}

/** A ring marker slipped from the left needle's tip to the right, or removed. */
function marked(
	count: Count,
	slug: string,
	slipped: boolean,
): Count | undefined {
	const [tip, ...rest] = count.left;
	if (typeof tip !== "object" || tip.marker !== slug) {
		return undefined;
	}
	let { right } = count;
	if (slipped) {
		right = [tip, ...right];
	}
	return { ...count, left: rest, right };
}

/** The count once an operation is worked, if it can be. */
function workOperation(
	count: Count,
	entry: Evaluated<Operation>,
): Count | undefined {
	switch (entry.type) {
		case "work":
			return withStitch(count, entry.stitch);
		case "repeat": {
			const { operations: body, times } = entry;
			function once(state: Count): Count | undefined {
				return inOrder(state, body, workOperation);
			}
			if (typeof times === "number") {
				return repeated(count, times, once);
			}
			return until(count, stopOf(times), once);
		}
		case "hold":
			return held(count, entry);
		case "pm":
			return {
				...count,
				right: [{ marker: entry.marker.slug }, ...count.right],
			};
		case "sm":
			return marked(count, entry.marker, true);
		case "rm":
			return marked(count, entry.marker, false);
		case "resume": {
			const holders = new Map(count.holders);
			holders.delete(entry.holder);
			const resumed = Array.from(
				{ length: count.holders.get(entry.holder) ?? 0 },
				(): Item => "loop",
			);
			return { ...count, left: [...resumed, ...count.left], holders };
		}
		case "pickUp":
			return repeated(count, entry.stitches, (state) =>
				withStitch(state, entry.with.stitch),
			);
		case "clip":
		case "catch":
			// Nothing changes on the needles.
			return count;
		default:
			return entry satisfies never;
	}
}

/** The count once a row entry is worked, if it can be. */
function workRowEntry(
	count: Count,
	entry: Evaluated<RowEntry>,
): Count | undefined {
	switch (entry.type) {
		case "cut":
			return count;
		case "row": {
			const row = inOrder(count, entry.operations, workOperation);
			// Turning swaps the needles.
			return row && { ...row, left: row.right, right: row.left };
		}
		case "repeat": {
			const { rows: body, times } = entry;
			function once(state: Count): Count | undefined {
				return inOrder(state, body, workRowEntry);
			}
			if (typeof times === "number") {
				return repeated(count, times, once);
			}
			return until(count, [liveLoops, times.stitches], once);
		}
		default:
			return entry satisfies never;
	}
}

export type { Count };
export {
	beforeMarker,
	firstMarker,
	liveLoops,
	loopCount,
	loopsAtTip,
	withStitch,
	workOperation,
	workRowEntry,
};
