import type { Side, WorkStitch } from "../../model/schema/types.ts";
import type { Motion } from "../model/motions.ts";
import type { Workable } from "../model/needles.ts";
import { move } from "../needles.ts";
import { MOTIONS } from "../stitches.ts";
import type { Face, LoopKind, Through } from "./model/fabric.ts";
import type { PickUp, RowWork, Step } from "./model/state.ts";

// Working one stitch: running its motions on the needles, and recording what
// each loop it makes is connected to.

/** The face a loop shows on the right side, by the way it was pulled and the side facing the knitter. */
const FACE: Readonly<Record<"front" | "back", Readonly<Record<Side, Face>>>> = {
	front: { rs: "knit", ws: "purl" },
	back: { rs: "purl", ws: "knit" },
};

/** The side of the fabric a slipped loop's strand lies on, by where the yarn was held and the side facing the knitter. */
const STRAND_SIDE: Readonly<
	Record<"front" | "back", Readonly<Record<Side, Side>>>
> = {
	front: { rs: "rs", ws: "ws" },
	back: { rs: "ws", ws: "rs" },
};

/** The way each motion that works loops pulls its new loop: knitting pulls it toward the knitter. */
const PULL = { knit: "front", purl: "back" } as const;

/** How the loop each making motion makes was made. */
const LOOP_KINDS: Partial<Readonly<Record<Motion["do"], LoopKind>>> = {
	knit: "stitch",
	purl: "stitch",
	slipKnot: "slip-knot",
	knitHeld: "long-tail",
	pickUp: "pick-up",
	yarnOver: "yarn-over",
};

function makeLoop(step: Step, kind: LoopKind): number {
	const { knitting, piece, index, made } = step.work;
	const id = knitting.loops.length;
	knitting.loops.push({
		id,
		kind,
		stitch: step.entry.stitch,
		yarn: step.entry.yarn,
		piece,
		row: index,
	});
	knitting.mounts.push("right");
	made.push(id);
	step.made.push(id);
	return id;
}

/** Records loops from earlier rows as worked by this row, each once. */
function consume(work: RowWork, loops: readonly number[]): void {
	for (const loop of loops) {
		const row = work.knitting.loops[loop]?.row;
		if (row !== undefined && row < work.index) {
			work.consumed.add(loop);
		}
	}
}

/** Records a loop knit or purled through what it worked. */
function worked(
	step: Step,
	motion: Extract<Motion, { do: "knit" | "purl" }>,
	items: readonly Workable<number>[],
	made: number,
): void {
	const { work } = step;
	const { mounts, connections } = work.knitting;
	consume(
		work,
		items.flatMap((item) => {
			if (item.kind === "loop") {
				return [item.loop];
			}
			return [];
		}),
	);
	const throughFront = motion.through === "front";
	// Front to back as the knitter sees them: working through the front leg
	// takes the loops from the back. A wrong-side row's knitter sees the
	// fabric from the back.
	let order = items;
	if (throughFront) {
		order = order.toReversed();
	}
	if (work.side === "ws") {
		order = order.toReversed();
	}
	const through = order.map((item): Through => {
		if (item.kind === "strand") {
			const [before, after] = item.between;
			return {
				kind: "strand",
				between: [before ?? null, after ?? null],
				mount: item.mount,
			};
		}
		return {
			kind: "loop",
			loop: item.loop,
			twisted: throughFront === (mounts[item.loop] === "left"),
		};
	});
	connections.push({
		kind: "pulled-through",
		loop: made,
		face: FACE[PULL[motion.do]][work.side],
		through,
	});
}

/** Records a slipped loop, and the strand left across it. */
function slipped(
	step: Step,
	motion: Extract<Motion, { do: "slip" }>,
	loop: number,
): void {
	const { work, entry, operation } = step;
	consume(work, [loop]);
	if (motion.as === "knitwise") {
		work.knitting.mounts[loop] = "left";
	}
	if (motion.yarnHeld === null) {
		return;
	}
	work.knitting.connections.push({
		kind: "slipped",
		loop,
		row: work.index,
		yarn: entry.yarn,
		side: STRAND_SIDE[motion.yarnHeld][work.side],
	});
	work.events.push({
		kind: "slip",
		operation,
		loop,
		yarn: entry.yarn,
		held: motion.yarnHeld,
	});
}

/** Records what a loop made from no loop on the needles was pulled through, if anything. */
function madeFromNothing(step: Step, motion: Motion, made: number): void {
	const { work, pickUp } = step;
	let through: Through | undefined;
	if (motion.do === "knitHeld") {
		through = { kind: "tail" };
	} else if (motion.do === "pickUp" && pickUp !== undefined) {
		through = { kind: "edge", ...pickUp };
	}
	if (through !== undefined) {
		work.knitting.connections.push({
			kind: "pulled-through",
			loop: made,
			face: FACE.front[work.side],
			through: [through],
		});
	}
}

function runMotion(step: Step, motion: Motion): void {
	const { work } = step;
	const { knitting } = work;
	const movement = move(knitting.needles, motion, (making) =>
		makeLoop(step, LOOP_KINDS[making.do] ?? "stitch"),
	);
	if (
		movement.do === "work" &&
		(motion.do === "knit" || motion.do === "purl")
	) {
		worked(step, motion, movement.worked, movement.made);
	} else if (
		movement.do === "slip" &&
		motion.do === "slip" &&
		movement.loop !== undefined
	) {
		slipped(step, motion, movement.loop);
	} else if (movement.do === "make") {
		madeFromNothing(step, motion, movement.made);
	} else if (
		movement.do === "pass" &&
		movement.passed !== undefined &&
		movement.over !== undefined
	) {
		knitting.connections.push({
			kind: "passed-over",
			loop: movement.passed,
			over: movement.over,
		});
	} else if (movement.do === "fasten" && movement.loop !== undefined) {
		knitting.connections.push({
			kind: "fastened",
			loop: movement.loop,
			row: work.index,
		});
	}
}

/**
 * Works one stitch: runs its motions on the needles, and records the loops
 * it makes, what they're connected to, and the stitch in the row's trace.
 *
 * @param work - The row being worked.
 * @param entry - The stitch and its yarn.
 * @param operation - The index of the operation that works it in the row.
 * @param pickUp - The pick-up it's part of, if any.
 * @returns The ids of the loops it made.
 */
export function workStitch(
	work: RowWork,
	entry: WorkStitch,
	operation: number,
	pickUp?: PickUp,
): number[] {
	const step: Step = { work, entry, operation, pickUp, made: [] };
	for (const motion of MOTIONS[entry.stitch]) {
		runMotion(step, motion);
	}
	work.events.push({
		kind: "stitch",
		operation,
		stitch: entry.stitch,
		yarn: entry.yarn,
		made: step.made,
	});
	return step.made;
}
