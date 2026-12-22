export { SHARED_GLOBAL, SHARED_MODULES } from "../page-bundle/index.js";
export declare const PAGE_CONTRACT = "1.6";
export declare const PAGE_PROPS: readonly string[];
export interface NavEntry {
    readonly label: string;
    readonly route: string;
    readonly icon: string;
    readonly section?: string;
    readonly group?: string;
    readonly order?: number;
    readonly what?: string;
    readonly collapsesRail?: boolean;
}
export interface NavGroup {
    readonly label: string;
    readonly section?: string;
    readonly icon?: string;
    readonly route?: string;
    readonly what?: string;
    readonly order?: number;
}
export interface Picker {
    readonly key: string;
    readonly heading: string;
    readonly none: string;
    readonly options: string;
    readonly create?: boolean;
    readonly close?: boolean;
    readonly what?: string;
}
export interface ShellManifest {
    readonly plugin: string;
    readonly version: string;
    readonly contractVersion: string;
    readonly nav: readonly NavEntry[];
    readonly groups?: readonly NavGroup[];
    readonly icons?: Readonly<Record<string, string>>;
    readonly pickers?: readonly Picker[];
    readonly bell?: string;
    readonly settings?: string;
    readonly routes: readonly string[];
    readonly bundle: string;
    readonly api?: string;
}
export interface PageProps {
    readonly slug: readonly string[];
    readonly workspaceId: string;
    readonly apiBase: string;
    readonly workspace?: {
        readonly key: string;
        readonly name: string;
    };
    readonly projects?: readonly string[];
    readonly picks?: Readonly<Record<string, string>>;
}
export interface BellItem {
    readonly build: string;
    readonly kind: "question" | "failure";
    readonly text: string;
    readonly href: string;
}
export interface PageModule {
    readonly pages: Readonly<Record<string, (props: PageProps) => unknown>>;
}
export interface ContractVersion {
    readonly major: number;
    readonly minor: number;
}
export declare function parseContract(version: unknown): ContractVersion | undefined;
export declare function agreementFit(piece: string, shell?: string): "ok" | "piece_older" | "piece_newer";
