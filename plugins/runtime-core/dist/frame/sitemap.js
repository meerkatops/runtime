import { sameOriginHref } from "../core/href.js";
import { ICON_NAMES } from "./icons.js";
import { symbolPath } from "./material.js";
export const DEFAULT_ORDER = 100;
export const DEFAULT_SECTION = "Pieces";
export function iconAssetPath(plugin, bundle, path) {
    const inBundle = [...bundle.split("/").slice(0, -1), ...path.split("/")];
    return `${encodeURIComponent(plugin)}/${inBundle.map(encodeURIComponent).join("/")}`;
}
function iconOf(piece, name) {
    if (name === undefined)
        return undefined;
    const path = piece.icons[name];
    if (path !== undefined)
        return { kind: "svg", src: `/plugin-assets/${iconAssetPath(piece.plugin, piece.bundle, path)}`, ...(piece.tinted?.has(name) === true ? { tint: true } : {}) };
    if (name !== "dot" && (ICON_NAMES.includes(name) || symbolPath(name) !== undefined))
        return { kind: "glyph", name };
    return { kind: "dot" };
}
function groupsOf(built) {
    const units = [...built].flatMap(([key, g]) => (key === ""
        ? g.items.map(({ order, item }) => ({ order, name: item.label, label: undefined, building: g, items: [item] }))
        : [{ order: g.order, name: key, label: key, building: g, items: g.items.sort(byOrderThenLabel((i) => i.item.label)).map((i) => i.item) }]));
    const groups = [];
    for (const { label, building, items } of units.sort(byOrderThenLabel((u) => u.name))) {
        const last = groups.at(-1);
        if (label === undefined && last !== undefined && last.label === undefined)
            last.items.push(...items);
        else
            groups.push(label === undefined ? { label, icon: undefined, route: undefined, what: undefined, items } : { label, icon: building.icon, route: building.route, what: building.what, items });
    }
    return groups;
}
const byOrderThenLabel = (label) => (a, b) => a.order - b.order || label(a).localeCompare(label(b));
export function buildRail(pieces) {
    const sections = new Map();
    for (const piece of pieces) {
        for (const entry of piece.nav) {
            const href = sameOriginHref(entry.route);
            if (href === undefined)
                continue;
            const group = entry.group === undefined ? undefined : piece.groups.find((g) => g.label === entry.group);
            const sectionLabel = entry.section ?? group?.section ?? DEFAULT_SECTION;
            const order = entry.order ?? DEFAULT_ORDER;
            const section = sections.get(sectionLabel) ?? { order: group?.order ?? order, groups: new Map() };
            section.order = Math.min(section.order, group?.order ?? order);
            sections.set(sectionLabel, section);
            const groupKey = entry.group ?? "";
            const building = section.groups.get(groupKey) ?? { order: group?.order ?? order, icon: undefined, route: undefined, what: undefined, items: [] };
            building.order = Math.min(building.order, group?.order ?? order);
            building.icon ??= iconOf(piece, group?.icon);
            building.route ??= group?.route === undefined ? undefined : sameOriginHref(group.route);
            building.what ??= group?.what;
            section.groups.set(groupKey, building);
            const item = { plugin: piece.plugin, label: entry.label, href, icon: iconOf(piece, entry.icon) ?? { kind: "dot" }, stale: piece.status === "stale", ...(entry.what === undefined ? {} : { what: entry.what }) };
            building.items.push({ order, item });
        }
    }
    return [...sections].map(([label, s]) => ({ label, order: s.order, groups: s.groups }))
        .sort(byOrderThenLabel((s) => s.label))
        .map((s) => ({
        label: s.label,
        groups: groupsOf(s.groups),
    }));
}
//# sourceMappingURL=sitemap.js.map