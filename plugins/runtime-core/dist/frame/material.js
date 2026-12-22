import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ROUNDED_SYMBOLS, SYMBOLS } from "./symbols.js";
const SYMBOL_OF_GLYPH = {
    notes: "sticky_note_2", exchange: "forum", build: "construction", graph: "hub", branches: "fork_right", review: "visibility",
    capture: "photo_camera", bell: "notifications", board: "view_kanban", pipeline: "conveyor_belt",
};
export function symbolPath(name, rounded = false) {
    return (rounded ? ROUNDED_SYMBOLS : SYMBOLS)[SYMBOL_OF_GLYPH[name] ?? name];
}
export function MaterialIcon(props) {
    const d = symbolPath(props.name, props.rounded === true);
    if (d === undefined)
        return _jsx("span", { className: "pdot sym", "aria-hidden": "true" });
    return (_jsx("svg", { className: "sym", viewBox: "0 -960 960 960", "aria-hidden": "true", children: _jsx("path", { d: d }) }));
}
export function RuntimeMark() {
    return (_jsxs("svg", { className: "rail-mark", viewBox: "0 0 32 32", "aria-hidden": "true", children: [_jsx("rect", { width: "32", height: "32", rx: "7", fill: "#1c1f25" }), _jsx("path", { d: "M10 26 V7 H19 a5.5 5.5 0 0 1 0 11 H10 M17 18 L23 26", fill: "none", stroke: "#4fb8c3", strokeWidth: "3.2", strokeLinecap: "round", strokeLinejoin: "round" }), _jsx("path", { d: "M22 27 H28", fill: "none", stroke: "#4fb87a", strokeWidth: "3", strokeLinecap: "round" })] }));
}
//# sourceMappingURL=material.js.map