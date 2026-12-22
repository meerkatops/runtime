import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFileNoFollow, removeFile, writeWhole } from "../core/file-write.js";
import { perPortFile } from "../core/paths.js";
import { shellPort } from "./port.js";
export const SHELL_TOKEN_HEADER = "x-runtime-shell-token";
export function shellTokenPath(port = shellPort()) {
    return perPortFile("shell-token", port);
}
export function readShellToken(port = shellPort()) {
    const token = readFileNoFollow(shellTokenPath(port))?.trim();
    return token === undefined || token === "" ? undefined : token;
}
export function tokensEqual(given, token) {
    if (token === undefined || token === "" || typeof given !== "string")
        return false;
    const [a, b] = [Buffer.from(given), Buffer.from(token)];
    return a.length === b.length && timingSafeEqual(a, b);
}
export async function shellTokenMatches(given) {
    return tokensEqual(given, readShellToken());
}
export function writeShellToken(port) {
    const token = randomBytes(32).toString("hex");
    writeWhole(shellTokenPath(port), token);
    return token;
}
export function forgetShellToken(port, token) {
    if (token !== "" && tokensEqual(token, readShellToken(port)))
        removeFile(shellTokenPath(port));
}
//# sourceMappingURL=token.js.map