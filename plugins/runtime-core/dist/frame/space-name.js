import { jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
const folded = (name) => name.trim().toLowerCase();
export const sharesName = (spaces, space) => spaces.some((o) => o.key !== space.key && folded(o.name) === folded(space.name));
export const labelOf = (spaces, space) => (sharesName(spaces, space) ? `${space.name} (${space.key})` : space.name);
export const Hinted = (props) => (_jsxs(_Fragment, { children: [props.name, props.hint === undefined ? null : _jsxs("span", { className: "tb-faint", children: [" \u00B7 ", props.hint] })] }));
export const spaceOptions = (spaces) => spaces.map((s) => ({ value: s.key, label: s.name, ...(sharesName(spaces, s) ? { hint: s.key } : {}) }));
//# sourceMappingURL=space-name.js.map