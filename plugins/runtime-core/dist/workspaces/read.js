import { isRefusal } from "../core/refusal.js";
import { applyWorkspaceOp, readWorkspaces } from "./registry.js";
export { projectsOf } from "./projects.js";
export { readWorkspaces } from "./registry.js";
export async function workspaceGuid(workspaceId) {
    const found = readWorkspaces().workspaces.find((w) => w.key === workspaceId);
    if (found === undefined)
        return undefined;
    if (found.guid !== undefined)
        return found.guid;
    try {
        const view = await applyWorkspaceOp({ op: "ensure-guid", key: workspaceId });
        return view.workspaces.find((w) => w.key === workspaceId)?.guid;
    }
    catch (err) {
        if (isRefusal(err) && err.code === "not_saved")
            return undefined;
        throw err;
    }
}
//# sourceMappingURL=read.js.map