const pathOf = (href) => href.split(/[?#]/)[0] ?? href;
const isAt = (current, href) => current === pathOf(href) || current.startsWith(`${pathOf(href)}/`);
function herePath(rail, current) {
    const hrefs = rail.flatMap((s) => s.groups.flatMap((g) => [...g.items.map((i) => i.href), ...(g.route === undefined ? [] : [g.route])]));
    return hrefs.filter((h) => isAt(current, h)).map(pathOf).sort((a, b) => b.length - a.length)[0];
}
function claimOf(here) {
    let taken = false;
    return (href) => {
        if (taken || pathOf(href) !== here)
            return false;
        taken = true;
        return true;
    };
}
function linkOf(label, href, stale, what, current) {
    return { label, href, stale, current, ...(what === undefined ? {} : { what }) };
}
const plainRow = (item, claim) => ({ ...linkOf(item.label, item.href, item.stale, item.what, claim(item.href)), icon: item.icon, kids: [] });
function rowsOf(group, claim) {
    const first = group.items[0];
    if (group.label === undefined || first === undefined)
        return group.items.map((i) => plainRow(i, claim));
    const kids = group.items.map((i) => linkOf(i.label, i.href, i.stale, i.what, claim(i.href)));
    const own = group.route !== undefined && claim(group.route);
    const parent = linkOf(group.label, group.route ?? first.href, kids.every((k) => k.stale), group.what, own);
    return [{ ...parent, icon: group.icon ?? first.icon, kids }];
}
export function drawRail(rail, current) {
    const claim = claimOf(herePath(rail, current));
    const titled = rail.length > 1;
    return rail.map((s) => ({ label: s.label, heading: titled ? s.label : undefined, rows: s.groups.flatMap((g) => rowsOf(g, claim)) }));
}
//# sourceMappingURL=nav.js.map