import type { ReactNode } from "react";
import type { RailSection } from "./sitemap.js";
export interface Crumb {
    readonly label: string;
    readonly href?: string;
}
export interface FrameProps {
    readonly rail: readonly RailSection[];
    readonly current: string;
    readonly title: string;
    readonly crumbs?: readonly Crumb[];
    readonly bell: {
        readonly count: number;
        readonly href?: string;
        readonly unreadable: readonly string[];
    };
    readonly side?: ReactNode;
    readonly account?: string;
    readonly collapsed?: boolean;
    readonly dev?: boolean;
    readonly width?: number;
    readonly children?: ReactNode;
}
export declare function Frame(props: FrameProps): React.JSX.Element;
