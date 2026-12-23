import { type ReactNode } from "react";
export declare const Caret: import("react").Context<ReactNode>;
export declare function UiProvider(props: {
    readonly nonce: string | undefined;
    readonly caret: ReactNode;
    readonly children: ReactNode;
}): React.JSX.Element;
export declare function FirstPaintStyle(props: {
    readonly nonce: string | undefined;
    readonly css: string | undefined;
}): React.JSX.Element | null;
