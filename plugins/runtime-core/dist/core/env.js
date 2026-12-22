import { refuse } from "./refusal.js";
export const DEFAULT_SHELL_PORT = 7747;
export const CHILD_ENV_ALLOW = [
    "PATH", "HOME", "USER", "LOGNAME", "SHELL", "TMPDIR", "LANG", "LC_ALL", "LC_CTYPE", "TZ",
    "RUNTIME_SHELL_PORT", "RUNTIME_CORE_ROOT", "CLAUDE_PLUGIN_ROOT", "CLAUDE_CONFIG_DIR", "CLAUDE_CODE_PLUGIN_CACHE_DIR",
];
export function envValue(name) {
    const value = process.env[name]?.trim();
    return value === undefined || value === "" ? undefined : value;
}
export function shellPortSetting() {
    const value = envValue("RUNTIME_SHELL_PORT");
    if (value === undefined)
        return DEFAULT_SHELL_PORT;
    const port = /^\d{1,5}$/.test(value) ? Number(value) : NaN;
    if (!(port >= 1 && port <= 65_535)) {
        throw refuse("bad_setting", `RUNTIME_SHELL_PORT is "${value}"; it must be a port from 1 to 65535.`, "Set RUNTIME_SHELL_PORT to a whole number from 1 to 65535, the same for every piece, or unset it for 7747.");
    }
    return port;
}
export function childEnv(extra = {}) {
    const env = {};
    for (const name of CHILD_ENV_ALLOW) {
        const value = process.env[name];
        if (value !== undefined)
            env[name] = value;
    }
    return { ...env, ...extra };
}
//# sourceMappingURL=env.js.map