/**
 * Reads and writes Knit Designer's pattern files, and works out what a
 * pattern makes.
 *
 * @remarks
 * Pure TypeScript with no Node or DOM APIs, so it runs anywhere. Every
 * function is deterministic and synchronous. A {@link Pattern} is read-only:
 * changing a pattern makes a new one.
 *
 * @packageDocumentation
 */

export { check } from "./check/check.ts";
export type {
	CheckedPattern,
	CheckIssue,
	CheckResult,
	CheckRule,
} from "./check/model/check.ts";
export { CHECK_RULES } from "./check/model/check.ts";
export type {
	Indent,
	ReadIssue,
	ReadResult,
	ReadRule,
	WriteOptions,
} from "./file/model/file.ts";
export { INDENTS, READ_RULES } from "./file/model/file.ts";
export { read } from "./file/read.ts";
export { write } from "./file/write.ts";
export type { DeepReadonly, Infer } from "./model/schema/pattern.ts";
export { FORMAT_VERSION } from "./model/schema/pattern.ts";
export type {
	Add,
	Count,
	Divide,
	EdgeName,
	EdgeStretch,
	Expression,
	Formula,
	Gauge,
	Length,
	Multiply,
	Operation,
	OperationTimes,
	Pattern,
	Piece,
	Round,
	Row,
	RowEntry,
	Seam,
	Segment,
	SegmentType,
	Side,
	Size,
	Subtract,
	WorkStitch,
} from "./model/schema/types.ts";
export type { SeamMethod } from "./model/seams.ts";
export { SEAM_METHODS } from "./model/seams.ts";
export type { Stitch } from "./model/stitches.ts";
export { STITCHES } from "./model/stitches.ts";
export { join } from "./resolve/edges/join.ts";
export type {
	EdgePoint,
	Edges,
	Joins,
	MatchedSeam,
	PickedUpLoop,
} from "./resolve/edges/model/joins.ts";
export { evaluate } from "./resolve/evaluate/evaluate.ts";
export type {
	Evaluated,
	EvaluateIssue,
	EvaluateResult,
	EvaluateRule,
	SizedPattern,
	SizedPiece,
} from "./resolve/evaluate/model/sized.ts";
export { EVALUATE_RULES } from "./resolve/evaluate/model/sized.ts";
export { expand } from "./resolve/expand/expand.ts";
export type {
	ExpandedHold,
	ExpandedOperation,
	ExpandedPattern,
	ExpandedPiece,
	ExpandedRow,
	ExpandedSegment,
} from "./resolve/expand/model/expanded.ts";
export { knit } from "./resolve/knit/knit.ts";
export type {
	Clip,
	Connection,
	Fabric,
	FabricPiece,
	FabricRow,
	Face,
	Loop,
	LoopKind,
	Through,
} from "./resolve/knit/model/fabric.ts";
export type {
	Knitted,
	Trace,
	TracedRow,
	TraceEvent,
} from "./resolve/knit/model/trace.ts";
export { layOut } from "./resolve/layout/layout.ts";
export type { Layout, LoopPosition } from "./resolve/layout/model/layout.ts";
export type {
	ResolveIssue,
	ResolveRule,
	Severity,
} from "./resolve/model/issue.ts";
export { RESOLVE_RULES } from "./resolve/model/issue.ts";
export type { Mount } from "./resolve/model/motions.ts";
export type { ResolvedPattern } from "./resolve/model/resolved.ts";
export { resolve } from "./resolve/resolve.ts";
