"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Component, createElement, useEffect, useState } from "react";
import { isRefusal } from "../core/refusal.js";
import { Banner } from "./blocks.js";
import { loadPageModule } from "./page-loader.js";
const failed = (plugin, err) => (isRefusal(err)
    ? { severity: err.code === "contract_mismatch" ? "warning" : "critical", message: err.detail, remedy: err.remedy }
    : { severity: "critical", message: `${plugin}'s page bundle did not load: ${err instanceof Error ? err.message : String(err)}.`, remedy: `Rebuild ${plugin}'s page bundle, or reinstall it.` });
class Boundary extends Component {
    state = { error: undefined };
    static getDerivedStateFromError(err) {
        return { error: { severity: "critical", message: `A page failed while drawing: ${err instanceof Error ? err.message : String(err)}.`, remedy: "Reload the page; if it fails again, rebuild the piece's page bundle, or reinstall it." } };
    }
    render() {
        const { error } = this.state;
        return error === undefined ? this.props.children : _jsx(Banner, { ...error, message: `${this.props.plugin}: ${error.message}` });
    }
}
export function PieceView(props) {
    const { bundle, route } = props;
    const key = `${bundle.plugin}\n${bundle.bundle}\n${bundle.version}\n${route}`;
    const [state, setState] = useState({ key });
    useEffect(() => {
        let live = true;
        loadPageModule(bundle).then((mod) => {
            const page = mod.pages[route];
            if (!live)
                return;
            if (typeof page !== "function")
                setState({ key, error: failed(bundle.plugin, new Error(`it has no page for ${route}`)) });
            else
                setState({ key, page: page });
        }, (err) => { if (live)
            setState({ key, error: failed(bundle.plugin, err) }); });
        return () => { live = false; };
    }, [key]);
    if (state.key !== key || (state.page === undefined && state.error === undefined))
        return _jsxs("p", { className: "tb-faint", role: "status", children: ["Loading ", bundle.plugin, "\u2026"] });
    if (state.error !== undefined)
        return _jsx(Banner, { ...state.error });
    return _jsx(Boundary, { plugin: bundle.plugin, children: createElement(state.page, props.props) }, key);
}
//# sourceMappingURL=piece-view.js.map