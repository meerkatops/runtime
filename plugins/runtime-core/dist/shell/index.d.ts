export { ensureShell, type EnsureResult } from "./ensure-shell.js";
export { registerPlugin, type RegisterOptions, type Registration } from "./register.js";
export { locateCore, type LocatedCore } from "./locate-core.js";
export { shellPort } from "./port.js";
export { SHELL_TOKEN_HEADER, shellTokenMatches } from "./token.js";
export { readShellToken } from "./token.js";
export type { ShellManifest } from "./contract.js";
export declare function startShell(opts?: {
    port?: number;
}): Promise<{
    close(): Promise<void>;
}>;
export declare function shellOrigins(port?: number): readonly string[];
