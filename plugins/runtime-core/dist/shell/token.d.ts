export declare const SHELL_TOKEN_HEADER = "x-runtime-shell-token";
export declare function shellTokenPath(port?: number): string;
export declare function readShellToken(port?: number): string | undefined;
export declare function tokensEqual(given: unknown, token: string | undefined): boolean;
export declare function shellTokenMatches(given: unknown): Promise<boolean>;
export declare function writeShellToken(port: number): string;
export declare function forgetShellToken(port: number, token: string): void;
