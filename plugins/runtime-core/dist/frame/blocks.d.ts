import type { ReactNode } from "react";
export declare function EmptyState(props: {
    readonly title: string;
    readonly children?: ReactNode;
}): React.JSX.Element;
export type BannerSeverity = "info" | "warning" | "critical";
export declare function Banner(props: {
    readonly severity: BannerSeverity;
    readonly message: string;
    readonly remedy?: string;
}): React.JSX.Element;
export interface Column<Row> {
    readonly key: string;
    readonly heading: string;
    readonly cell: (row: Row) => ReactNode;
    readonly numeric?: boolean;
}
export declare function DataTable<Row>(props: {
    readonly columns: readonly Column<Row>[];
    readonly rows: readonly Row[];
    readonly rowKey: (row: Row) => string;
    readonly empty: string;
}): React.JSX.Element;
export interface Chip {
    readonly key: string;
    readonly label: string;
    readonly on: boolean;
}
export declare function FilterBar(props: {
    readonly chips: readonly Chip[];
    readonly onToggle: (key: string) => void;
    readonly label: string;
}): React.JSX.Element;
