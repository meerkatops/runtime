export declare const PROJECT_PARAM = "project";
export declare const FRAME_COOKIES: {
    readonly nav: "runtime.nav";
    readonly dev: "runtime.dev";
    readonly theme: "runtime.theme";
    readonly width: "runtime.rail";
};
export declare const RAIL_WIDTH: {
    readonly min: 224;
    readonly max: 360;
};
export declare function railWidthOf(value: string | undefined): number;
export declare const MAX_PROJECTS = 3;
export declare const pickCookie: (plugin: string, key: string) => string;
export declare const projectCookie: (workspace: string) => string;
export declare function projectsFrom(value: string | null | undefined, own?: readonly string[]): readonly string[];
export interface SelectionWorkspace {
    readonly key: string;
    readonly projects: () => readonly string[];
}
export interface Selection {
    readonly workspace: () => SelectionWorkspace;
    readonly plugin?: string;
    readonly pickerKeys: readonly string[];
}
export declare function rememberedRedirect(url: URL, cookie: (name: string) => string | undefined, selection: Selection): URL | undefined;
export declare function hrefWithSelection(path: string, query: Readonly<Record<string, string>>, key: string, value: string | undefined): string;
export declare function withoutProjects(path: string, query: Readonly<Record<string, string>>): string;
export declare function selectionCookies(url: URL, selection: Selection): readonly (readonly [string, string])[];
