// @ts-check
// Other skills import ground-ontology only through this file.
import { fileURLToPath } from "node:url";

export { boundTo } from "./ontology-bounds.mjs";
export { Code } from "./ontology-code.mjs";
export { CONTROL_ATTRIBUTE, checkFamilies, checkRegistry, checkRoutes, checkScreens, ontologyView, readRegistry, sourceIds, splitNewRules, touchedSince } from "./ontology-controls.mjs";
export { InputError, isRecord, readJson, realOrThrow, text } from "./ontology-input.mjs";
export { ONTOLOGY_LISTS, REGISTRY_LISTS, withParts } from "./ontology-parts.mjs";
export const SCHEMA_FILE = fileURLToPath(new URL("../assets/ontology.schema.json", import.meta.url));
