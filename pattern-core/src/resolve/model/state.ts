import type {
	EdgeName,
	Pattern,
	Segment,
	Side,
	WorkStitch,
} from "../../model/schema/types.ts";
import type { Stitch } from "../../model/stitches.ts";
import type { Evaluator } from "./evaluate.ts";
import type { ResolveIssue } from "./issue.ts";
import type {
	EdgePoint,
	Loop,
	Mount,
	ResolvedPiece,
	ResolvedRow,
	RowEvent,
	Slip,
} from "./resolved.ts";

// The mutable state the simulation builds the resolved model in. Each type
// here is assignable to its read-only counterpart in resolved.ts, which is what
// resolve() hands out once the run is over.

/** Makes every property of a type writable, one level deep. */
type Mutable<Type> = { -readonly [Key in keyof Type]: Type[Key] };

/** A stitch holder, keeping loops off the needles until they are resumed. */
interface Holder {
	/** The held loops, in needle order. */
	loops: LoopState[];
	/** The side of the row the loops were held from. */
	side: Side;
}

/** A ring marker on the needle, between two loops. */
interface RingMarker {
	readonly kind: "marker";
	/** The marker's slug. */
	readonly slug: string;
}

/** A {@link RowEvent} as it is being recorded, holding mutable state. */
type RowEventState =
	| Extract<RowEvent, { kind: "catch" }>
	| {
			readonly kind: "stitch";
			readonly stitch: Stitch;
			readonly yarn: string;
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
	/** The loops at either end of the strand; `undefined` past the end of the row. */
	readonly between: readonly [LoopState | undefined, LoopState | undefined];
	/** How the strand sits on the needle, decided by the side it was lifted from. */
	readonly mount: Mount;
}

/** Something a loop is being made from: the state form of a loop's parents. */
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

/** A {@link Loop} as the simulation builds it, writable, and with the mount it has right now. */
export type LoopState = Mutable<Omit<Loop, "parents" | "children">> & {
	parents: ParentState[];
	children: LoopState[];
	/** The leg in front right now; slipping knitwise turns it. */
	mount: Mount;
};

/** An {@link EdgePoint} whose loop is still being built. */
export type EdgePointState = Omit<EdgePoint, "loop"> & {
	readonly loop: LoopState | undefined;
};

/** What a needle holds, tip first. */
export type NeedleItem = LoopState | RingMarker | Strand;

/** A {@link ResolvedRow} as the simulation builds it. */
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

/** A {@link ResolvedPiece} as the simulation builds it. */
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
	/** The pattern being resolved. */
	readonly pattern: Pattern;
	/** Evaluates the pattern's counts in the size being resolved. */
	readonly evaluator: Evaluator;
	/** Every loop made so far, in the order made. */
	readonly loops: LoopState[];
	/** Every row worked so far, in the order worked. */
	readonly rows: RowState[];
	/** Every piece worked so far, in order. */
	readonly pieces: PieceState[];
	/** Stitch holders in use, by slug. */
	readonly holders: Map<string, Holder>;
	/** The needle the next stitch is worked from. */
	left: NeedleItem[];
	/** The needle new stitches go onto. */
	right: NeedleItem[];
	/** The edge point being picked up through, inside a pick-up entry. */
	pickPoint: EdgePointState | undefined;
	/** Problems found so far. */
	readonly issues: ResolveIssue[];
}

/** The piece being worked and where its rows have got to. */
export interface PieceWork {
	/** The run the piece is part of. */
	readonly simulation: Simulation;
	/** The piece. */
	readonly piece: PieceState;
	/** The segment being worked. */
	segment: Segment;
	/** The index of that segment in the piece. */
	segmentIndex: number;
	/** The side of the last row worked in the piece, if any. */
	previousSide: Side | undefined;
}

/** The row being worked, with the piece it belongs to. */
export interface Work {
	/** The run the row is part of. */
	readonly simulation: Simulation;
	/** The row's piece. */
	readonly piece: PieceState;
	/** The row. */
	readonly row: RowState;
}

/** What one stitch has done so far, while its motions run. */
export interface Step {
	/** The row the stitch is worked in. */
	readonly work: Work;
	/** The operation that works the stitch, with its yarn. */
	readonly entry: WorkStitch;
	/** Loops this stitch made or moved. */
	readonly touched: Set<LoopState>;
	/** Loops formed off the needles, waiting for knitHeld. */
	readonly held: ParentState[];
	/** Loops this stitch made, in the order made. */
	readonly created: LoopState[];
}
