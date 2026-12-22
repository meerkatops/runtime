import { type WorkspaceRegistry } from "./registry.js";
export interface Project {
    readonly folder: string;
    readonly name: string;
    readonly hidden: boolean;
}
export declare function projectsOf(folderKey: string): readonly Project[];
export declare function workspaceProjects(registry: WorkspaceRegistry): readonly string[];
export declare function setProjectHidden(folderKey: string, name: string, hidden: boolean): Promise<readonly Project[]>;
