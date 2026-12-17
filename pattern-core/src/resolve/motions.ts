import type { Motion, OperationEntry } from "../schema/types.ts";
import type { LoopKind } from "./model.ts";
import {
	isLoop,
	isWorkable,
	type LoopState,
	type NeedleItem,
	type ParentState,
	type Strand,
	type Work,
} from "./state.ts";

/** The way each motion pulls its new loop through: knit toward the knitter. */
const PULL = { knit: "front", purl: "back" } as const;

/** The mount a lifted strand gets, by the side it is lifted from. */
const STRAND_MOUNT = { back: "left", front: "right" } as const;

/** What one operation has done so far, while its motions run. */
interface Step {
	readonly work: Work;
	readonly entry: OperationEntry;
	/** Loops this operation made or moved. */
	readonly touched: Set<LoopState>;
	/** Loops formed off the needles, waiting for knit_held. */
	readonly held: ParentState[];
	readonly created: LoopState[];
}

/** Takes `count` loops (or lifted strands) from the tip of a needle. */
const takeWorkable = (
	needle: NeedleItem[],
	count: number,
): (LoopState | Strand)[] => needle.splice(0, count).filter(isWorkable);

/** Takes `count` loops from the tip of a needle. */
const takeLoops = (needle: NeedleItem[], count: number): LoopState[] =>
	needle.splice(0, count).filter(isLoop);

const makeLoop = (
	step: Step,
	kind: LoopKind,
	pull: LoopState["pull"],
	parents: ParentState[],
): void => {
	const { simulation, piece, row } = step.work;
	const loop: LoopState = {
		id: simulation.loops.length,
		kind,
		pull,
		yarn: step.entry.yarn,
		operation: step.entry.operation,
		piece: piece.index,
		row: row.index,
		parents,
		children: [],
		x: Number.NaN,
		level: Number.NaN,
		bound: false,
		fastened: false,
		closedInRow: undefined,
		mount: "right",
	};
	simulation.loops.push(loop);
	step.created.push(loop);
	row.created.push(loop);
	step.touched.add(loop);
	simulation.right.unshift(loop);
};

/** Records loops from earlier rows as worked by this row. */
const consume = (work: Work, items: readonly NeedleItem[]): void => {
	for (const item of items) {
		if (isLoop(item) && item.row < work.row.index) {
			work.row.consumed.push(item);
			work.row.lastConsumed = item;
		}
	}
};

const knitOrPurl = (
	step: Step,
	motion: Extract<Motion, { do: "knit" | "purl" }>,
): void => {
	const { work } = step;
	const worked = takeWorkable(work.simulation.left, motion.loops);
	consume(work, worked);
	const throughFront = motion.through === "front";
	// Parents front to back, as the knitter sees them: working through the
	// front leg takes the loops from the back.
	let order = worked;
	if (throughFront) {
		order = worked.toReversed();
	}
	const parents = order.map((parent): ParentState => {
		if (parent.kind === "strand") {
			return parent;
		}
		return {
			kind: "loop",
			loop: parent,
			twisted: throughFront === (parent.mount === "left"),
			passedOver: false,
		};
	});
	makeLoop(step, "stitch", PULL[motion.do], parents);
};

const slip = (step: Step, motion: Extract<Motion, { do: "slip" }>): void => {
	const { simulation, row } = step.work;
	const [loop] = takeLoops(simulation.left, 1);
	if (loop === undefined) {
		return;
	}
	consume(step.work, [loop]);
	if (motion.as === "knitwise") {
		loop.mount = "left";
	}
	simulation.right.unshift(loop);
	step.touched.add(loop);
	if (motion.yarn_held !== undefined) {
		const held = {
			yarn: step.entry.yarn,
			held: motion.yarn_held,
			operation: step.entry.operation,
		};
		row.slips.set(loop, held);
		row.events.push({ kind: "slip", loop, slip: held });
	}
};

const passOver = (step: Step): void => {
	const { simulation, row } = step.work;
	const [top] = simulation.right;
	const passed = simulation.right.splice(1, 1).filter(isLoop);
	for (const loop of passed) {
		if (!step.touched.has(loop)) {
			loop.bound = true;
			loop.closedInRow = row.index;
		}
	}
	// A loop this same operation made or moved, passed over, is part of the new stitch.
	const inner = passed.filter((loop) => step.touched.has(loop));
	if (isLoop(top)) {
		top.parents.unshift(
			...inner.map(
				(loop): ParentState => ({
					kind: "loop",
					loop,
					twisted: false,
					passedOver: true,
				}),
			),
		);
	}
};

const runMotion = (step: Step, motion: Motion): void => {
	const { simulation, row } = step.work;
	switch (motion.do) {
		case "knit":
		case "purl":
			knitOrPurl(step, motion);
			return;
		case "slip":
			slip(step, motion);
			return;
		case "return_to_left":
			for (const item of simulation.right.splice(0, motion.loops)) {
				simulation.left.unshift(item);
			}
			return;
		case "lift_strand":
			simulation.left.unshift({
				kind: "strand",
				between: [row.lastConsumed, simulation.left.find(isLoop)],
				mount: STRAND_MOUNT[motion.from],
			});
			return;
		case "slip_knot":
			makeLoop(step, "slip-knot", undefined, []);
			return;
		case "form_loop":
			step.held.push({ kind: "thumb" });
			return;
		case "knit_held":
			makeLoop(step, "long-tail", "front", step.held.splice(-1, 1));
			return;
		case "pick_up":
			if (simulation.pickPoint !== undefined) {
				makeLoop(step, "pick-up", "front", [
					{ kind: "edge", point: simulation.pickPoint },
				]);
			}
			return;
		case "yarn_over":
			makeLoop(step, "yarn-over", undefined, []);
			return;
		case "pass_over":
			passOver(step);
			return;
		case "cut_yarn":
			// Yarns being joined or cut only matters to validation.
			return;
		case "pull_through": {
			const [loop] = takeLoops(simulation.right, 1);
			if (loop !== undefined) {
				loop.fastened = true;
				loop.closedInRow = row.index;
			}
			return;
		}
		default:
			motion satisfies never;
	}
};

/** Works one operation entry: runs its motions on the needles. */
export const workOperation = (work: Work, entry: OperationEntry): void => {
	const step: Step = {
		work,
		entry,
		touched: new Set(),
		held: [],
		created: [],
	};
	for (const motion of work.simulation.operations.get(entry.operation) ?? []) {
		runMotion(step, motion);
	}
	for (const loop of step.created) {
		for (const parent of loop.parents) {
			if (parent.kind === "loop" && !parent.passedOver) {
				parent.loop.children.push(loop);
			}
		}
	}
	work.row.events.push({
		kind: "operation",
		operation: entry.operation,
		yarn: entry.yarn,
		created: step.created,
	});
};
