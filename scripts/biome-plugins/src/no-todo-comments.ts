// A Biome rule that reports comments marking work left to do, which Biome has
// no built-in rule for. This file's own comments refer to the markers instead
// of writing them, so the rule doesn't report itself.

import type { JsAstElement } from "@biomejs/runtime/plugin";
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

// The markers, each as a word of its own, in any case. A marker followed by a
// colon matches; "mastodon" and "to-do" don't.
const MARKER = /\b(?:TODO|FIXME|XXX)\b/iu;

const MESSAGE =
	"Track this work in a GitHub issue instead of a TODO, FIXME or XXX comment.";

// Comments are trivia on tokens, so the walk visits every token in the tree.
function reportMarkedComments(element: JsAstElement): void {
	if ("childrenWithTokens" in element) {
		for (const child of element.childrenWithTokens()) {
			reportMarkedComments(child);
		}
		return;
	}
	for (const comment of [
		...element.leadingComments(),
		...element.trailingComments(),
	]) {
		if (MARKER.test(comment.text)) {
			registerDiagnostic(comment, "error", MESSAGE);
		}
	}
}

/**
 * Reports every comment that contains one of the markers in `MARKER`, in
 * JavaScript, TypeScript, JSX and TSX, including scripts embedded in other
 * files.
 *
 * @remarks
 * Strings, template literals and JSX text aren't comments, so a marker in
 * them isn't reported. Silence one comment with
 * `// biome-ignore lint/plugin/noTodoComments: <reason>`.
 */
// biome-ignore lint/style/useNamingConvention: Biome uses the export's name as the rule's name.
export const noTodoComments = defineRule({
	// Every kind of JavaScript root, so the rule sees every file and snippet.
	query: ast(
		"JS_MODULE",
		"JS_SCRIPT",
		"TS_DECLARATION_MODULE",
		"JS_EXPRESSION_SNIPPET",
		"JS_EXPRESSION_TEMPLATE_ROOT",
		"JSX_SINGLE_TAG_ROOT",
		"JS_SVELTE_DECLARATION_ROOT",
		"JS_SVELTE_EACH_BINDING_ROOT",
		"JS_SVELTE_LEGACY_CONST_ROOT",
		"JS_SVELTE_SNIPPET_ROOT",
		"JS_VUE_GENERIC_ROOT",
		"JS_VUE_SLOT_PROPS_ROOT",
	),
	run: reportMarkedComments,
});
