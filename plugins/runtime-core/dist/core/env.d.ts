export declare const DEFAULT_SHELL_PORT = 7747;
export declare const CHILD_ENV_ALLOW: readonly string[];
export declare function envValue(name: string): string | undefined;
export declare function shellPortSetting(): number;
export declare function childEnv(extra?: Readonly<Record<string, string>>): Record<string, string>;
