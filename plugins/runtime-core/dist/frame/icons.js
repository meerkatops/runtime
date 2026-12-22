import { jsx as _jsx } from "react/jsx-runtime";
const PATHS = {
    home: "M2.5 7.5 8 3l5.5 4.5V13H10V9.5H6V13H2.5z",
    notes: "M4 2.5h6l2.5 2.5v8.5H4zM10 2.5V5h2.5M6 8h4M6 10.5h4",
    exchange: "M3 5.5h9l-2.5-2.5M13 10.5H4l2.5 2.5",
    build: "M9.5 2.5 13.5 6.5 7 13H3v-4zM8 4l4 4",
    graph: "M4 12a1.5 1.5 0 1 0 0-.01M12 4a1.5 1.5 0 1 0 0-.01M12 12a1.5 1.5 0 1 0 0-.01M5.2 10.8l5.6-5.6M5.5 12h5",
    branches: "M5 3v10M5 9c0-2.5 6-2 6-5M11 4a1.2 1.2 0 1 0 0-.01M5 13a1.2 1.2 0 1 0 0-.01M5 3a1.2 1.2 0 1 0 0-.01",
    review: "M2.5 8s2-4 5.5-4 5.5 4 5.5 4-2 4-5.5 4-5.5-4-5.5-4zM8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3",
    capture: "M2.5 5.5h2l1-1.5h5l1 1.5h2v7h-11zM8 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
    settings: "M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4",
    folder: "M2.5 4.5h4l1.5 1.5h5.5v6.5h-11z",
    bell: "M4.5 11V7.5a3.5 3.5 0 0 1 7 0V11l1 1.5h-9zM6.5 13.5a1.5 1.5 0 0 0 3 0",
    search: "M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9M10.5 10.5 13.5 13.5",
    list: "M5.5 4.5h8M5.5 8h8M5.5 11.5h8M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01",
    board: "M2.5 3h3v10h-3zM6.5 3h3v6h-3zM10.5 3h3v8h-3z",
    pipeline: "M2.5 8h2.5M11 8h2.5M5 6h6v4H5z",
    "chevron-up": "M4 10l4-4 4 4",
    "chevron-down": "M4 6l4 4 4-4",
    expand: "M3 6V3h3M13 6V3h-3M3 10v3h3M13 10v3h-3",
    "pop-out": "M9 3h4v4M13 3 7.5 8.5M11 9.5V13H3V5h3.5",
    link: "M7 9a2.5 2.5 0 0 0 3.5 0l2-2a2.5 2.5 0 0 0-3.5-3.5l-.75.75M9 7a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 7 12.5l.75-.75",
    close: "M4 4l8 8M12 4l-8 8",
    refresh: "M13 8a5 5 0 1 1-1.5-3.5M13 3v2.5h-2.5",
};
export const ICON_NAMES = [
    "home", "notes", "exchange", "build", "graph", "branches", "review", "capture", "settings", "folder", "bell", "search", "list", "board", "pipeline",
    "chevron-up", "chevron-down", "expand", "pop-out", "link", "close", "refresh", "dot",
];
export function Icon(props) {
    const d = PATHS[props.name];
    const a11y = props.label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": props.label };
    if (d === undefined)
        return _jsx("span", { className: "pdot", ...a11y });
    return (_jsx("svg", { className: "icon", viewBox: "0 0 16 16", ...a11y, children: _jsx("path", { d: d }) }));
}
//# sourceMappingURL=icons.js.map