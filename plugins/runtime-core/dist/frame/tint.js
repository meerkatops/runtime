const PAINT = /(?<![\w-])(?:fill|stroke|color|stop-color|flood-color)\s*(?:=\s*["']|:)\s*([^"';}>]+)/gi;
const PLAIN = new Set(["currentcolor", "none", "transparent", "inherit", "black", "#000", "#000000"]);
const OPAQUE = /<(?:style|image|linearGradient|radialGradient|pattern|foreignObject)[\s/>]|url\(/i;
export function isOneColor(svg) {
    if (OPAQUE.test(svg))
        return false;
    return [...svg.matchAll(PAINT)].every((m) => PLAIN.has((m[1] ?? "").trim().toLowerCase()));
}
//# sourceMappingURL=tint.js.map