"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useContext, useEffect, useState } from "react";
import { FRAME_COOKIES, RAIL_WIDTH } from "./selection.js";
const YEAR_S = 60 * 60 * 24 * 365;
function remember(name, value) {
    document.cookie = `${name}=${value}; path=/; max-age=${String(YEAR_S)}; samesite=strict`;
}
const State = createContext(undefined);
function useFrame() {
    const state = useContext(State);
    if (state === undefined)
        throw new Error("A frame control is drawn outside FrameShell.");
    return state;
}
const STEP_PX = 8;
const clampWidth = (px) => Math.round(Math.min(RAIL_WIDTH.max, Math.max(RAIL_WIDTH.min, px)));
function RailDivider(props) {
    const [dragging, setDragging] = useState(false);
    const move = (e) => { if (dragging)
        props.onWidth(clampWidth(e.clientX), false); };
    const key = (e) => {
        const next = e.key === "ArrowRight" ? props.width + STEP_PX : e.key === "ArrowLeft" ? props.width - STEP_PX
            : e.key === "Home" ? RAIL_WIDTH.min : e.key === "End" ? RAIL_WIDTH.max : undefined;
        if (next === undefined)
            return;
        e.preventDefault();
        props.onWidth(clampWidth(next), true);
    };
    return (_jsx("div", { "data-agentic-control-id": "rail.resize", className: dragging ? "rail-divider rail-divider-on" : "rail-divider", role: "separator", "aria-orientation": "vertical", "aria-label": "Resize the menu", title: "Drag to resize the menu", tabIndex: 0, "aria-controls": "rail", "aria-valuenow": props.width, "aria-valuemin": RAIL_WIDTH.min, "aria-valuemax": RAIL_WIDTH.max, onPointerDown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); }, onPointerMove: move, onPointerUp: (e) => { if (!dragging)
            return; setDragging(false); props.onWidth(clampWidth(e.clientX), true); }, onPointerCancel: () => { setDragging(false); props.onWidth(props.width, true); }, onKeyDown: key }));
}
export function FrameShell(props) {
    const [collapsed, setCollapsed] = useState(props.collapsed);
    const [dev, setDev] = useState(props.dev);
    const [open, setOpen] = useState(false);
    const [width, setWidth] = useState(props.width);
    useEffect(() => { document.documentElement.style.setProperty("--rail", `${String(width)}px`); }, [width]);
    const onWidth = (px, done) => {
        setWidth(px);
        if (done)
            remember(FRAME_COOKIES.width, String(px));
    };
    useEffect(() => {
        if (!open)
            return undefined;
        const shut = (e) => { if (e.key === "Escape")
            setOpen(false); };
        document.addEventListener("keydown", shut);
        return () => { document.removeEventListener("keydown", shut); };
    }, [open]);
    const toggle = (what) => {
        switch (what) {
            case "collapsed":
                remember(FRAME_COOKIES.nav, collapsed ? "full" : "rail");
                setCollapsed(!collapsed);
                return;
            case "dev":
                remember(FRAME_COOKIES.dev, dev ? "off" : "on");
                setDev(!dev);
                return;
            case "open":
                setOpen(!open);
                return;
            default: {
                const never = what;
                throw new Error(`no frame toggle ${String(never)}`);
            }
        }
    };
    const className = ["app", collapsed ? "app-collapsed" : "", dev ? "" : "app-nodev", open ? "app-open" : ""].filter((c) => c !== "").join(" ");
    return (_jsx(State.Provider, { value: { collapsed, dev, open, toggle }, children: _jsxs("div", { className: className, children: [props.children, collapsed ? null : _jsx(RailDivider, { width: width, onWidth: onWidth }), _jsx("div", { className: "rail-scrim", hidden: !open, onClick: () => { setOpen(false); } })] }) }));
}
export function CollapseButton(props) {
    const { collapsed, toggle } = useFrame();
    const label = collapsed ? "Expand the menu" : "Collapse the menu";
    return (_jsx("button", { "data-agentic-control-id": "rail.collapse", type: "button", className: "rail-btn rail-collapse", "aria-label": label, title: label, onClick: () => { toggle("collapsed"); }, children: collapsed ? props.expand : props.collapse }));
}
export function DevButton(props) {
    const { dev, toggle } = useFrame();
    return (_jsx("button", { "data-agentic-control-id": "rail.dev", type: "button", className: "rail-btn", "aria-pressed": dev, title: "Developer view: show how the pipeline works", onClick: () => { toggle("dev"); }, children: props.icon }));
}
export function MenuButton(props) {
    const { open, toggle } = useFrame();
    return (_jsx("button", { "data-agentic-control-id": "band.menu", type: "button", className: "band-btn band-menu", "aria-controls": "rail", "aria-expanded": open, "aria-label": "Open the menu", title: "Open the menu", onClick: () => { toggle("open"); }, children: props.icon }));
}
export function RailParent(props) {
    const { collapsed } = useFrame();
    const [flipped, setFlipped] = useState(false);
    const open = props.current !== flipped;
    return (_jsxs("div", { className: open ? "rail-parent rail-parent-open" : "rail-parent", children: [_jsxs("div", { className: "rail-parent-row", children: [props.row, _jsx("button", { "data-agentic-control-id": "rail.fold", type: "button", className: "rail-fold", "aria-label": `Show ${props.label}`, "aria-expanded": open, onClick: () => { if (!collapsed)
                            setFlipped(!flipped); }, children: props.fold })] }), _jsx("div", { className: "rail-kids", children: props.children })] }));
}
export function ThemeButton(props) {
    const flip = () => {
        const root = document.documentElement;
        const set = root.getAttribute("data-theme");
        const dark = set === null ? !matchMedia("(prefers-color-scheme: light)").matches : set === "dark";
        const next = dark ? "light" : "dark";
        root.setAttribute("data-theme", next);
        remember(FRAME_COOKIES.theme, next);
    };
    return (_jsxs("button", { "data-agentic-control-id": "band.theme", type: "button", className: "band-btn band-theme", "aria-label": "Switch between light and dark", title: "Switch between light and dark", onClick: flip, children: [_jsx("span", { className: "theme-to-light", children: props.light }), _jsx("span", { className: "theme-to-dark", children: props.dark })] }));
}
//# sourceMappingURL=rail-state.js.map