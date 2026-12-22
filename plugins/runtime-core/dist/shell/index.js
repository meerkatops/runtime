import { LOOPBACK_NAMES } from "../core/origin.js";
import { shellPort } from "./port.js";
import { coreNextDir, startShellServer } from "./server.js";
export { ensureShell } from "./ensure-shell.js";
export { registerPlugin } from "./register.js";
export { locateCore } from "./locate-core.js";
export { shellPort } from "./port.js";
export { SHELL_TOKEN_HEADER, shellTokenMatches } from "./token.js";
export { readShellToken } from "./token.js";
export async function startShell(opts = {}) {
    const shell = await startShellServer({ port: opts.port ?? shellPort(), nextDir: coreNextDir(), log: () => { } });
    return { close: () => shell.close() };
}
export function shellOrigins(port = shellPort()) {
    return Object.freeze(LOOPBACK_NAMES.map((n) => `http://${n}:${String(port)}`.toLowerCase()));
}
//# sourceMappingURL=index.js.map