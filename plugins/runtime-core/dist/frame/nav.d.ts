import type { RailIcon, RailSection } from "./sitemap.js";
export interface NavLink {
    readonly label: string;
    readonly href: string;
    readonly stale: boolean;
    readonly what?: string;
    readonly current: boolean;
}
export interface NavRow extends NavLink {
    readonly icon: RailIcon;
    readonly kids: readonly NavLink[];
}
export interface NavSection {
    readonly label: string;
    readonly heading: string | undefined;
    readonly rows: readonly NavRow[];
}
export declare function drawRail(rail: readonly RailSection[], current: string): readonly NavSection[];
