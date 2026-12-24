import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId } from "react";
import { MaterialIcon, symbolPath } from "./material.js";
function TintedIcon(props) {
    const id = useId();
    return (_jsxs("svg", { className: "sym", viewBox: "0 0 20 20", "aria-hidden": "true", children: [_jsx("mask", { id: id, maskUnits: "userSpaceOnUse", x: "0", y: "0", width: "20", height: "20", "mask-type": "alpha", children: _jsx("image", { href: props.src, width: "20", height: "20" }) }), _jsx("rect", { width: "20", height: "20", mask: `url(#${id})` })] }));
}
export function RowIcon(props) {
    const { icon } = props;
    if (icon.kind === "svg")
        return icon.tint ? _jsx(TintedIcon, { src: icon.src }) : _jsx("img", { className: "sym", src: icon.src, alt: "" });
    return _jsx(MaterialIcon, { name: icon.kind === "glyph" && symbolPath(icon.name) !== undefined ? icon.name : "widgets" });
}
//# sourceMappingURL=row-icon.js.map