import { refuse } from "../core/refusal.js";
import { setProjectHidden } from "./projects.js";
import { applyWorkspaceOp, readWorkspaces } from "./registry.js";
function fields(body, required, optional = []) {
    const out = {};
    for (const name of [...required, ...optional]) {
        const value = body[name];
        if (value === undefined && optional.includes(name))
            continue;
        if (typeof value !== "string" || value === "")
            throw refuse("not_saved", `The ${String(body["op"])} op needs ${name} as text.`, `Send ${required.join(", ")}.`);
        out[name] = value;
    }
    return out;
}
function workspaceOp(body) {
    switch (body["op"]) {
        case "add": {
            const f = fields(body, ["path"], ["workspace"]);
            return f["workspace"] === undefined ? { op: "add", path: f["path"] } : { op: "add", path: f["path"], workspace: f["workspace"] };
        }
        case "remove": return { op: "remove", key: fields(body, ["key"])["key"] };
        case "create-workspace": return { op: "create-workspace", name: fields(body, ["name"])["name"] };
        case "rename-workspace": {
            const f = fields(body, ["key", "name"]);
            return { op: "rename-workspace", key: f["key"], name: f["name"] };
        }
        case "remove-workspace": return { op: "remove-workspace", key: fields(body, ["key"])["key"] };
        case "set-current": return { op: "set-current", key: fields(body, ["key"])["key"] };
        case "move-folder": {
            const f = fields(body, ["key", "workspace"]);
            return { op: "move-folder", key: f["key"], workspace: f["workspace"] };
        }
        default: throw refuse("not_saved", `${JSON.stringify(body["op"] ?? null)} is not a workspace op.`, "Send op as add, remove, create-workspace, rename-workspace, remove-workspace, set-current or move-folder.");
    }
}
export function workspacesView() {
    return { ...readWorkspaces() };
}
export async function workspacesPost(body) {
    const op = workspaceOp(body);
    return { ...(await applyWorkspaceOp(op)), did: op.op };
}
export async function projectsPost(body) {
    const b = body;
    if (b["op"] !== "hide" && b["op"] !== "show")
        throw refuse("not_saved", `${JSON.stringify(b["op"] ?? null)} is not a projects op.`, "Send op as hide or show, with folder and name.");
    const f = fields(b, ["folder", "name"]);
    return { hidden: b["op"] === "hide", projects: await setProjectHidden(f["folder"], f["name"], b["op"] === "hide") };
}
//# sourceMappingURL=doors.js.map