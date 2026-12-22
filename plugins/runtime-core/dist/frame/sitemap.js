import { sameOriginHref } from "../core/href.js";
import { ICON_NAMES } from "./icons.js";
import { symbolPath } from "./material.js";
export const DEFAULT_ORDER = 100;
export const DEFAULT_SECTION = "Pieces";
function iconOf(piece, name) {
    if (name === undefined)
        return undefined;
    const path = piece.icons[name];
    if (path !== undefined) {
        const inBundle = [...piece.bundle.split("/").slice(0, -1), ...path.split("/")];
        return { kind: "svg", src: `/plugin-assets/${encodeURIComponent(piece.plugin)}/${inBundle.map(encodeURIComponent).join("/")}` };
    }
    if (name !== "dot" && (ICON_NAMES.includes(name) || symbolPath(name) !== undefined))
        return { kind: "glyph", name };
    return { kind: "dot" };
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
            const section = sections.get(sectionLabel) ?? { order, groups: new Map() };
            section.order = Math.min(section.order, group?.order ?? order);
            sections.set(sectionLabel, section);
            const groupKey = entry.group ?? "";
            const building = section.groups.get(groupKey) ?? { order: group?.order ?? order, icon: iconOf(piece, group?.icon), items: [] };
            building.order = Math.min(building.order, group?.order ?? order);
            building.icon ??= iconOf(piece, group?.icon);
            section.groups.set(groupKey, building);
            const item = { plugin: piece.plugin, label: entry.label, href, icon: iconOf(piece, entry.icon) ?? { kind: "dot" }, stale: piece.status === "stale", ...(entry.what === undefined ? {} : { what: entry.what }) };
            building.items.push({ order, item });
        }
    }
    return [...sections].map(([label, s]) => ({ label, order: s.order, groups: s.groups }))
        .sort(byOrderThenLabel((s) => s.label))
        .map((s) => ({
        label: s.label,
        groups: [...s.groups].map(([key, g]) => ({ key, ...g }))
            .sort(byOrderThenLabel((g) => g.key))
            .map((g) => ({ label: g.key === "" ? undefined : g.key, icon: g.icon, items: g.items.sort(byOrderThenLabel((i) => i.item.label)).map((i) => i.item) })),
    }));
}
//# sourceMappingURL=sitemap.js.map