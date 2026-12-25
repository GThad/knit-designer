import type {
	EdgeStretch,
	Expression,
	OperationEntry,
	StitchEntry,
	StitchTimes,
} from "../model/schema/types.ts";
import { edgeStretch } from "./edges.ts";
import type { LoopState, NeedleItem, Work } from "./model/state.ts";
import { workOperation } from "./motions.ts";
import { countLoops, isLoop } from "./state.ts";

/** Half a stitch's share of a stretch. */
const HALF = 0.5;

const isMarker = (slug: string) => (item: NeedleItem) =>
	item.kind === "marker" && item.slug === slug;

/**
 * Repeats `once` as `times` says: a number of times, or until a number of
 * loops remain on the left needle, in all or before a ring marker.
 */
const repeat = (work: Work, times: StitchTimes, once: () => void): void => {
	const { simulation } = work;
	const { evaluator } = simulation;
	if (typeof times === "object" && "until_remaining" in times) {
		const goal = evaluator.count(times.until_remaining);
		while (countLoops(simulation.left) > goal) {
			once();
		}
		return;
	}
	if (typeof times === "object" && "until_marker" in times) {
		const goal = evaluator.count(times.before ?? 0);
		const beforeMarker = (): number =>
			countLoops(
				simulation.left.slice(
					0,
					simulation.left.findIndex(isMarker(times.until_marker)),
				),
			);
		while (beforeMarker() > goal) {
			once();
		}
		return;
	}
	const count = evaluator.count(times);
	for (let index = 0; index < count; index += 1) {
		once();
	}
};

const hold = (work: Work, slug: string, stitches: StitchTimes): void => {
	const { simulation, row } = work;
	const holder = simulation.holders.get(slug) ?? { loops: [], side: row.side };
	holder.side = row.side;
	simulation.holders.set(slug, holder);
	repeat(work, stitches, () => {
		const [loop] = simulation.left.splice(0, 1).filter(isLoop);
		if (loop !== undefined) {
			holder.loops.push(loop);
			row.held.push(loop);
		}
	});
};

const resume = (work: Work, slug: string): void => {
	const { simulation, row } = work;
	const holder = simulation.holders.get(slug);
	if (holder === undefined) {
		return;
	}
	// Loops come back in working order on the side they were held from, and
	// reversed on the other side.
	let { loops } = holder;
	if (holder.side !== row.side) {
		loops = holder.loops.toReversed();
	}
	simulation.left.unshift(...loops);
	simulation.holders.delete(slug);
};

/** Picks up stitches spread evenly over an earlier piece's edge stretch. */
const pickUp = (
	work: Work,
	stretch: EdgeStretch,
	entry: OperationEntry,
	stitches: Expression,
): void => {
	const { simulation, row } = work;
	const points = edgeStretch(simulation, stretch);
	const count = simulation.evaluator.count(stitches);
	const loops: LoopState[] = [];
	for (let index = 0; index < count; index += 1) {
		// The point in the middle of this stitch's share of the stretch.
		const at = Math.floor(((index + HALF) * points.length) / count);
		simulation.pickPoint = points[Math.min(points.length - 1, at)];
		const before = row.created.length;
		workOperation(work, entry);
		simulation.pickPoint = undefined;
		loops.push(...row.created.slice(before));
	}
	row.events.push({ kind: "pick-up", stretch, points, loops });
};

/**
 * Works one entry of a row's stitch list: an operation, a repeat, or a marker,
 * holder, pick-up or catch.
 *
 * @param work - The row being worked.
 * @param entry - The entry.
 */
export const workStitchEntry = (work: Work, entry: StitchEntry): void => {
	const { simulation, piece, row } = work;
	if ("operation" in entry) {
		workOperation(work, entry);
	} else if ("repeat" in entry) {
		repeat(work, entry.times, () => {
			for (const item of entry.repeat) {
				workStitchEntry(work, item);
			}
		});
	} else if ("pm" in entry) {
		simulation.right.unshift({ kind: "marker", slug: entry.pm.slug });
	} else if ("sm" in entry) {
		simulation.left.shift();
		simulation.right.unshift({ kind: "marker", slug: entry.sm });
	} else if ("rm" in entry) {
		simulation.left.shift();
	} else if ("clip" in entry) {
		// A removable marker, clipped into the stitch just made.
		const loop = row.created.at(-1);
		if (loop !== undefined) {
			piece.markers.set(entry.clip.slug, loop);
		}
	} else if ("hold" in entry) {
		hold(work, entry.hold.slug, entry.stitches);
	} else if ("resume" in entry) {
		resume(work, entry.resume);
	} else if ("pick_up" in entry) {
		pickUp(work, entry.pick_up, entry.with, entry.stitches);
	} else {
		row.events.push({
			kind: "catch",
			yarn: entry.catch,
			at: row.created.length,
		});
	}
};
