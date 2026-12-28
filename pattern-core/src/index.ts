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
	EdgeName,
	EdgeStretch,
	Expression,
	Formula,
	Gauge,
	Length,
	Operation,
	OperationTimes,
	Pattern,
	Piece,
	Row,
	RowEntry,
	Seam,
	Segment,
	SegmentType,
	Side,
	Size,
	WorkStitch,
} from "./model/schema/types.ts";
export type { SeamMethod } from "./model/seams.ts";
export { SEAM_METHODS } from "./model/seams.ts";
export type { Stitch } from "./model/stitches.ts";
export { STITCHES } from "./model/stitches.ts";
export type {
	ResolveIssue,
	ResolveRule,
	Severity,
} from "./resolve/model/issue.ts";
export { RESOLVE_RULES } from "./resolve/model/issue.ts";
export type {
	EdgePoint,
	Edges,
	Loop,
	LoopKind,
	Mount,
	Parent,
	ResolvedPattern,
	ResolvedPiece,
	ResolvedRow,
	ResolvedSeam,
	RowEvent,
	SegmentSummary,
	Slip,
} from "./resolve/model/resolved.ts";
export { resolve } from "./resolve/resolve.ts";
