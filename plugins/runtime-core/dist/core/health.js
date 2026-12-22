import { Ajv2020 } from "./ajv.js";
export const HEALTH_STATES = ["starting", "ok", "degraded", "down"];
export const HEALTH_SCHEMA = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://meerkatops.com/schemas/plugin-health.json",
    type: "object",
    required: ["version", "state", "lastError"],
    properties: {
        version: { type: "string", minLength: 1 },
        state: { enum: [...HEALTH_STATES] },
        lastError: {
            oneOf: [
                { type: "null" },
                {
                    type: "object",
                    required: ["code", "detail", "at"],
                    properties: {
                        code: { type: "string", minLength: 1 },
                        detail: { type: "string" },
                        at: { type: "string", format: "date-time", pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d+)?Z$" },
                    },
                    additionalProperties: false,
                },
            ],
        },
    },
    additionalProperties: true,
};
let validate;
export function healthFaults(answer) {
    validate ??= new Ajv2020({ allErrors: true, strict: false }).compile(HEALTH_SCHEMA);
    if (validate(answer))
        return [];
    return (validate.errors ?? []).map((e) => `${e.instancePath === "" ? "/" : e.instancePath} ${e.message ?? "is wrong"}`);
}
export async function answerHealth(readOwnState, options) {
    const { version, limitMs, now = () => new Date() } = options;
    const failed = (code, detail) => ({ version, state: "down", lastError: { code, detail, at: now().toISOString() } });
    let timer;
    const timedOut = new Promise((resolve) => {
        timer = setTimeout(() => resolve(failed("health_timeout", `own state not read within ${limitMs} ms`)), limitMs);
    });
    const read = (async () => {
        try {
            const { state, lastError } = await readOwnState();
            return { version, state, lastError };
        }
        catch (error) {
            return failed("health_read_failed", error instanceof Error ? error.message : "state could not be read");
        }
    })();
    try {
        return await Promise.race([read, timedOut]);
    }
    finally {
        clearTimeout(timer);
    }
}
//# sourceMappingURL=health.js.map