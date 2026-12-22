"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect } from "react";
export function Drawer(props) {
    const { open, onClose } = props;
    useEffect(() => {
        if (!open)
            return undefined;
        const onKey = (e) => { if (e.key === "Escape")
            onClose(); };
        window.addEventListener("keydown", onKey);
        return () => { window.removeEventListener("keydown", onKey); };
    }, [open, onClose]);
    if (!open)
        return null;
    return (_jsxs(_Fragment, { children: [_jsx("div", { className: "bd-scrim", onClick: onClose, "aria-hidden": "true" }), _jsxs("aside", { className: "bd", "aria-label": props.title, children: [_jsxs("div", { className: "bd-head", children: [_jsx("h2", { children: props.title }), _jsx("button", { "data-agentic-control-id": "drawer.close", type: "button", className: "bd-close", onClick: onClose, "aria-label": `Close ${props.title}`, children: "\u00D7" })] }), _jsx("div", { className: "bd-body", children: props.children })] })] }));
}
//# sourceMappingURL=drawer.js.map