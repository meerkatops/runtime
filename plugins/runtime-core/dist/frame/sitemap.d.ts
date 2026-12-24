import type { NavEntry, NavGroup } from "../shell/contract.js";
export declare const DEFAULT_ORDER = 100;
export declare const DEFAULT_SECTION = "Pieces";
export interface RailPiece {
    readonly plugin: string;
    readonly status: "live" | "stale";
    readonly nav: readonly NavEntry[];
    readonly groups: readonly NavGroup[];
    readonly icons: Readonly<Record<string, string>>;
    readonly bundle: string;
    readonly tinted?: ReadonlySet<string>;
}
export interface RailItem {
    readonly plugin: string;
    readonly label: string;
    readonly href: string;
    readonly icon: RailIcon;
    readonly what?: string;
    readonly stale: boolean;
}
export type RailIcon = {
    readonly kind: "glyph";
    readonly name: string;
} | {
    readonly kind: "svg";
    readonly src: string;
    readonly tint?: true;
} | {
    readonly kind: "dot";
};
export interface RailGroup {
    readonly label: string | undefined;
    readonly icon: RailIcon | undefined;
    readonly route: string | undefined;
    readonly what: string | undefined;
    readonly items: readonly RailItem[];
}
export interface RailSection {
    readonly label: string;
    readonly groups: readonly RailGroup[];
}
export declare function iconAssetPath(plugin: string, bundle: string, path: string): string;
export declare function buildRail(pieces: readonly RailPiece[]): readonly RailSection[];
