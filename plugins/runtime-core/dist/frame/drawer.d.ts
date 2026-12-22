import { type ReactNode } from "react";
export declare function Drawer(props: {
    readonly open: boolean;
    readonly title: string;
    readonly onClose: () => void;
    readonly children?: ReactNode;
}): React.JSX.Element | null;
