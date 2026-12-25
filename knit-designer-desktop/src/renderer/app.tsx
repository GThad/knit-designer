import { useEffect } from "react";
import type { WindowCommand } from "../shared/ipc.ts";
import { StatusBar } from "./status-bar.tsx";
import { useWindowStore } from "./store.ts";
import { TitleBar } from "./title-bar/title-bar.tsx";
import { WorkspaceHost } from "./workspace/workspace-host.tsx";

const text = {
	unreadable: "This pattern can't be read.",
};

const carryOut = (command: WindowCommand): void => {
	const store = useWindowStore.getState();
	if (command.kind === "select-workspace") {
		store.selectWorkspace(command.workspace);
	} else {
		store.sendViewCommand(command.kind);
	}
};

/** The window for one open pattern: title bar, workspace and status bar. */
export const App = () => {
	const document = useWindowStore((state) => state.document);
	const pattern = useWindowStore((state) => state.pattern);
	const workspace = useWindowStore((state) => state.workspace);

	useEffect(() => {
		globalThis.knit.getDocument().then(useWindowStore.getState().open, () => {
			// The document is built in, so this can't fail yet.
		});
		return globalThis.knit.onCommand(carryOut);
	}, []);

	useEffect(() => {
		globalThis.knit.setWindowState({ workspace });
	}, [workspace]);

	let content: React.ReactNode = <p className="message">{text.unreadable}</p>;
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
};
