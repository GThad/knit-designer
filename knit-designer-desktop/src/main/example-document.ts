import exampleText from "../../../pattern-core/test/unit/data/example-files/vest.json?raw";
import type { OpenDocument } from "../shared/ipc.ts";

/**
 * The pattern every window opens, until files can be opened. It is built
 * into the app, so it opens read-only.
 */
export const exampleDocument: OpenDocument = {
	fileName: "vest.json",
	text: exampleText,
	readOnly: true,
};
