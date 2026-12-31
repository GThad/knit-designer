import type { Operation, RowEntry } from "../file/model/schema/types.ts";

// Walking a piece's rows, for the checks that look at what is in them.

/**
 * Every operation in `operations`, in document order: those in an operation
 * repeat come before the repeat.
 */
export function operationsIn(operations: readonly Operation[]): Operation[] {
	return operations.flatMap((operation) => {
		if (operation.type === "repeat") {
			return [...operationsIn(operation.operations), operation];
		}
		return [operation];
	});
}

/**
 * Every row entry in `entries`, in document order: those in a row repeat
 * come before the repeat.
 */
export function rowEntriesIn(entries: readonly RowEntry[]): RowEntry[] {
	return entries.flatMap((entry) => {
		if (entry.type === "repeat") {
			return [...rowEntriesIn(entry.rows), entry];
		}
		return [entry];
	});
}
