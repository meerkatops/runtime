import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function RepoLink(props) {
    const counted = props.repos === 1 ? "1 repo" : `${String(props.repos)} repos`;
    return (_jsxs("a", { "data-agentic-control-id": "rail.repos", className: "rail-repos", href: "/settings#s-ws", "aria-label": "Workspace settings", title: props.repos === 0 ? "Workspace settings" : `Workspace settings: ${counted}, its projects`, children: [props.repos === 0 ? null : _jsx("span", { children: counted }), props.icon] }));
}
//# sourceMappingURL=repo-link.js.map