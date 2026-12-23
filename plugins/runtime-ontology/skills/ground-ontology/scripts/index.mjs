// @ts-check
// ground-ontology's face for the skills that ship beside it: the code roots, the control reading and the input
// helpers runtime-agentic-controls' check-controls.mjs shares with the exists check.
import { fileURLToPath } from "node:url";

export { Code } from "./ontology-code.mjs";
export { CONTROL_ATTRIBUTE, checkFamilies, checkRegistry, checkRoutes, checkScreens, ontologyView, readRegistry, sourceIds } from "./ontology-controls.mjs";
export { InputError, isRecord, readJson, realOrThrow, text } from "./ontology-input.mjs";
export const SCHEMA_FILE = fileURLToPath(new URL("../assets/ontology.schema.json", import.meta.url));
