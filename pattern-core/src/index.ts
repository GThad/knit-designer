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

export { read } from "./file/read.ts";
export { write } from "./file/write.ts";
export { FORMAT_VERSION } from "./model/schema/pattern.ts";
export type { Pattern } from "./model/schema/types.ts";
export type { ResolvedPattern } from "./resolve/model/resolved.ts";
export { resolve } from "./resolve/resolve.ts";
