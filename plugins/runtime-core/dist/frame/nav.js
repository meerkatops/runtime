export const NAV = [[]];
const UNDER = { home: "", inbox: "", workspace: "" };
const pathOf = (href) => href.split(/[?#]/)[0] ?? href;
const named = (item, key, label) => pathOf(item.href) === `/${key}` || item.label.toLowerCase() === label.toLowerCase();
const isAt = (current, href) => current === pathOf(href) || current.startsWith(`${pathOf(href)}/`);
function link(item, label, hash, current) {
    const href = hash === undefined ? item.href : `${pathOf(item.href)}#${hash}`;
    return { label, href, stale: item.stale, current, ...(item.what === undefined ? {} : { what: item.what }) };
}
function ownerOf(found, key) {
    const own = (i) => pathOf(i.href) === `/${key}`;
    return found.find((i) => own(i) && !i.stale) ?? found.find((i) => !i.stale) ?? found[0];
}
function underOf(item) {
    const path = pathOf(item.href);
    return Object.hasOwn(UNDER, path.slice(1)) ? UNDER[path.slice(1)] : undefined;
}
export function placeNav(rail, current) {
    const items = rail.flatMap((s) => s.groups.flatMap((g) => g.items));
    const placed = new Set();
    const here = items.filter((i) => isAt(current, i.href)).sort((a, b) => pathOf(b.href).length - pathOf(a.href).length)[0];
    const onKey = here === undefined ? undefined : underOf(here);
    const isHere = (item) => onKey === undefined && item === here;
    const groups = NAV.map((entries, index) => ({
        dev: index === 2,
        rows: entries.flatMap(([key, label, symbol, kids]) => {
            const icon = { kind: "glyph", name: symbol };
            if (kids === undefined) {
                const found = items.filter((i) => !placed.has(i) && named(i, key, label));
                const item = ownerOf(found, key);
                if (item === undefined)
                    return [];
                for (const i of found)
                    placed.add(i);
                return [{ ...link(item, label, undefined, key === onKey || found.some(isHere)), key, icon, kids: [] }];
            }
            let marked = false;
            const found = kids.flatMap(([kidKey, kidLabel]) => {
                const [base = kidKey, hash] = kidKey.split("#");
                const same = items.filter((i) => (!placed.has(i) || hash !== undefined) && named(i, base, hash === undefined ? kidLabel : base));
                const item = ownerOf(same, base);
                if (item === undefined)
                    return [];
                for (const i of same)
                    placed.add(i);
                const on = !marked && isHere(item);
                marked ||= on;
                return [link(item, kidLabel, hash, on)];
            });
            const first = found[0];
            if (first === undefined)
                return [];
            return [{ key, label, icon, href: first.href, stale: found.every((k) => k.stale), current: marked, kids: found }];
        }),
    }));
    const rest = items.filter((i) => !placed.has(i) && underOf(i) === undefined)
        .map((i) => ({ ...link(i, i.label, undefined, isHere(i)), key: i.href, icon: i.icon, kids: [] }));
    const [product, ...others] = groups;
    const all = product === undefined ? groups : [{ ...product, rows: [...product.rows, ...rest] }, ...others];
    return all.filter((g) => g.rows.length > 0);
}
//# sourceMappingURL=nav.js.map