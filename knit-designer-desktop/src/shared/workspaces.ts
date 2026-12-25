/**
 * The workspaces a pattern window offers, in the order their tabs appear. A
 * workspace is a layout of panels for one part of the work; the renderer
 * defines each one's layout.
 */
export const workspaces = [{ id: "example", label: "Example" }] as const;

export type WorkspaceId = (typeof workspaces)[number]["id"];

export const isWorkspaceId = (value: unknown): value is WorkspaceId =>
	workspaces.some((workspace) => workspace.id === value);
