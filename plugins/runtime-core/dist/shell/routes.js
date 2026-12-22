export const RESERVED_PATHS = ["/settings", "/api", "/plugin-assets", "/health", "/_next"];
export const SHELL_ROUTES = [
    { path: "/health", methods: ["GET"], answers: "{ ok, service, pid, core, contractVersion, startedAt }", callers: "ensureShell, a probe" },
    { path: "/api/shell", methods: ["GET"], answers: "{ ok, core, contract, pid }", callers: "a person or a probe" },
    { path: "/api/plugins", methods: ["GET"], answers: "{ ok, plugins }", callers: "the frame, the install proof" },
    { path: "/api/plugins/register", methods: ["POST"], answers: "{ ok, plugin, pid, instances }", callers: "registerPlugin" },
    { path: "/api/plugins/heartbeat", methods: ["POST"], answers: "{ ok, status }", callers: "registerPlugin's timer" },
    { path: "/api/plugins/leave", methods: ["POST"], answers: "{ ok, remaining }", callers: "registerPlugin's stop" },
    { path: "/api/workspaces", methods: ["GET", "POST"], answers: "{ ok, folders, workspaces, current }", callers: "the frame's workspace manager" },
    { path: "/api/projects", methods: ["POST"], answers: "{ ok, projects }", callers: "the rail's project list" },
];
//# sourceMappingURL=routes.js.map