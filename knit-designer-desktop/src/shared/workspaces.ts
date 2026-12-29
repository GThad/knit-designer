/**
 * The workspaces a pattern window offers, in the order their tabs appear. A
 * workspace is a layout of panels for one part of the work; the renderer
 * defines each one's layout.
 */
export const WORKSPACES = [{ id: "example", label: "Example" }] as const;

export type WorkspaceId = (typeof WORKSPACES)[number]["id"];

export function isWorkspaceId(value: unknown): value is WorkspaceId {
	return WORKSPACES.some((workspace) => workspace.id === value);
}
