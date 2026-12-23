export interface Ends {
    readonly local: string;
    readonly remote: string;
    readonly port: number;
}
export interface Row {
    readonly local: string;
    readonly remote: string;
}
export declare function endpoint(address: string, port: number): string;
export declare function farEndIn(rows: readonly Row[], ends: Ends): boolean;
export declare function parseLsof(text: string): Row[];
export declare function parseProc(text: string, uid: number): Row[];
