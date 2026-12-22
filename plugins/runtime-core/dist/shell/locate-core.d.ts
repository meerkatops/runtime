import type { CoreRootAnswer } from "./core-root.mjs";
export type LocatedCore = CoreRootAnswer;
export declare function locateCore(options?: {
    readonly expected?: string;
}): Promise<LocatedCore>;
export declare const isNotInstalled: (err: unknown) => boolean;
export declare function ownCoreRoot(): string;
export declare function ownCoreVersion(): string;
