import type { RailIcon, RailSection } from "./sitemap.js";
type Kid = readonly [key: string, label: string];
type Entry = readonly [key: string, label: string, symbol: string, kids?: readonly Kid[]];
export declare const NAV: readonly (readonly Entry[])[];
export interface NavLink {
    readonly label: string;
    readonly href: string;
    readonly stale: boolean;
    readonly what?: string;
    readonly current: boolean;
}
export interface NavRow extends NavLink {
    readonly key: string;
    readonly icon: RailIcon;
    readonly kids: readonly NavLink[];
}
export interface NavGroup {
    readonly dev: boolean;
    readonly rows: readonly NavRow[];
}
export declare function placeNav(rail: readonly RailSection[], current: string): readonly NavGroup[];
export {};
