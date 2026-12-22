import { readdirSync } from "node:fs";
import { join } from "node:path";
import { confinedRealPath } from "../core/paths.js";
import { readWorkspaces, setHiddenProjects } from "./registry.js";
function listed(folderKey, hidden, docs) {
    if (docs === null)
        return [];
    let names;
    try {
        names = readdirSync(docs, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith(".")).map((d) => d.name);
    }
    catch {
        return [];
    }
    return names.filter((n) => confinedRealPath(join(docs, n), docs) !== undefined).sort().map((name) => ({ folder: folderKey, name, hidden: hidden.includes(name) }));
}
export function projectsOf(folderKey) {
    const entry = readWorkspaces().folders.find((f) => f.key === folderKey);
    return entry === undefined ? [] : listed(folderKey, entry.hiddenProjects, entry.docs);
}
export function workspaceProjects(registry) {
    return [...new Set(registry.folders.filter((f) => f.workspace === registry.current)
            .flatMap((f) => listed(f.key, f.hiddenProjects, f.docs).filter((p) => !p.hidden).map((p) => p.name)))].sort();
}
export async function setProjectHidden(folderKey, name, hidden) {
    const view = await setHiddenProjects(folderKey, (now) => (hidden ? [...new Set([...now, name])] : now.filter((n) => n !== name)));
    const entry = view.folders.find((f) => f.key === folderKey);
    return listed(folderKey, entry.hiddenProjects, entry.docs);
}
//# sourceMappingURL=projects.js.map