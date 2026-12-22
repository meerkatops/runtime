export interface PortHolder {
    readonly pid: number;
    readonly command: string;
}
export declare function commandOf(pid: number): string | undefined;
export declare function portHolder(port: number): PortHolder | undefined;
