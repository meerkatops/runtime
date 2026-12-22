import { readdirSync, readFileSync, readlinkSync } from "node:fs";
function listeningInodes(port) {
    const inodes = new Set();
    const hexPort = port.toString(16).toUpperCase().padStart(4, "0");
    for (const table of ["/proc/net/tcp", "/proc/net/tcp6"]) {
        let text;
        try {
            text = readFileSync(table, "utf8");
        }
        catch {
            continue;
        }
        for (const line of text.split("\n").slice(1)) {
            const f = line.trim().split(/\s+/);
            if (f[3] === "0A" && f[1]?.endsWith(`:${hexPort}`) === true && f[9] !== undefined)
                inodes.add(f[9]);
        }
    }
    return inodes;
}
export function procPortHolderPid(port) {
    const inodes = listeningInodes(port);
    if (inodes.size === 0)
        return undefined;
    for (const entry of readdirSync("/proc")) {
        if (!/^\d+$/.test(entry))
            continue;
        try {
            for (const fd of readdirSync(`/proc/${entry}/fd`)) {
                const m = /^socket:\[(\d+)\]$/.exec(readlinkSync(`/proc/${entry}/fd/${fd}`));
                if (m?.[1] !== undefined && inodes.has(m[1]))
                    return Number(entry);
            }
        }
        catch {
        }
    }
    return undefined;
}
//# sourceMappingURL=proc-holder.js.map