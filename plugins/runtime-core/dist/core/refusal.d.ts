export interface RefusalBody {
    readonly ok: false;
    readonly error: string;
    readonly detail: string;
    readonly remedy: string;
}
export declare class RuntimeRefusal extends Error {
    readonly code: string;
    readonly error: string;
    readonly detail: string;
    readonly remedy: string;
    readonly status: number;
    constructor(code: string, detail: string, remedy: string, status?: number);
}
export declare function refuse(code: string, detail: string, remedy: string, status?: number): RuntimeRefusal;
export declare function notBuilt(card: string): RuntimeRefusal;
export declare function isRefusal(value: unknown): value is RuntimeRefusal;
export interface WriteDoorBody {
    readonly ok: false;
    readonly error: string;
    readonly detail: string;
}
export declare function writeDoorBody(refusal: RuntimeRefusal): WriteDoorBody;
export declare function refusalBody(refusal: RuntimeRefusal): RefusalBody;
