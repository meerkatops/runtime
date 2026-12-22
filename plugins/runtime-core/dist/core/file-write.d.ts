export interface WriteOptions {
    readonly mode?: number;
}
export declare function readFileNoFollow(path: string): string | undefined;
export declare function readJsonObject(path: string): Record<string, unknown>;
export declare function writeWhole(path: string, data: string, options?: WriteOptions): void;
export declare function removeFile(path: string): void;
export declare function updateJsonArray(path: string, update: (current: unknown[]) => unknown[], options?: WriteOptions): Promise<unknown[]>;
export declare function updateJsonObject(path: string, update: (current: Record<string, unknown>) => Record<string, unknown>, options?: WriteOptions): Promise<Record<string, unknown>>;
