export interface ShellRoute {
    readonly path: string;
    readonly methods: readonly string[];
    readonly answers: string;
    readonly callers: string;
}
export declare const RESERVED_PATHS: readonly string[];
export declare const SHELL_ROUTES: readonly ShellRoute[];
