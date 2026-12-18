import { type MouseEvent, useCallback } from "react";
import { isWorkspaceId, workspaces } from "../../shared/workspaces.ts";
import { useWindowStore } from "../store.ts";
import { MenuBar } from "./menu-bar.tsx";

/** The macOS traffic lights take the bar's left end; elsewhere the menu does. */
const barClass = { mac: "title-bar mac", other: "title-bar" };

/**
 * The window's title bar: the menu (on Windows and Linux), the workspace
 * tabs and the file's name. Its empty parts drag the window.
 */
export const TitleBar = () => {
	const fileName = useWindowStore((state) => state.document?.fileName ?? "");
	const workspace = useWindowStore((state) => state.workspace);
	const selectWorkspace = useWindowStore((state) => state.selectWorkspace);
	const select = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const { workspace: id } = event.currentTarget.dataset;
			if (isWorkspaceId(id)) {
				selectWorkspace(id);
			}
		},
		[selectWorkspace],
	);
	const mac = globalThis.knit.platform === "darwin";
	let className = barClass.other;
	if (mac) {
		className = barClass.mac;
	}
	return (
		<header className={className}>
			{!mac && <MenuBar />}
			<div aria-label="Workspaces" className="workspace-tabs" role="tablist">
				{workspaces.map((entry) => (
					<button
						aria-selected={entry.id === workspace}
						className="workspace-tab"
						data-workspace={entry.id}
						key={entry.id}
						onClick={select}
						role="tab"
						type="button"
					>
						{entry.label}
					</button>
				))}
			</div>
			<span className="file-name">{fileName}</span>
		</header>
	);
};
