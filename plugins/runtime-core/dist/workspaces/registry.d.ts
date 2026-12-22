export interface FolderEntry {
    readonly key: string;
    readonly folder: string;
    readonly docs: string | null;
    readonly workspace: string;
    readonly hiddenProjects: readonly string[];
}
export interface AccountWorkspace {
    readonly key: string;
    readonly name: string;
    readonly guid?: string;
}
export interface WorkspaceRegistry {
    readonly folders: readonly FolderEntry[];
    readonly workspaces: readonly AccountWorkspace[];
    readonly current: string;
}
export declare const DEFAULT_WORKSPACE: AccountWorkspace;
export declare function workspacesFile(): string;
export declare function readWorkspaces(): WorkspaceRegistry;
export type WorkspaceOp = {
    readonly op: "add";
    readonly path: string;
    readonly workspace?: string;
} | {
    readonly op: "remove";
    readonly key: string;
} | {
    readonly op: "create-workspace";
    readonly name: string;
} | {
    readonly op: "rename-workspace";
    readonly key: string;
    readonly name: string;
} | {
    readonly op: "remove-workspace";
    readonly key: string;
} | {
    readonly op: "set-current";
    readonly key: string;
} | {
    readonly op: "move-folder";
    readonly key: string;
    readonly workspace: string;
} | {
    readonly op: "ensure-guid";
    readonly key: string;
};
export declare function applyWorkspaceOp(op: WorkspaceOp): Promise<WorkspaceRegistry>;
export declare function setHiddenProjects(key: string, change: (hidden: readonly string[]) => readonly string[]): Promise<WorkspaceRegistry>;
