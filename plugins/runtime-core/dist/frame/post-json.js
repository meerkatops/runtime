export async function postJson(url, body) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    let json;
    try {
        json = (await res.json());
    }
    catch {
        throw new Error(`HTTP ${String(res.status)} with no JSON`);
    }
    if (json["ok"] !== true)
        throw new Error(String(json["detail"] ?? json["error"] ?? `HTTP ${String(res.status)}`));
    return json;
}
//# sourceMappingURL=post-json.js.map