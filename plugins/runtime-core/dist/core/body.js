import { Ajv2020 } from "./ajv.js";
import { refuse } from "./refusal.js";
export const DEFAULT_BODY_BYTES = 64 * 1024;
export const DEFAULT_BODY_MS = 5_000;
const tooLarge = (max) => refuse("body_too_large", `This request's body is over ${String(Math.floor(max / 1024))} KB.`, "Send a smaller body.", 413);
export function readBody(req, options = {}) {
    const max = options.maxBytes ?? DEFAULT_BODY_BYTES;
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > max)
        return Promise.reject(tooLarge(max));
    return new Promise((done, fail) => {
        const chunks = [];
        let size = 0;
        const finish = (err, body) => {
            clearTimeout(timer);
            req.off("data", onData).off("end", onEnd).off("error", onError).off("aborted", onAborted);
            if (err === undefined)
                done(body ?? Buffer.alloc(0));
            else {
                req.pause();
                fail(err);
            }
        };
        const onData = (chunk) => {
            size += chunk.length;
            if (size > max)
                finish(tooLarge(max));
            else
                chunks.push(chunk);
        };
        const onEnd = () => { finish(undefined, Buffer.concat(chunks)); };
        const onError = (err) => { finish(refuse("bad_body", `This request's body could not be read: ${err.message}.`, "Send the request again.")); };
        const onAborted = () => { finish(refuse("bad_body", "This request's sender closed it before its body arrived.", "Send the request again.")); };
        const timer = setTimeout(() => {
            finish(refuse("body_timed_out", `This request's body did not arrive within ${String(options.timeoutMs ?? DEFAULT_BODY_MS)} ms.`, "Send the whole body at once.", 408));
        }, options.timeoutMs ?? DEFAULT_BODY_MS);
        req.on("data", onData).on("end", onEnd).on("error", onError).on("aborted", onAborted);
    });
}
const ajv = new Ajv2020({ allErrors: false, strict: false });
const compiled = new WeakMap();
function validatorFor(schema) {
    let validate = compiled.get(schema);
    if (validate === undefined) {
        validate = ajv.compile(schema);
        compiled.set(schema, validate);
    }
    return validate;
}
export async function readJsonBody(req, schema, options = {}) {
    const text = (await readBody(req, options)).toString("utf8");
    const badBody = (field, detail, remedy) => {
        const own = options.explain?.(field);
        return refuse("bad_body", own?.[0] ?? detail, own?.[1] ?? remedy);
    };
    let value;
    try {
        value = JSON.parse(text);
    }
    catch {
        throw badBody("", "This request's body is not JSON.", "Send a JSON object.");
    }
    const validate = validatorFor(schema);
    if (!validate(value)) {
        const first = validate.errors?.[0];
        const missing = first?.params["missingProperty"];
        const field = typeof missing === "string" ? missing : (first?.instancePath ?? "").split("/")[1] ?? "";
        const where = first?.instancePath === "" || first === undefined ? "the body" : `the body's ${first.instancePath.slice(1).replace(/\//g, ".")}`;
        throw badBody(field, `This request's ${where} ${first?.message ?? "is not what this door takes"}.`, "Send the fields this door takes, and no others.");
    }
    return value;
}
//# sourceMappingURL=body.js.map