"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import createCache, {} from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import { ThemeProvider } from "@mui/material/styles";
import { useServerInsertedHTML } from "next/navigation.js";
import { createContext, useState } from "react";
import { uiTheme } from "./ui-theme.js";
export const Caret = createContext(null);
function registryOf(nonce) {
    const cache = createCache({ key: "rt", ...(nonce === undefined ? {} : { nonce }) });
    cache.compat = true;
    const insert = cache.insert.bind(cache);
    let fresh = [];
    cache.insert = (...args) => {
        const [selector, serialized] = args;
        if (cache.inserted[serialized.name] === undefined)
            fresh.push({ name: serialized.name, global: selector === "" });
        return insert(...args);
    };
    return { cache, take: () => { const made = fresh; fresh = []; return made; } };
}
export function UiProvider(props) {
    const [{ cache, take }] = useState(() => registryOf(props.nonce));
    useServerInsertedHTML(() => {
        const made = take();
        if (made.length === 0)
            return null;
        const css = (name) => { const text = cache.inserted[name]; return typeof text === "string" ? text : ""; };
        const local = made.filter((s) => !s.global).map((s) => s.name);
        const tag = (names, scope, text) => _jsx("style", { nonce: props.nonce, "data-emotion": `${scope} ${names}`, children: text }, names);
        return (_jsxs(_Fragment, { children: [made.filter((s) => s.global).map((s) => tag(s.name, `${cache.key}-global`, css(s.name))), local.length === 0 ? null : tag(local.join(" "), cache.key, local.map(css).join(""))] }));
    });
    return (_jsx(CacheProvider, { value: cache, children: _jsx(ThemeProvider, { theme: uiTheme, children: _jsx(Caret.Provider, { value: props.caret, children: props.children }) }) }));
}
export function FirstPaintStyle(props) {
    const [first] = useState(props);
    return first.nonce === undefined || first.css === undefined ? null : _jsx("style", { nonce: first.nonce, children: first.css });
}
//# sourceMappingURL=ui-provider.js.map