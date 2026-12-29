// An immutable stack: what a needle holds, tip first, and what expanding
// writes out, last first. Adding or taking an item at the top makes a new
// stack that shares the rest with the old one, so neither is copied.

/** The top of a non-empty stack: its top item, and the stack under it. */
export interface StackNode<Item> {
	/** The item at the top. */
	readonly top: Item;
	/** The items under it. */
	readonly rest: Stack<Item>;
}

/** A stack of items; `undefined` is the empty stack. */
export type Stack<Item> = StackNode<Item> | undefined;
