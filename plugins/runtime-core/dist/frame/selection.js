export const PROJECT_PARAM = "project";
export const FRAME_COOKIES = { nav: "runtime.nav", dev: "runtime.dev", theme: "runtime.theme", width: "runtime.rail" };
export const RAIL_WIDTH = { min: 224, max: 360 };
export function railWidthOf(value) {
    const px = value === undefined || !/^\d{1,4}$/.test(value) ? RAIL_WIDTH.min : Number(value);
    return Math.min(RAIL_WIDTH.max, Math.max(RAIL_WIDTH.min, px));
}
export const MAX_PROJECTS = 3;
const MAX_VALUE = 1_000;
const fits = (v) => encodeURIComponent(v).length <= MAX_VALUE;
export const pickCookie = (plugin, key) => `runtime.pick.${plugin}.${key}`;
export const projectCookie = (workspace) => `runtime.project.${encodeURIComponent(workspace).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
export function projectsFrom(value, own) {
    const named = [...new Set((value ?? "").split(",").map((p) => p.trim()).filter((p) => p !== ""))];
    return (own === undefined ? named : named.filter((p) => own.includes(p))).slice(0, MAX_PROJECTS);
}
const usable = (v) => v !== undefined && v !== "" && fits(v);
export function rememberedRedirect(url, cookie, selection) {
    const next = new URL(url);
    const project = url.searchParams.has(PROJECT_PARAM) ? undefined : cookie(projectCookie(selection.workspace().key));
    if (usable(project))
        next.searchParams.set(PROJECT_PARAM, projectsFrom(project).join(","));
    if (selection.plugin !== undefined) {
        for (const key of selection.pickerKeys) {
            const pick = cookie(pickCookie(selection.plugin, key));
            if (!url.searchParams.has(key) && usable(pick))
                next.searchParams.set(key, pick);
        }
    }
    return next.search === url.search ? undefined : next;
}
export function hrefWithSelection(path, query, key, value) {
    const params = new URLSearchParams(query);
    params.set(key, value ?? "");
    return `${path}?${params.toString()}`;
}
export function withoutProjects(path, query) {
    const params = new URLSearchParams(query);
    params.delete(PROJECT_PARAM);
    const search = params.toString();
    return search === "" ? path : `${path}?${search}`;
}
export function selectionCookies(url, selection) {
    const out = [];
    const value = url.searchParams.get(PROJECT_PARAM);
    if (value !== null) {
        const workspace = selection.workspace();
        const named = projectsFrom(value);
        const own = named.length === 0 ? [] : projectsFrom(value, workspace.projects());
        const kept = own.join(",");
        if ((named.length === 0 || own.length > 0) && fits(kept))
            out.push([projectCookie(workspace.key), kept]);
    }
    if (selection.plugin !== undefined) {
        for (const key of selection.pickerKeys) {
            const pick = url.searchParams.get(key);
            if (pick !== null && fits(pick))
                out.push([pickCookie(selection.plugin, key), pick]);
        }
    }
    return out;
}
//# sourceMappingURL=selection.js.map