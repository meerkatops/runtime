const SENTINEL = "http://same-origin.invalid";
export function sameOriginHref(href) {
    if (typeof href !== "string" || href.trim() === "")
        return undefined;
    let url;
    try {
        url = new URL(href, `${SENTINEL}/`);
    }
    catch {
        return undefined;
    }
    if (url.origin !== SENTINEL)
        return undefined;
    const out = `${url.pathname}${url.search}${url.hash}`;
    return !out.startsWith("//") && new URL(out, `${SENTINEL}/`).origin === SENTINEL ? out : undefined;
}
//# sourceMappingURL=href.js.map