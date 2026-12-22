import type { PageProps } from "../shell/contract.js";
import { type BundleRef } from "./page-loader.js";
export interface PieceViewProps {
    readonly bundle: BundleRef;
    readonly route: string;
    readonly props: PageProps;
}
export declare function PieceView(props: PieceViewProps): React.JSX.Element;
