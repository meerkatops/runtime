export interface HeldLock {
    readonly path: string;
    release(): void;
}
export interface LockOptions {
    readonly waitMs?: number;
    readonly announce?: (line: string) => void;
}
export declare function takeLock(where: string, options?: LockOptions): Promise<HeldLock>;
export declare function withLock<T>(path: string, work: () => Promise<T>, options?: LockOptions): Promise<T>;
