import { type ReactNode } from "react";
interface PickOption {
    readonly value: string;
    readonly label: string;
    readonly hint?: string;
}
interface PickSelectProps {
    readonly id: string;
    readonly value: string;
    readonly options: readonly PickOption[];
    readonly onPick: (value: string) => void;
    readonly labelId?: string;
    readonly "aria-label"?: string;
    readonly "data-agentic-control-id": string;
    readonly "data-agentic-control-value"?: string;
    readonly "data-agentic-option-id": string;
}
export declare const labelIdOf: (id: string) => string;
export declare function PickLabel(props: {
    readonly htmlFor: string;
    readonly title?: string | undefined;
    readonly children: ReactNode;
}): React.JSX.Element;
export declare function PickSelect(props: PickSelectProps): React.JSX.Element;
export {};
