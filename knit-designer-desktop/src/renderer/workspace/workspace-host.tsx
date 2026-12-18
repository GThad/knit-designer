import {
	type DockviewApi,
	DockviewDefaultTab,
	DockviewReact,
	type DockviewReadyEvent,
	type IDockviewPanelHeaderProps,
	themeLight,
} from "dockview-react";
import { useCallback, useEffect, useState } from "react";
import type { WorkspaceId } from "../../shared/workspaces.ts";
import { ChartPanel } from "../chart/chart-panel.tsx";
import { useWindowStore } from "../store.ts";

/** Every kind of panel, by the name layouts use. */
const panels = { chart: ChartPanel };

/** Each workspace's panels and how they are arranged. */
const layouts: Readonly<Record<WorkspaceId, (api: DockviewApi) => void>> = {
	example: (api) => {
		api.addPanel({ id: "chart", component: "chart", title: "Chart" });
	},
};

/** Panels can't be closed yet: there would be no way to open them again. */
const Tab = (props: IDockviewPanelHeaderProps) => (
	<DockviewDefaultTab {...props} hideClose={true} />
);

/** The panels of the current workspace. */
export const WorkspaceHost = () => {
	const workspace = useWindowStore((state) => state.workspace);
	const [api, setApi] = useState<DockviewApi | undefined>(undefined);

	useEffect(() => {
		if (api === undefined) {
			return;
		}
		api.clear();
		layouts[workspace](api);
	}, [api, workspace]);

	const onReady = useCallback((event: DockviewReadyEvent) => {
		setApi(event.api);
	}, []);

	return (
		<DockviewReact
			className="dock"
			components={panels}
			defaultTabComponent={Tab}
			onReady={onReady}
			theme={themeLight}
		/>
	);
};
