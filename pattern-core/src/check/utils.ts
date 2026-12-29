import type { Operation, RowEntry } from "../model/schema/types.ts";
import type { Located } from "./model/located.ts";

// Walking a piece's rows, for the checks that look at what is in them.

/**
 * Every operation in `operations`, at `path`, in document order: those in an
 * operation repeat come before the repeat, whose `times` follow them.
 */
export function operationsIn(
	operations: readonly Operation[],
	path: string,
): Located<Operation>[] {
	return operations.flatMap((operation, index) => {
		const at = `${path}/${index}`;
		const here = { value: operation, path: at };
		if ("repeat" in operation) {
			return [...operationsIn(operation.repeat, `${at}/repeat`), here];
		}
		return [here];
	});
}

/**
 * Every row entry in `entries`, at `path`, in document order: those in a row
 * repeat come before the repeat, whose `times` follow them.
 */
export function rowEntriesIn(
	entries: readonly RowEntry[],
	path: string,
): Located<RowEntry>[] {
	return entries.flatMap((entry, index) => {
		const at = `${path}/${index}`;
		const here = { value: entry, path: at };
		if ("repeat" in entry) {
			return [...rowEntriesIn(entry.repeat, `${at}/repeat`), here];
		}
		return [here];
	});
}
