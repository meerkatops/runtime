export interface Space {
    readonly key: string;
    readonly name: string;
}
export declare const sharesName: (spaces: readonly Space[], space: Space) => boolean;
export declare const labelOf: (spaces: readonly Space[], space: Space) => string;
export declare const Hinted: (props: {
    readonly name: string;
    readonly hint?: string | undefined;
}) => React.JSX.Element;
export declare const spaceOptions: (spaces: readonly Space[]) => readonly {
    readonly value: string;
    readonly label: string;
    readonly hint?: string;
}[];
