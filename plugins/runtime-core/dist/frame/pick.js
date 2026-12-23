"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import { useContext } from "react";
import { Hinted } from "./space-name.js";
import { Caret } from "./ui-provider.js";
const NO_VALUE = ":none";
export const labelIdOf = (id) => `${id}-label`;
export function PickLabel(props) {
    return _jsx("label", { id: labelIdOf(props.htmlFor), htmlFor: props.htmlFor, title: props.title, onClick: () => { document.getElementById(props.htmlFor)?.focus(); }, children: props.children });
}
const full = (o) => (o.hint === undefined ? o.label : `${o.label} · ${o.hint}`);
export function PickSelect(props) {
    const caret = useContext(Caret);
    const shown = props.options.find((o) => o.value === props.value) ?? props.options[0];
    const trigger = {
        id: props.id,
        title: shown === undefined ? "" : full(shown),
        "data-agentic-control-id": props["data-agentic-control-id"],
        "data-agentic-control-value": props["data-agentic-control-value"],
    };
    return (_jsx(Select, { value: shown?.value ?? "", onChange: (e) => { props.onPick(e.target.value); }, displayEmpty: true, ...(props.labelId === undefined ? { "aria-label": props["aria-label"] } : { labelId: props.labelId }), SelectDisplayProps: trigger, renderValue: () => (shown === undefined ? null : (_jsxs("span", { className: "pick-value", children: [_jsx("span", { className: "pick-name", children: shown.label }), shown.hint === undefined ? null : _jsxs("span", { className: "pick-hint", children: [" \u00B7 ", shown.hint] })] }))), IconComponent: (icon) => _jsx("span", { className: icon.className, "aria-hidden": "true", children: caret }), MenuProps: { anchorOrigin: { vertical: "bottom", horizontal: "left" }, transformOrigin: { vertical: "top", horizontal: "left" }, marginThreshold: 8 }, children: props.options.map((o) => (_jsx(MenuItem, { value: o.value, "data-agentic-control-id": props["data-agentic-option-id"], "data-agentic-control-value": o.value === "" ? NO_VALUE : o.value, children: _jsx(Hinted, { name: o.label, hint: o.hint }) }, o.value))) }));
}
//# sourceMappingURL=pick.js.map