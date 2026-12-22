import { refusalBody } from "../core/refusal.js";
export function sendJson(res, status, body, headers = {}) {
    const text = JSON.stringify(body);
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers });
    res.end(text);
}
export function sendRefusal(res, refusal) {
    if (res.headersSent) {
        res.destroy();
        return;
    }
    sendJson(res, refusal.status, refusalBody(refusal), refusal.status === 413 || refusal.status === 408 ? { connection: "close" } : {});
}
//# sourceMappingURL=answer.js.map