import type {
	Evaluated,
	ExpandedOperation,
	Operation,
	OperationTimes,
	RowEntry,
	Stitch,
} from "../../../../src/index.ts";

// A knitter's count of the needles, for building patterns that can be worked
// and the rows they work: each needle's loops and ring markers, tip first,
// and how many loops each stitch holder has. It knows nothing of how
// expanding works, only what each stitch and operation does to the needles
// when it can be worked. One that can't be, because the loops it works aren't
// at the tip or a repeat doesn't come exactly to its stop, comes to
// `undefined`.

/** What a needle holds, as a knitter counts it: a loop, or a ring marker. */
type Item = "loop" | { readonly marker: string };

/** The needles and holders, as a knitter counts them. */
interface Knitting {
	/** The needle stitches are worked from, tip first. */
	readonly left: readonly Item[];
	/** The needle stitches are worked onto, tip first. */
	readonly right: readonly Item[];
	/** How many loops each stitch holder in use has, by slug. */
	readonly holders: ReadonlyMap<string, number>;
}

/** The needles once something is worked, and what working it writes out. */
interface Worked<Written> {
	readonly knitting: Knitting;
	readonly written: readonly Written[];
}

/** A row worked, without its side, which only its place in the piece decides. */
interface WorkedRow {
	readonly short: boolean;
	readonly operations: readonly ExpandedOperation[];
}

/** Works one entry, or comes to `undefined` if it can't be worked. */
type Work<Entry, Written> = (
	knitting: Knitting,
	entry: Entry,
) => Worked<Written> | undefined;

/** The most passes a repeat that stops by a count makes here. */
const MAX_PASSES = 50;

/** Needles with nothing on them, and no holders in use. */
const BARE: Knitting = { left: [], right: [], holders: new Map() };

/** `count` loops. */
function loops(count: number): Item[] {
	return Array.from({ length: count }, (): Item => "loop");
}

/** Whether a needle's first `count` items are all loops. */
function loopsAtTip(needle: readonly Item[], count: number): boolean {
	return (
		needle.length >= count &&
		needle.slice(0, count).every((item) => item === "loop")
	);
}

/** How many loops a needle has. */
function loopCount(needle: readonly Item[]): number {
	return needle.filter((item) => item === "loop").length;
}

/** How many loops are on both needles. */
function liveLoops({ left, right }: Knitting): number {
	return loopCount(left) + loopCount(right);
}

/** How many loops the left needle has before a ring marker, if it has the marker. */
function beforeMarker({ left }: Knitting, slug: string): number | undefined {
	const at = left.findIndex(
		(item) => typeof item === "object" && item.marker === slug,
	);
	if (at === -1) {
		return undefined;
	}
	return loopCount(left.slice(0, at));
}

/** The needles with `count` loops taken from the left tip and one made on the right. */
function worked(knitting: Knitting, count: number): Knitting | undefined {
	if (!loopsAtTip(knitting.left, count)) {
		return undefined;
	}
	return {
		...knitting,
		left: knitting.left.slice(count),
		right: ["loop", ...knitting.right],
	};
}

/**
 * The needles once a stitch is worked: how many loops it takes from the left
 * needle's tip and leaves on the right, as knitters work it.
 */
function withStitch(knitting: Knitting, stitch: Stitch): Knitting | undefined {
	switch (stitch) {
		case "slip-knot":
		case "long-tail-cast-on":
		case "pick-up-and-knit":
		case "m1l":
		case "m1r":
			return worked(knitting, 0);
		case "k":
		case "p":
		case "sl1p-wyib":
		case "sl1p-wyif":
			return worked(knitting, 1);
		case "k2tog":
		case "ssk":
			return worked(knitting, 2);
		case "double-stitch": {
			// The stitch slipped, and the yarn over that makes it look double.
			const slipped = worked(knitting, 1);
			return slipped && { ...slipped, right: ["loop", ...slipped.right] };
		}
		case "bo-kwise":
		case "bo-pwise":
			// Worked, then the stitch before it passed over it and off.
			if (!loopsAtTip(knitting.right, 1)) {
				return undefined;
			}
			return worked({ ...knitting, right: knitting.right.slice(1) }, 1);
		case "fasten-off":
			if (!loopsAtTip(knitting.right, 1)) {
				return undefined;
			}
			return { ...knitting, right: knitting.right.slice(1) };
		default:
			return stitch satisfies never;
	}
}

/** What a stop measures on the needles; `undefined` when it can't. */
type Measure = (knitting: Knitting) => number | undefined;

/** What a stop measures, and the count it stops at. */
function stopOf(
	stop: Exclude<Evaluated<OperationTimes>, number>,
): readonly [Measure, number] {
	if ("untilRemaining" in stop) {
		return [({ left }) => loopCount(left), stop.untilRemaining];
	}
	return [(knitting) => beforeMarker(knitting, stop.untilMarker), stop.before];
}

/** Whether `next` is closer to `goal` than `current`, and not past it. */
function closer(current: number, next: number, goal: number): boolean {
	return (
		Math.abs(next - goal) < Math.abs(current - goal) &&
		Math.sign(next - goal) !== -Math.sign(current - goal)
	);
}

/** Two things worked one after the other. */
function then<Written>(
	first: Worked<Written>,
	second: Worked<Written> | undefined,
): Worked<Written> | undefined {
	return (
		second && {
			knitting: second.knitting,
			written: [...first.written, ...second.written],
		}
	);
}

/**
 * `once` worked until `measure` comes to `goal`, each pass coming closer to
 * it: a repeat that stops by a count, when it can be worked.
 */
function until<Written>(
	knitting: Knitting,
	[measure, goal]: readonly [Measure, number],
	once: (knitting: Knitting) => Worked<Written> | undefined,
): Worked<Written> | undefined {
	let state: Worked<Written> = { knitting, written: [] };
	let current = measure(knitting);
	for (let pass = 0; current !== goal; pass += 1) {
		const next = once(state.knitting);
		const measured = next && measure(next.knitting);
		const done = then(state, next);
		if (
			current === undefined ||
			pass === MAX_PASSES ||
			done === undefined ||
			measured === undefined ||
			!closer(current, measured, goal)
		) {
			return undefined;
		}
		state = done;
		current = measured;
	}
	return state;
}

/** `once` worked `count` times. */
function repeated<Written>(
	knitting: Knitting,
	count: number,
	once: (knitting: Knitting) => Worked<Written> | undefined,
): Worked<Written> | undefined {
	let state: Worked<Written> | undefined = { knitting, written: [] };
	for (let pass = 0; pass < count && state !== undefined; pass += 1) {
		state = then(state, once(state.knitting));
	}
	return state;
}

/** Entries worked in order. */
function inOrder<Entry, Written>(
	knitting: Knitting,
	entries: readonly Entry[],
	work: Work<Entry, Written>,
): Worked<Written> | undefined {
	let state: Worked<Written> | undefined = { knitting, written: [] };
	for (const entry of entries) {
		if (state === undefined) {
			return undefined;
		}
		state = then(state, work(state.knitting, entry));
	}
	return state;
}

/** Stitches moved to a holder, as many as `stitches` says. */
function held(
	knitting: Knitting,
	entry: Extract<Evaluated<Operation>, { hold: unknown }>,
): Worked<ExpandedOperation> | undefined {
	let count = entry.stitches;
	if (typeof count !== "number") {
		const [measure, goal] = stopOf(count);
		const current = measure(knitting);
		count = (current ?? -1) - goal;
	}
	if (count < 0 || !loopsAtTip(knitting.left, count)) {
		return undefined;
	}
	const { slug } = entry.hold;
	let { holders } = knitting;
	if (count > 0) {
		holders = new Map([...holders, [slug, (holders.get(slug) ?? 0) + count]]);
	}
	return {
		knitting: { ...knitting, left: knitting.left.slice(count), holders },
		written: [{ hold: entry.hold, stitches: count }],
	};
}

/** A ring marker slipped from the left needle's tip to the right, or removed. */
function marked(
	knitting: Knitting,
	slug: string,
	slipped: boolean,
): Knitting | undefined {
	const [tip, ...rest] = knitting.left;
	if (typeof tip !== "object" || tip.marker !== slug) {
		return undefined;
	}
	let { right } = knitting;
	if (slipped) {
		right = [tip, ...right];
	}
	return { ...knitting, left: rest, right };
}

/** The needles once an operation that writes itself out is worked. */
function withOperation(
	knitting: Knitting,
	entry: Exclude<Evaluated<Operation>, { repeat: unknown } | { hold: unknown }>,
): Knitting | undefined {
	if ("stitch" in entry) {
		return withStitch(knitting, entry.stitch);
	}
	if ("pm" in entry) {
		return {
			...knitting,
			right: [{ marker: entry.pm.slug }, ...knitting.right],
		};
	}
	if ("sm" in entry) {
		return marked(knitting, entry.sm, true);
	}
	if ("rm" in entry) {
		return marked(knitting, entry.rm, false);
	}
	if ("resume" in entry) {
		const holders = new Map(
			[...knitting.holders].filter(([slug]) => slug !== entry.resume),
		);
		const resumed = loops(knitting.holders.get(entry.resume) ?? 0);
		return { ...knitting, left: [...resumed, ...knitting.left], holders };
	}
	if ("pickUp" in entry) {
		let state: Knitting | undefined = knitting;
		for (let stitch = 0; stitch < entry.stitches; stitch += 1) {
			state = state && withStitch(state, entry.with.stitch);
		}
		return state;
	}
	// A clip or a catch, which changes nothing on the needles.
	return knitting;
}

/** One operation worked, and the operations it writes out. */
function workOperation(
	knitting: Knitting,
	entry: Evaluated<Operation>,
): Worked<ExpandedOperation> | undefined {
	if ("hold" in entry) {
		return held(knitting, entry);
	}
	if (!("repeat" in entry)) {
		const after = withOperation(knitting, entry);
		return after && { knitting: after, written: [entry] };
	}
	const { repeat: body, times } = entry;
	function once(state: Knitting) {
		return inOrder(state, body, workOperation);
	}
	if (typeof times === "number") {
		return repeated(knitting, times, once);
	}
	return until(knitting, stopOf(times), once);
}

/** One row entry worked, and the rows it writes out. */
function workRowEntry(
	knitting: Knitting,
	entry: Evaluated<RowEntry>,
): Worked<WorkedRow> | undefined {
	if ("cut" in entry) {
		return { knitting, written: [] };
	}
	if ("operations" in entry) {
		const row = inOrder(knitting, entry.operations, workOperation);
		// Turning swaps the needles.
		return (
			row && {
				knitting: {
					...row.knitting,
					left: row.knitting.right,
					right: row.knitting.left,
				},
				written: [{ short: entry.short, operations: row.written }],
			}
		);
	}
	const { repeat: body, times } = entry;
	function once(state: Knitting) {
		return inOrder(state, body, workRowEntry);
	}
	if (typeof times === "number") {
		return repeated(knitting, times, once);
	}
	return until(knitting, [liveLoops, times.untilStitches], once);
}

export type { Knitting, Worked, WorkedRow };
export {
	BARE,
	beforeMarker,
	liveLoops,
	loopCount,
	loopsAtTip,
	withStitch,
	workOperation,
	workRowEntry,
};
