import type { Evaluator } from "../evaluate.ts";
import type {
	EdgeName,
	Motion,
	Pattern,
	Segment,
	Side,
} from "../schema/types.ts";
import type {
	EdgePoint,
	Loop,
	Mount,
	ResolvedPiece,
	ResolvedRow,
	RowEvent,
	Slip,
} from "./model.ts";

// The mutable state the simulation builds the resolved model in. Each type
// here is assignable to its read-only counterpart in model.ts, which is what
// resolve() hands out once the run is over.

const OPPOSITE: Readonly<Record<Side, Side>> = { rs: "ws", ws: "rs" };

type Mutable<Type> = { -readonly [Key in keyof Type]: Type[Key] };

interface Holder {
	loops: LoopState[];
	/** The side of the row the loops were held from. */
	side: Side;
}

interface RingMarker {
	readonly kind: "marker";
	readonly slug: string;
}

type RowEventState =
	| Extract<RowEvent, { kind: "catch" }>
	| {
			readonly kind: "operation";
			readonly operation: string;
			readonly yarn: string | undefined;
			readonly created: readonly LoopState[];
	  }
	| { readonly kind: "slip"; readonly loop: LoopState; readonly slip: Slip }
	| (Omit<Extract<RowEvent, { kind: "pick-up" }>, "points" | "loops"> & {
			readonly points: readonly EdgePointState[];
			loops: LoopState[];
	  });

/** The running strand lifted onto the needle, waiting to be worked. */
export interface Strand {
	readonly kind: "strand";
	readonly between: readonly [LoopState | undefined, LoopState | undefined];
	readonly mount: Mount;
}

export type ParentState =
	| {
			readonly kind: "loop";
			readonly loop: LoopState;
			readonly twisted: boolean;
			readonly passedOver: boolean;
	  }
	| Strand
	| { readonly kind: "thumb" }
	| { readonly kind: "edge"; readonly point: EdgePointState };

export type LoopState = Mutable<Omit<Loop, "parents" | "children">> & {
	parents: ParentState[];
	children: LoopState[];
	/** The leg in front right now; slipping knitwise turns it. */
	mount: Mount;
};

export type EdgePointState = Omit<EdgePoint, "loop"> & {
	readonly loop: LoopState | undefined;
};

/** What a needle holds, tip first. */
export type NeedleItem = LoopState | RingMarker | Strand;

export type RowState = Mutable<
	Omit<
		ResolvedRow,
		| "created"
		| "consumed"
		| "held"
		| "needle"
		| "rightSideOrder"
		| "markers"
		| "slips"
		| "events"
	>
> & {
	created: LoopState[];
	consumed: LoopState[];
	held: LoopState[];
	needle: LoopState[];
	rightSideOrder: LoopState[];
	markers: number[];
	slips: Map<LoopState, Slip>;
	events: RowEventState[];
	/** The last loop from an earlier row worked so far: the left end of the running strand. */
	lastConsumed: LoopState | undefined;
};

export type PieceState = Mutable<
	Omit<ResolvedPiece, "rows" | "segments" | "markers" | "edges">
> & {
	rows: RowState[];
	segments: { rows: number; stitches: number }[];
	markers: Map<string, LoopState>;
	edges: Record<EdgeName, EdgePointState[]>;
};

/** Everything one run of the needles reads and changes. */
export interface Simulation {
	readonly pattern: Pattern;
	readonly evaluator: Evaluator;
	readonly operations: ReadonlyMap<string, readonly Motion[]>;
	readonly loops: LoopState[];
	readonly rows: RowState[];
	readonly pieces: PieceState[];
	readonly holders: Map<string, Holder>;
	/** The needle the next stitch is worked from. */
	left: NeedleItem[];
	/** The needle new stitches go onto. */
	right: NeedleItem[];
	/** The edge point being picked up through, inside a pick_up entry. */
	pickPoint: EdgePointState | undefined;
}

/** The piece being worked and where its rows have got to. */
export interface PieceWork {
	readonly simulation: Simulation;
	readonly piece: PieceState;
	segment: Segment;
	segmentIndex: number;
	/** The side of the last row worked in the piece, if any. */
	previousSide: Side | undefined;
}

/** The row being worked, with the piece it belongs to. */
export interface Work {
	readonly simulation: Simulation;
	readonly piece: PieceState;
	readonly row: RowState;
}

export const isLoop = (item: NeedleItem | undefined): item is LoopState =>
	item !== undefined && item.kind !== "marker" && item.kind !== "strand";

/** Whether an item counts as a loop to work: a loop, or a lifted strand. */
export const isWorkable = (
	item: NeedleItem | undefined,
): item is LoopState | Strand => item !== undefined && item.kind !== "marker";

/** How many loops (and strands) a needle holds. */
export const countLoops = (items: readonly NeedleItem[]): number =>
	items.reduce((total, item) => total + Number(isWorkable(item)), 0);

export const opposite = (side: Side): Side => OPPOSITE[side];

/** The edge a row starts at: right-side rows are worked from right to left. */
export const START_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "right",
	ws: "left",
};

/** The edge a row ends at. */
export const END_EDGE: Readonly<Record<Side, "left" | "right">> = {
	rs: "left",
	ws: "right",
};
