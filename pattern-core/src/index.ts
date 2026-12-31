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
export { evaluate } from "./evaluate/evaluate.ts";
export type {
	Evaluated,
	EvaluateIssue,
	EvaluateResult,
	EvaluateRule,
	SizedPattern,
	SizedPiece,
	SizedRow,
	SizedSegment,
} from "./evaluate/model/sized.ts";
export { EVALUATE_RULES } from "./evaluate/model/sized.ts";
export { expand } from "./expand/expand.ts";
export type {
	ExpandedHold,
	ExpandedOperation,
	ExpandedPattern,
	ExpandedPiece,
	ExpandedRow,
	ExpandedSegment,
	ExpandIssue,
	ExpandResult,
	ExpandRule,
} from "./expand/model/expanded.ts";
export { EXPAND_RULES } from "./expand/model/expanded.ts";
export type {
	Indent,
	ReadIssue,
	ReadResult,
	ReadRule,
	WriteOptions,
} from "./file/model/file.ts";
export { INDENTS, READ_RULES } from "./file/model/file.ts";
export type { DeepReadonly, Infer } from "./file/model/schema/pattern.ts";
export { FORMAT_VERSION } from "./file/model/schema/pattern.ts";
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
	RowTimes,
	Seam,
	Segment,
	SegmentType,
	Side,
	Size,
	StitchInYarn,
	Subtract,
	WorkStitch,
} from "./file/model/schema/types.ts";
export type { SeamMethod } from "./file/model/seams.ts";
export { SEAM_METHODS } from "./file/model/seams.ts";
export type { Stitch } from "./file/model/stitches.ts";
export { STITCHES } from "./file/model/stitches.ts";
export { read } from "./file/read.ts";
export { write } from "./file/write.ts";
export { knit } from "./knit/knit.ts";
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
} from "./knit/model/fabric.ts";
export type {
	Knitted,
	Trace,
	TracedRow,
	TraceEvent,
} from "./knit/model/trace.ts";
export type { Mount } from "./needles/model/motions.ts";
