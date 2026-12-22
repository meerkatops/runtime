import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function EmptyState(props) {
    return (_jsxs("div", { className: "empty", role: "status", children: [_jsx("p", { className: "empty-title", children: props.title }), props.children] }));
}
export function Banner(props) {
    return (_jsxs("div", { className: `app-banner app-banner-${props.severity}`, role: props.severity === "critical" ? "alert" : "status", children: [_jsx("p", { className: "app-banner-msg", children: props.message }), props.remedy === undefined ? null : _jsx("p", { className: "app-banner-remedy", children: props.remedy })] }));
}
export function DataTable(props) {
    if (props.rows.length === 0)
        return _jsx(EmptyState, { title: props.empty });
    return (_jsxs("table", { className: "dt", children: [_jsx("thead", { children: _jsx("tr", { children: props.columns.map((c) => _jsx("th", { scope: "col", className: c.numeric === true ? "dt-num" : undefined, children: c.heading }, c.key)) }) }), _jsx("tbody", { children: props.rows.map((row) => (_jsx("tr", { children: props.columns.map((c) => _jsx("td", { className: c.numeric === true ? "dt-num" : undefined, children: c.cell(row) }, c.key)) }, props.rowKey(row)))) })] }));
}
export function FilterBar(props) {
    return (_jsx("div", { className: "filter-bar", role: "group", "aria-label": props.label, children: props.chips.map((c) => (_jsx("button", { "data-agentic-control-id": "filter.chip", "data-agentic-control-value": c.key, type: "button", className: "chip", "aria-pressed": c.on, onClick: () => { props.onToggle(c.key); }, children: c.label }, c.key))) }));
}
//# sourceMappingURL=blocks.js.map