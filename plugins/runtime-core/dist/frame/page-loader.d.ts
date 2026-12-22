import { type PageModule } from "../shell/contract.js";
export interface BundleRef {
    readonly plugin: string;
    readonly bundle: string;
    readonly version: string;
}
export declare function bundleUrl(ref: BundleRef): string;
export declare function checkedModule(ref: BundleRef, mod: unknown): PageModule;
export declare function loadPageModule(ref: BundleRef): Promise<PageModule>;
