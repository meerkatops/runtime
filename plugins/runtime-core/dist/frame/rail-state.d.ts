import { type ReactNode } from "react";
export declare function FrameShell(props: {
    readonly collapsed: boolean;
    readonly dev: boolean;
    readonly width: number;
    readonly children: ReactNode;
}): React.JSX.Element;
export declare function CollapseButton(props: {
    readonly expand: ReactNode;
    readonly collapse: ReactNode;
}): React.JSX.Element;
export declare function DevButton(props: {
    readonly icon: ReactNode;
}): React.JSX.Element;
export declare function MenuButton(props: {
    readonly icon: ReactNode;
}): React.JSX.Element;
export declare function RailParent(props: {
    readonly label: string;
    readonly current: boolean;
    readonly row: ReactNode;
    readonly fold: ReactNode;
    readonly children: ReactNode;
}): React.JSX.Element;
export declare function ThemeButton(props: {
    readonly light: ReactNode;
    readonly dark: ReactNode;
}): React.JSX.Element;
