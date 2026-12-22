import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { procPortHolderPid } from "./proc-holder.js";
const tool = (name, dirs) => dirs.map((d) => `${d}/${name}`).find((p) => existsSync(p)) ?? name;
const LSOF = tool("lsof", ["/usr/sbin", "/usr/bin", "/bin"]);
const PS = tool("ps", ["/bin", "/usr/bin"]);
export function commandOf(pid) {
    try {
        const out = execFileSync(PS, ["-o", "command=", "-p", String(pid)], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5_000 }).trim();
        return out === "" ? undefined : out;
    }
    catch {
        return undefined;
    }
}
export function portHolder(port) {
    if (process.platform === "linux") {
        const pid = procPortHolderPid(port);
        return pid === undefined ? undefined : { pid, command: commandOf(pid) ?? "an unknown command" };
    }
    let out;
    try {
        out = execFileSync(LSOF, ["-nP", `-iTCP:${String(port)}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5_000 });
    }
    catch {
        return undefined;
    }
    const pid = Number(out.split("\n")[0]);
    if (!Number.isInteger(pid) || pid <= 0)
        return undefined;
    return { pid, command: commandOf(pid) ?? "an unknown command" };
}
//# sourceMappingURL=holder.js.map