import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { MaterialIcon, RuntimeMark, symbolPath } from "./material.js";
import { placeNav } from "./nav.js";
import { CollapseButton, DevButton, FrameShell, MenuButton, RailParent, ThemeButton } from "./rail-state.js";
import { RAIL_WIDTH } from "./selection.js";
function RowIcon(props) {
    const { icon } = props;
    if (icon.kind === "svg")
        return _jsx("img", { className: "sym", src: icon.src, alt: "" });
    return _jsx(MaterialIcon, { name: icon.kind === "glyph" && symbolPath(icon.name) !== undefined ? icon.name : "widgets" });
}
const titleOf = (link, label) => (link.stale ? `${label}: its piece is not running` : link.what === undefined ? label : `${label}: ${link.what}`);
function Row(props) {
    const { row } = props;
    const className = ["rail-row", row.stale ? "rail-row-stale" : "", row.kids.length > 0 && row.current ? "rail-row-in" : ""].filter((c) => c !== "").join(" ");
    const own = row.kids.length === 0 && row.current;
    const a = (_jsxs("a", { "data-agentic-control-id": "rail.link", "data-agentic-control-value": row.href, className: className, href: row.href, "aria-current": own ? "page" : undefined, title: titleOf(row, row.label), children: [_jsx(RowIcon, { icon: row.icon }), _jsx("span", { className: "rail-label", children: row.label }), row.stale ? _jsx("span", { className: "chip chip-warn", children: "unreachable" }) : null] }));
    if (row.kids.length === 0)
        return a;
    return (_jsx(RailParent, { label: row.label, current: row.current, row: a, fold: _jsx(MaterialIcon, { name: "expand_more" }), children: row.kids.map((kid) => (_jsxs("a", { "data-agentic-control-id": "rail.link", "data-agentic-control-value": kid.href, className: kid.stale ? "rail-kid rail-row-stale" : "rail-kid", href: kid.href, "aria-current": kid.current ? "page" : undefined, title: titleOf(kid, kid.label), children: [kid.label, kid.stale ? _jsx("span", { className: "chip chip-warn", children: "unreachable" }) : null] }, kid.href))) }));
}
function bellTitle(bell) {
    const counted = bell.count === 0 ? "Nothing waits for you" : bell.count === 1 ? "1 thing waits for you" : `${String(bell.count)} things wait for you`;
    return bell.unreadable.length === 0 ? counted : `${counted}; ${bell.unreadable.join(", ")} could not be read`;
}
function Bell(props) {
    const { bell } = props;
    const title = bellTitle(bell);
    const shown = bell.count > 9 ? "9+" : String(bell.count);
    const badge = bell.count > 0 || bell.unreadable.length > 0
        ? _jsxs("span", { className: "band-count tnum", children: [bell.count > 0 ? shown : "", bell.unreadable.length > 0 ? "?" : ""] })
        : null;
    return bell.href === undefined
        ? _jsxs("span", { className: "band-btn band-bell", role: "status", "aria-label": title, title: title, children: [_jsx(MaterialIcon, { name: "notifications" }), badge] })
        : _jsxs("a", { "data-agentic-control-id": "bell.open", className: "band-btn band-bell", href: bell.href, "aria-label": title, title: title, children: [_jsx(MaterialIcon, { name: "notifications" }), badge] });
}
function initialsOf(name) {
    const words = (name.match(/[\p{L}\p{N}]+/gu) ?? []).map((w) => [...w]);
    return (words.length > 1 ? words.slice(0, 2).map((w) => w[0]) : (words[0] ?? []).slice(0, 2)).join("").toUpperCase();
}
export function Frame(props) {
    const groups = placeNav(props.rail, props.current);
    const account = props.account ?? "Settings";
    return (_jsxs(FrameShell, { collapsed: props.collapsed === true, dev: props.dev !== false, width: props.width ?? RAIL_WIDTH.min, children: [_jsx("a", { "data-agentic-control-id": "frame.skip", className: "skip", href: "#page", children: "Skip to the page" }), _jsxs("nav", { className: "rail", id: "rail", "aria-label": "Runtime", children: [_jsxs("div", { className: "rail-top", children: [_jsxs("a", { "data-agentic-control-id": "rail.home", className: "rail-brand", href: "/", title: "Runtime home", children: [_jsx(RuntimeMark, {}), _jsx("span", { className: "rail-label", children: "Runtime" })] }), _jsx(CollapseButton, { expand: _jsx(MaterialIcon, { name: "dock_to_left", rounded: true }), collapse: _jsx(MaterialIcon, { name: "dock_to_right", rounded: true }) })] }), _jsx("div", { className: "rail-side", children: props.side }), groups.map((group) => (_jsxs("div", { className: group.dev ? "rail-group rail-group-dev" : "rail-group", children: [group.dev ? _jsx("div", { className: "rail-group-head", children: "How the pipeline works" }) : null, group.rows.map((row) => _jsx(Row, { row: row }, row.key))] }, group.dev ? "dev" : group.rows[0]?.key))), _jsxs("div", { className: "rail-foot", children: [_jsxs("a", { "data-agentic-control-id": "rail.settings", className: "rail-me", href: "/settings", "aria-current": props.current === "/settings" ? "page" : undefined, title: `${account} · settings`, children: [_jsx("span", { className: "rail-avatar", "aria-hidden": "true", children: props.account === undefined ? _jsx(MaterialIcon, { name: "settings" }) : initialsOf(props.account) }), _jsx("span", { className: "rail-label", children: account })] }), groups.some((g) => g.dev) ? _jsx(DevButton, { icon: _jsx(MaterialIcon, { name: "code" }) }) : null] })] }), _jsxs("div", { className: "app-main", children: [_jsxs("header", { className: "band", children: [_jsx(MenuButton, { icon: _jsx(MaterialIcon, { name: "menu" }) }), _jsxs("div", { className: "band-crumbs", children: [(props.crumbs ?? []).map((c) => (_jsxs("span", { className: "band-crumb", children: [c.href === undefined ? c.label : _jsx("a", { "data-agentic-control-id": "band.crumb", "data-agentic-control-value": c.href, href: c.href, children: c.label }), _jsx("span", { className: "band-sep", "aria-hidden": "true", children: "/" })] }, c.label))), _jsx("h1", { className: "band-title", children: props.title })] }), _jsxs("span", { className: "band-tools", children: [_jsx(Bell, { bell: props.bell }), _jsx(ThemeButton, { light: _jsx(MaterialIcon, { name: "light_mode" }), dark: _jsx(MaterialIcon, { name: "dark_mode" }) })] })] }), _jsx("main", { className: "pane", id: "page", tabIndex: -1, children: props.children })] })] }));
}
//# sourceMappingURL=chrome.js.map