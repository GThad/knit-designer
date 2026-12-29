import { useEffect } from "react";
import type { WindowCommand } from "../shared/ipc.ts";
import { StatusBar } from "./status-bar.tsx";
import { useWindowStore } from "./store.ts";
import { TitleBar } from "./title-bar/title-bar.tsx";
import { WorkspaceHost } from "./workspace/workspace-host.tsx";

const TEXT = {
	unreadable: "This pattern can't be read.",
};

function carryOut(command: WindowCommand): void {
	const store = useWindowStore.getState();
	if (command.kind === "select-workspace") {
		store.selectWorkspace(command.workspace);
	} else {
		store.sendViewCommand(command.kind);
	}
}

/** The window for one open pattern: title bar, workspace and status bar. */
export function App() {
	const document = useWindowStore((state) => state.document);
	const pattern = useWindowStore((state) => state.pattern);
	const workspace = useWindowStore((state) => state.workspace);

	useEffect(() => {
		// A failure is a bug, so it's left unhandled and reported, not hidden.
		globalThis.knit.getDocument().then(useWindowStore.getState().open);
		return globalThis.knit.onCommand(carryOut);
	}, []);

	useEffect(() => {
		globalThis.knit.setWindowState({ workspace });
	}, [workspace]);

	let content: React.ReactNode = <p className="message">{TEXT.unreadable}</p>;
	if (document === undefined) {
		content = null;
	} else if (pattern !== undefined) {
		content = <WorkspaceHost />;
	}

	return (
		<div className="window">
			<TitleBar />
			<main className="workspace">{content}</main>
			<StatusBar />
		</div>
	);
}
