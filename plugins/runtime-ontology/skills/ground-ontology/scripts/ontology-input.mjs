// @ts-check
import { readFileSync, realpathSync, statSync } from "node:fs";

const MAX_FILE_BYTES = 4 * 1024 * 1024;

/** @typedef {{ rule: string, at: string, message: string, control?: string, warning?: boolean }} Finding */
/** @typedef {Record<string, unknown>} Json */

export class InputError extends Error {
  code = "E_ONTOLOGY_INPUT";
  /** @param {string} message @param {ErrorOptions} [options] */
  constructor(message, options) {
    super(message, options);
    this.name = "InputError";
  }
}

/** @param {unknown} value @returns {value is Json} */
export const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** @param {unknown} value @returns {Json[]} */
export const records = (value) => (Array.isArray(value) ? value.filter(isRecord) : []);

/** @param {unknown} value @returns {string[]} */
export const strings = (value) => (Array.isArray(value) ? value.filter((v) => typeof v === "string") : []);

/** @param {Json} record @param {string} key @returns {string} */
export const text = (record, key) => {
  const value = record[key];
  return typeof value === "string" ? value : "";
};

/** @param {string} path @returns {string} */
export function readCapped(path) {
  const size = statSync(path).size;
  if (size > MAX_FILE_BYTES) throw new InputError(`${path} is ${size} bytes, over the ${MAX_FILE_BYTES} byte cap`);
  return readFileSync(path, "utf8");
}

/** @param {string} path @param {string} what what the path is, for the error @returns {string} the real path */
export function realOrThrow(path, what) {
  try {
    return realpathSync(path);
  } catch (err) {
    throw new InputError(`${what} ${path} cannot be read`, { cause: err });
  }
}

/** @param {string} path @returns {unknown} */
export function readJson(path) {
  let raw;
  try {
    raw = readCapped(path);
  } catch (err) {
    if (err instanceof InputError) throw err;
    throw new InputError(`cannot read ${path}`, { cause: err });
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new InputError(`${path} is not valid JSON`, { cause: err });
  }
}

/**
 * Only the JSON Schema subset ontology.schema.json uses, so the schema stays the one home of the shape.
 * @param {unknown} schema @param {Json} defs @param {unknown} value @param {string} at @param {Finding[]} out
 */
export function validate(schema, defs, value, at, out) {
  if (!isRecord(schema)) return;
  const ref = schema.$ref;
  if (typeof ref === "string") {
    validate(defs[ref.replace("#/$defs/", "")], defs, value, at, out);
    return;
  }
  const shape = (/** @type {string} */ message) => out.push({ rule: "shape", at, message });
  // Where a schema lists types, the one the value has is checked, else the first.
  const type = Array.isArray(schema.type) ? (schema.type.find((t) => t === (isRecord(value) ? "object" : typeof value)) ?? schema.type[0]) : schema.type;
  switch (type) {
    case "object": {
      if (!isRecord(value)) return shape("must be an object");
      const properties = isRecord(schema.properties) ? schema.properties : {};
      for (const key of strings(schema.required)) if (!(key in value)) shape(`is missing "${key}"`);
      if (typeof schema.minProperties === "number" && Object.keys(value).length < schema.minProperties) shape(`needs at least ${schema.minProperties} entry`);
      for (const [key, child] of Object.entries(value)) {
        if (schema.propertyNames !== undefined) validate(schema.propertyNames, defs, key, `${at}/${key}`, out);
        if (key in properties) validate(properties[key], defs, child, `${at}/${key}`, out);
        else if (schema.additionalProperties === false) out.push({ rule: "shape", at: `${at}/${key}`, message: "is not a field the schema knows" });
        else if (isRecord(schema.additionalProperties)) validate(schema.additionalProperties, defs, child, `${at}/${key}`, out);
      }
      return;
    }
    case "boolean":
      if (typeof value !== "boolean") shape("must be true or false");
      return;
    case "array": {
      if (!Array.isArray(value)) return shape("must be an array");
      if (typeof schema.minItems === "number" && value.length < schema.minItems) shape(`needs at least ${schema.minItems} item`);
      value.forEach((item, i) => validate(schema.items, defs, item, `${at}/${i}`, out));
      return;
    }
    case "string": {
      if (typeof value !== "string") return shape("must be a string");
      const allowed = strings(schema.enum);
      if (allowed.length > 0 && !allowed.includes(value)) shape(`is "${value}", not one of ${allowed.join(", ")}`);
      if (typeof schema.pattern === "string" && !new RegExp(schema.pattern, "u").test(value)) shape(`"${value}" does not match ${schema.pattern}`);
      return;
    }
    default:
      return;
  }
}
