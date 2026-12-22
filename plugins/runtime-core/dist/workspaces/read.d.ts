export { projectsOf, type Project } from "./projects.js";
export { readWorkspaces, type AccountWorkspace, type FolderEntry, type WorkspaceRegistry } from "./registry.js";
export declare function workspaceGuid(workspaceId: string): Promise<string | undefined>;
