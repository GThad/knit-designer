import type { Stack, StackNode } from "./model/stack.ts";

// Making and reading immutable stacks.

/**
 * Puts an item on top of a stack.
 *
 * @param stack - The stack.
 * @param item - The item.
 * @returns The stack with the item on top.
 */
export function push<Item>(stack: Stack<Item>, item: Item): StackNode<Item> {
	return { top: item, rest: stack };
}

/**
 * Puts items on top of a stack, the first of them at the top.
 *
 * @param stack - The stack.
 * @param items - The items, in the order they're to be taken off.
 * @returns The stack with the items on top.
 */
export function pushAll<Item>(
	stack: Stack<Item>,
	items: readonly Item[],
): Stack<Item> {
	return items.reduceRight<Stack<Item>>(push, stack);
}

/**
 * Goes through a stack's items from the top.
 *
 * @param stack - The stack.
 * @returns The items, top first.
 */
export function* itemsOf<Item>(stack: Stack<Item>): Generator<Item> {
	for (let node = stack; node !== undefined; node = node.rest) {
		yield node.top;
	}
}

/**
 * Lists a stack's items in the order they were put on: the bottom first.
 *
 * @param stack - The stack.
 * @returns The items, bottom first.
 */
export function inOrder<Item>(stack: Stack<Item>): Item[] {
	return Array.from(itemsOf(stack)).toReversed();
}
