import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { readFileNoFollow, writeWhole } from "./file-write.js";
import { machineRuntimeCoreDir } from "./paths.js";
import { refuse } from "./refusal.js";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function principalPath() {
    return join(machineRuntimeCoreDir(), "principal");
}
function readPrincipal(path) {
    const text = readFileNoFollow(path)?.trim();
    if (text === undefined || text === "")
        return undefined;
    if (!UUID.test(text)) {
        throw refuse("bad_principal", `${path} holds something other than a principal uuid.`, `Restore the uuid that was in ${path}, or remove the file so Runtime mints a new one.`, 500);
    }
    return text.toLowerCase();
}
export function machinePrincipalId() {
    const path = principalPath();
    const found = readPrincipal(path);
    if (found !== undefined)
        return found;
    writeWhole(path, randomUUID());
    const landed = readPrincipal(path);
    if (landed === undefined)
        throw refuse("bad_principal", `${path} was written but reads back empty.`, `Check that ${path} is writable.`, 500);
    return landed;
}
//# sourceMappingURL=principal.js.map