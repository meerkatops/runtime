export declare const HEALTH_STATES: readonly ["starting", "ok", "degraded", "down"];
export type HealthState = (typeof HEALTH_STATES)[number];
export interface HealthError {
    readonly code: string;
    readonly detail: string;
    readonly at: string;
}
export interface PluginHealth {
    readonly version: string;
    readonly state: HealthState;
    readonly lastError: HealthError | null;
}
export declare const HEALTH_SCHEMA: {
    readonly $schema: "https://json-schema.org/draft/2020-12/schema";
    readonly $id: "https://meerkatops.com/schemas/plugin-health.json";
    readonly type: "object";
    readonly required: readonly ["version", "state", "lastError"];
    readonly properties: {
        readonly version: {
            readonly type: "string";
            readonly minLength: 1;
        };
        readonly state: {
            readonly enum: readonly ["starting", "ok", "degraded", "down"];
        };
        readonly lastError: {
            readonly oneOf: readonly [{
                readonly type: "null";
            }, {
                readonly type: "object";
                readonly required: readonly ["code", "detail", "at"];
                readonly properties: {
                    readonly code: {
                        readonly type: "string";
                        readonly minLength: 1;
                    };
                    readonly detail: {
                        readonly type: "string";
                    };
                    readonly at: {
                        readonly type: "string";
                        readonly format: "date-time";
                        readonly pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d+)?Z$";
                    };
                };
                readonly additionalProperties: false;
            }];
        };
    };
    readonly additionalProperties: true;
};
export declare function healthFaults(answer: unknown): string[];
export interface HealthSnapshot {
    readonly state: HealthState;
    readonly lastError: HealthError | null;
}
export interface HealthAnswerOptions {
    readonly version: string;
    readonly limitMs: number;
    readonly now?: () => Date;
}
export declare function answerHealth(readOwnState: () => HealthSnapshot | Promise<HealthSnapshot>, options: HealthAnswerOptions): Promise<PluginHealth>;
