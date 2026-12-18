import { type Node, type ParseError, parseTree, visit } from "jsonc-parser";
import type { RuleException } from "./exception.ts";

const commentSyntax = /^\s*(?:\/\/+|\/\*+|\*\/|\*)?/gmu;
const blockCommentEnd = /\*\/$/u;
const whitespace = /\s+/gu;

/** A parsed JSON-with-comments config file, with what is needed to report from it. */
export class JsoncFile {
	readonly file: string;
	readonly root: Node;
	readonly #lineStarts: number[] = [0];
	/** Each comment's first line and text, keyed by the 0-based line it ends on. */
	readonly #comments = new Map<number, { start: number; text: string }>();

	constructor(file: string, text: string) {
		this.file = file;
		const errors: ParseError[] = [];
		const root = parseTree(text, errors, { allowTrailingComma: true });
		if (root === undefined || errors.length > 0) {
			throw new Error(`${file}: not valid JSON with comments`);
		}
		this.root = root;
		for (const [index, char] of [...text].entries()) {
			if (char === "\n") {
				this.#lineStarts.push(index + 1);
			}
		}
		visit(text, {
			onComment: (offset, length, startLine) => {
				const body = text.slice(offset, offset + length);
				this.#comments.set(this.lineOf(offset + length), {
					start: startLine,
					text: body.replace(commentSyntax, "").replace(blockCommentEnd, ""),
				});
			},
		});
	}

	/** The 0-based line of a character offset. */
	lineOf(offset: number): number {
		return this.#lineStarts.findLastIndex((start) => start <= offset);
	}

	/**
	 * The comment directly above a node, joining a run of line comments, or
	 * `""` when there is none.
	 */
	commentAbove(node: Node | undefined): string {
		if (node === undefined) {
			return "";
		}
		const parts: string[] = [];
		let line = this.lineOf(node.offset) - 1;
		let comment = this.#comments.get(line);
		while (comment !== undefined) {
			parts.unshift(comment.text.trim());
			line = comment.start - 1;
			comment = this.#comments.get(line);
		}
		return parts.join(" ").replace(whitespace, " ").trim();
	}

	/** An exception located at `node`. */
	exception(
		node: Node,
		tool: string,
		what: string,
		reason: string,
	): RuleException {
		return {
			file: this.file,
			line: this.lineOf(node.offset) + 1,
			tool,
			what,
			reason,
		};
	}
}

/** The property node (key and value) holding `value`, or `value` itself. */
export const propertyOf = (value: Node | undefined): Node | undefined => {
	if (value?.parent?.type === "property") {
		return value.parent;
	}
	return value;
};

/** The key and value nodes of each property of an object node. */
export const entries = (object: Node | undefined): [string, Node][] => {
	if (object?.type !== "object") {
		return [];
	}
	return (object.children ?? []).flatMap((property) => {
		const [key, value] = property.children ?? [];
		if (typeof key?.value !== "string" || value === undefined) {
			return [];
		}
		return [[key.value, value] as [string, Node]];
	});
};

/** The first reason that isn't empty, or `""`. */
export const firstReason = (...reasons: string[]): string =>
	reasons.find((reason) => reason !== "") ?? "";
