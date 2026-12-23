import { randomUUID } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { readJsonObject, updateJsonObject } from "../core/file-write.js";
import { machineRuntimeCoreDir, realPathOf } from "../core/paths.js";
import { refuse } from "../core/refusal.js";
export const DEFAULT_WORKSPACE = { key: "default", name: "Default" };
export function workspacesFile() {
    return join(machineRuntimeCoreDir(), "workspaces.json");
}
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v) => (typeof v === "string" && v !== "" ? v : undefined);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const isUuid = (v) => typeof v === "string" && UUID.test(v);
function accountWorkspace(key, w) {
    const name = text(isObject(w) ? w["name"] : undefined) ?? key;
    const guid = isObject(w) ? w["guid"] : undefined;
    return isUuid(guid) ? { key, name, guid } : { key, name };
}
function viewOf(file) {
    const account = isObject(file["account"]) ? file["account"] : {};
    const named = isObject(account["workspaces"]) ? account["workspaces"] : {};
    const listed = Object.entries(named).map(([key, w]) => accountWorkspace(key, w));
    const workspaces = listed.length > 0 ? listed : [DEFAULT_WORKSPACE];
    const current = workspaces.some((w) => w.key === account["current"]) ? String(account["current"]) : workspaces[0].key;
    const entries = isObject(file["workspaces"]) ? file["workspaces"] : {};
    const folders = Object.entries(entries).flatMap(([key, e]) => {
        const folder = isObject(e) ? text(e["folder"]) : undefined;
        if (!isObject(e) || folder === undefined)
            return [];
        const hidden = Array.isArray(e["hiddenFolders"]) ? e["hiddenFolders"].filter((h) => typeof h === "string") : [];
        return [{ key, folder, docs: text(e["docs"]) ?? null, workspace: text(e["workspace"]) ?? DEFAULT_WORKSPACE.key, hiddenProjects: hidden }];
    });
    return { folders, workspaces, current };
}
export function readWorkspaces() {
    return viewOf(readJsonObject(workspacesFile()));
}
const notSaved = (detail, remedy) => refuse("not_saved", detail, remedy);
function keyFrom(name, taken) {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "folder";
    let key = base;
    for (let n = 2; taken.has(key); n += 1)
        key = `${base}-${String(n)}`;
    return key;
}
function section(file, name) {
    return isObject(file[name]) ? { ...file[name] } : {};
}
function withAccount(file, change) {
    const account = section(file, "account");
    const named = isObject(account["workspaces"]) ? { ...account["workspaces"] } : {};
    if (Object.keys(named).length === 0)
        named[DEFAULT_WORKSPACE.key] = { name: DEFAULT_WORKSPACE.name };
    change(account, named);
    return { ...file, account: { ...account, workspaces: named } };
}
function needWorkspace(view, key) {
    if (!view.workspaces.some((w) => w.key === key))
        throw notSaved(`No workspace ${key} is on this laptop.`, "Pick one of the workspaces the manager lists, or create it first.");
}
function needFolder(view, key) {
    if (!view.folders.some((f) => f.key === key))
        throw notSaved(`No folder ${key} is in scope on this laptop.`, "Reload the workspace manager; the folder may already be removed.");
}
function needName(name) {
    const trimmed = name.trim();
    if (trimmed === "" || trimmed.length > 80)
        throw notSaved("A workspace name is 1 to 80 characters.", "Type a shorter name, or one that is not blank.");
    return trimmed;
}
function needFreeName(view, typed, own) {
    const name = needName(typed);
    const same = (w) => w.name.trim().toLowerCase() === name.toLowerCase();
    if (view.workspaces.some((w) => w.key === own && same(w)))
        return name;
    const taken = view.workspaces.find(same);
    if (taken !== undefined)
        throw notSaved(`Workspace ${taken.key} is already named ${taken.name}.`, "Pick a name no other workspace has.");
    return name;
}
function apply(file, op) {
    const view = viewOf(file);
    switch (op.op) {
        case "add": {
            const real = realPathOf(op.path);
            if (real === undefined || !statSync(real).isDirectory())
                throw notSaved(`${op.path} is not a folder on this laptop.`, "Pick a folder that exists.");
            if (view.folders.some((f) => f.folder === real))
                throw notSaved(`${real} is already in scope.`, "Nothing to do; it is in the list.");
            const workspace = op.workspace ?? view.current;
            needWorkspace(view, workspace);
            const docs = join(real, "docs");
            const entries = section(file, "workspaces");
            entries[keyFrom(basename(real), new Set(Object.keys(entries)))] = { folder: real, docs: existsSync(docs) && statSync(docs).isDirectory() ? docs : null, workspace, hiddenFolders: [] };
            return withAccount({ ...file, workspaces: entries }, () => undefined);
        }
        case "remove": {
            needFolder(view, op.key);
            const entries = section(file, "workspaces");
            delete entries[op.key];
            return { ...file, workspaces: entries };
        }
        case "create-workspace": {
            const name = needFreeName(view, op.name);
            return withAccount(file, (account, named) => {
                const key = keyFrom(name, new Set(Object.keys(named)));
                const removed = section(account, "removed");
                const guid = isObject(removed[key]) ? removed[key]["guid"] : undefined;
                named[key] = isUuid(guid) ? { name, guid } : { name };
                if (key in removed) {
                    delete removed[key];
                    account["removed"] = removed;
                }
            });
        }
        case "rename-workspace": {
            needWorkspace(view, op.key);
            const name = needFreeName(view, op.name, op.key);
            return withAccount(file, (_a, named) => { const current = named[op.key]; named[op.key] = { ...(isObject(current) ? current : {}), name }; });
        }
        case "remove-workspace": {
            needWorkspace(view, op.key);
            if (view.workspaces.length === 1)
                throw notSaved(`${op.key} is the only workspace on this laptop.`, "Create another workspace first.");
            const held = view.folders.filter((f) => f.workspace === op.key).map((f) => f.key);
            if (held.length > 0)
                throw notSaved(`Workspace ${op.key} still holds ${held.join(", ")}.`, "Move or remove its folders first.");
            return withAccount(file, (account, named) => {
                const entry = isObject(named[op.key]) ? named[op.key] : {};
                if (entry["guid"] !== undefined)
                    account["removed"] = { ...section(account, "removed"), [op.key]: entry };
                delete named[op.key];
                if (view.current === op.key)
                    account["current"] = Object.keys(named)[0];
            });
        }
        case "set-current":
            needWorkspace(view, op.key);
            return withAccount(file, (account) => { account["current"] = op.key; });
        case "move-folder": {
            needFolder(view, op.key);
            needWorkspace(view, op.workspace);
            const entries = section(file, "workspaces");
            entries[op.key] = { ...entries[op.key], workspace: op.workspace };
            return { ...file, workspaces: entries };
        }
        case "ensure-guid":
            needWorkspace(view, op.key);
            return withAccount(file, (_a, named) => {
                const entry = isObject(named[op.key]) ? named[op.key] : {};
                if (entry["guid"] === undefined) {
                    named[op.key] = { ...entry, guid: randomUUID() };
                    return;
                }
                if (!isUuid(entry["guid"])) {
                    throw refuse("bad_workspace_guid", `Workspace ${op.key} in ${workspacesFile()} has a guid that is not a uuid.`, "Fix that workspace's guid field to its lowercase uuid, or remove the field so a new one is made.", 500);
                }
            });
    }
}
export async function applyWorkspaceOp(op) {
    return viewOf(await updateJsonObject(workspacesFile(), (file) => apply(file, op)));
}
export async function setHiddenProjects(key, change) {
    return viewOf(await updateJsonObject(workspacesFile(), (file) => {
        needFolder(viewOf(file), key);
        const entries = section(file, "workspaces");
        const entry = entries[key];
        const hidden = Array.isArray(entry["hiddenFolders"]) ? entry["hiddenFolders"].filter((h) => typeof h === "string") : [];
        entries[key] = { ...entry, hiddenFolders: [...change(hidden)] };
        return { ...file, workspaces: entries };
    }));
}
//# sourceMappingURL=registry.js.map