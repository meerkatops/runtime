export class RuntimeRefusal extends Error {
    code;
    error;
    detail;
    remedy;
    status;
    constructor(code, detail, remedy, status = 400) {
        super(detail);
        this.name = "RuntimeRefusal";
        this.code = code;
        this.error = code;
        this.detail = detail;
        this.remedy = remedy;
        this.status = status;
    }
}
export function refuse(code, detail, remedy, status = 400) {
    return new RuntimeRefusal(code, detail, remedy, status);
}
export function notBuilt(card) {
    return new RuntimeRefusal("not_built", `not built yet: card ${card}`, `build card ${card}`, 501);
}
export function isRefusal(value) {
    return value instanceof RuntimeRefusal;
}
export function writeDoorBody(refusal) {
    return { ok: false, error: refusal.code, detail: refusal.detail };
}
export function refusalBody(refusal) {
    return { ok: false, error: refusal.code, detail: refusal.detail, remedy: refusal.remedy };
}
//# sourceMappingURL=refusal.js.map