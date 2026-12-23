export function endpoint(address, port) {
    return `${address.toLowerCase().replace(/^::ffff:(?=\d+\.)/, "")} ${String(port)}`;
}
export function farEndIn(rows, ends) {
    return rows.some((r) => r.local === ends.remote && r.remote === ends.local);
}
const LSOF_ADDRESS = /^(?:\[([0-9a-fA-F:.]+)\]|(\d{1,3}(?:\.\d{1,3}){3})):(\d{1,5})$/;
function lsofEndpoint(text) {
    const m = LSOF_ADDRESS.exec(text);
    return m === null ? undefined : endpoint((m[1] ?? m[2]), Number(m[3]));
}
function lsofRow(name, state) {
    if (name === undefined || state !== "ESTABLISHED")
        return undefined;
    const [first = "", second, extra] = name.split("->");
    const local = lsofEndpoint(first);
    const remote = second === undefined || extra !== undefined ? undefined : lsofEndpoint(second);
    return local === undefined || remote === undefined ? undefined : { local, remote };
}
export function parseLsof(text) {
    const rows = [];
    let name;
    let state;
    const end = () => {
        const row = lsofRow(name, state);
        if (row !== undefined)
            rows.push(row);
        name = state = undefined;
    };
    for (const line of text.split("\n")) {
        if (line === "")
            continue;
        if (/^[pf]/.test(line))
            end();
        else if (line.startsWith("n"))
            name = line.slice(1);
        else if (line.startsWith("TST="))
            state = line.slice(4);
        else if (!/^T[A-Z]+=/.test(line))
            throw new Error("lsof wrote a line that is not one of its fields");
    }
    end();
    return rows;
}
function procEndpoint(field) {
    const m = /^((?:[0-9A-F]{8}){1}|[0-9A-F]{32}):([0-9A-F]{4})$/.exec(field ?? "");
    if (m === null)
        return undefined;
    const bytes = m[1].match(/.{8}/g).flatMap((word) => word.match(/../g).reverse()).map((h) => Number.parseInt(h, 16));
    const port = Number.parseInt(m[2], 16);
    if (bytes.length === 4)
        return endpoint(bytes.join("."), port);
    const zeros = (n) => bytes.slice(0, n).every((b) => b === 0);
    if (zeros(10) && bytes[10] === 255 && bytes[11] === 255)
        return endpoint(bytes.slice(12).join("."), port);
    if (zeros(15) && bytes[15] === 1)
        return endpoint("::1", port);
    return endpoint(bytes.map((b) => b.toString(16).padStart(2, "0")).join("").match(/.{4}/g).join(":"), port);
}
export function parseProc(text, uid) {
    const rows = [];
    for (const line of text.split("\n").slice(1)) {
        const f = line.trim().split(/\s+/);
        const local = procEndpoint(f[1]);
        const remote = procEndpoint(f[2]);
        if (f[3] !== "01" || f[7] !== String(uid) || !/^[1-9]\d*$/.test(f[9] ?? "") || local === undefined || remote === undefined)
            continue;
        rows.push({ local, remote });
    }
    return rows;
}
//# sourceMappingURL=peer-rows.js.map