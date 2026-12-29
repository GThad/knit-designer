import exampleText from "../../../pattern-core/test/unit/data/example-files/kerchief-garter-worsted.json?raw";
import type { OpenDocument } from "../shared/ipc.ts";

/**
 * The pattern every window opens, until files can be opened. It is built
 * into the app, so it opens read-only.
 */
export const EXAMPLE_DOCUMENT: OpenDocument = {
	fileName: "kerchief-garter-worsted.json",
	text: exampleText,
	readOnly: true,
};
