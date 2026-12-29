import { type Pattern, read } from "@knit-designer/pattern-core";
import { create } from "zustand";
import type { OpenDocument } from "../shared/ipc.ts";
import type { WorkspaceId } from "../shared/workspaces.ts";

type ViewCommand = "zoom-to-fit" | "actual-size";

/** What the window shows: one document, in one workspace. */
interface WindowStore {
	readonly document: OpenDocument | undefined;
	/** The document's pattern; undefined until it is open, or if it can't be read. */
	readonly pattern: Pattern | undefined;
	readonly workspace: WorkspaceId;
	/** The focused panel's zoom, as a scale; undefined if it has none. */
	readonly zoom: number | undefined;
	/** The last view command from the menu, numbered so a repeat is new. */
	readonly viewCommand:
		| { readonly kind: ViewCommand; readonly serial: number }
		| undefined;
	readonly open: (document: OpenDocument) => void;
	readonly selectWorkspace: (workspace: WorkspaceId) => void;
	readonly sendViewCommand: (kind: ViewCommand) => void;
	readonly setZoom: (zoom: number | undefined) => void;
}

function patternOf(document: OpenDocument): Pattern | undefined {
	const result = read(new TextEncoder().encode(document.text));
	if (result.ok) {
		return result.pattern;
	}
	// Reading patterns that can't be read is for a later change: the window
	// only opens the built-in example for now.
	return undefined;
}

// biome-ignore lint/style/useNamingConvention: a React hook, whose name must start with use.
const useWindowStore = create<WindowStore>()((set) => ({
	document: undefined,
	pattern: undefined,
	workspace: "example",
	zoom: undefined,
	viewCommand: undefined,
	open: (document) => {
		set({ document, pattern: patternOf(document) });
	},
	selectWorkspace: (workspace) => {
		set({ workspace });
	},
	sendViewCommand: (kind) => {
		set((state) => ({
			viewCommand: { kind, serial: (state.viewCommand?.serial ?? 0) + 1 },
		}));
	},
	setZoom: (zoom) => {
		set({ zoom });
	},
}));

export { useWindowStore };
