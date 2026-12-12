// @ts-check
// The exists check, item by item as the skill's SKILL.md lists it.
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { checkFamilies, checkRegistry, checkRoutes, checkScreens, hasPersonOnlyRule, ontologyView, readRegistry, sourceIds } from "./ontology-controls.mjs";
import { checkFieldsInHome } from "./ontology-fields.mjs";
import { homeSymbol } from "./ontology-code.mjs";
import { isRecord, records, strings, text } from "./ontology-input.mjs";
import { isSqlFile } from "./ontology-sql.mjs";

/** @typedef {import("./ontology-input.mjs").Finding} Finding */
/** @typedef {import("./ontology-input.mjs").Json} Json */
/** @typedef {import("./ontology-code.mjs").Code} Code */
/** @typedef {{ name: string, file: string, label: string, kind: "object" | "action", owner: string }} Named a name the ontology holds, in its home file, and the object type or action that holds it */
/** @typedef {{ object: string, symbol: string, line: number, fields: Set<string> }} Owned an object type at its own home: the symbol and line its home names */
/**
 * @typedef {object} Homes what the drift check holds a diff to
 * @property {Map<string, Owned[]>} objectFiles every object type homed in each file, each by its own home
 * @property {Owned[]} sqlTables the object types whose home is a SQL statement
 * @property {Set<string>} actionFiles each action's home file
 * @property {Set<string>} actionNames every action's id and symbol
 * @property {Set<string>} typeNames every object type's id, symbol and alias, and every interface's id
 */
/**
 * @typedef {object} Run one exists check's inputs and what its steps learn
 * @property {Json} onto @property {Set<string>} broken record paths whose shape failed, skipped here
 * @property {Code} code @property {Finding[]} out @property {Named[]} named @property {Homes} homes
 * @property {Map<string, Set<string>>} fieldsOf each object type's declared fields
 * @property {Map<string, string>} actionObject each action's object type
 * @property {Map<string, string>} systemOf each object type's system of record, when it names one
 * @property {Finding[]} unwatched what the drift check cannot watch, each listed and never counted as ok
 * @property {{ strict?: boolean }} options
 */

/** @param {Run} run @param {string} collection @returns {[Json, string][]} the records whose shape passed */
function sound(run, collection) {
  /** @type {[Json, string][]} */
  const kept = [];
  const list = run.onto[collection];
  (Array.isArray(list) ? list : []).forEach((record, i) => {
    if (isRecord(record) && !run.broken.has(`/${collection}/${i}`)) kept.push([record, `/${collection}/${i}`]);
  });
  return kept;
}

/** @param {Json[]} list @param {string} key @param {string} kind @param {string} collection @param {Finding[]} out */
function oneRecordEach(list, key, kind, collection, out) {
  /** @type {Map<string, number>} */
  const first = new Map();
  list.forEach((record, i) => {
    const id = text(record, key);
    const seen = first.get(id);
    if (seen === undefined) first.set(id, i);
    else out.push({ rule: "two-owners", at: `/${collection}/${i}`, message: `${kind} ${id} is declared twice (${collection} ${seen} and ${i}); one concept has one record` });
  });
}

/** @param {Run} run @param {string} ref ObjectType.field @returns {boolean} */
function isField(run, ref) {
  const [object = "", field = ""] = ref.split(".");
  return run.fieldsOf.get(object)?.has(field) === true;
}

/**
 * Each name a person uses (an id, a symbol or an alias) names one object type, and within a type one field.
 * @param {Run} run @param {[Json, string][]} objects
 */
function checkAliases(run, objects) {
  /** @type {Map<string, string>} */
  const names = new Map();
  for (const [object] of objects) for (const name of [text(object, "id"), text(object, "symbol")]) if (name !== "") names.set(name, text(object, "id"));
  for (const [object, at] of objects) {
    const id = text(object, "id");
    for (const alias of strings(object.aliases)) {
      const holder = names.get(alias);
      if (holder !== undefined && holder !== id) run.out.push({ rule: "alias", at: `${at}/aliases`, message: `alias ${alias} of ${id} already names ${holder}; one name names one concept` });
      else names.set(alias, id);
    }
    /** @type {Map<string, string>} */
    const fieldNames = new Map();
    for (const field of records(object.fields)) fieldNames.set(text(field, "name"), text(field, "name"));
    for (const field of records(object.fields)) {
      for (const alias of strings(field.aliases)) {
        const holder = fieldNames.get(alias);
        if (holder !== undefined && holder !== text(field, "name")) run.out.push({ rule: "alias", at: `${at}/fields`, message: `alias ${alias} of ${id}.${text(field, "name")} already names ${id}.${holder}; one name names one concept` });
        else fieldNames.set(alias, text(field, "name"));
      }
    }
    run.homes.typeNames.add(id).add(text(object, "symbol") || id);
    for (const alias of strings(object.aliases)) run.homes.typeNames.add(alias);
  }
}

/** @param {Run} run @param {Json} object @param {string} at @param {Map<string, string[]>} interfaces */
function checkImplements(run, object, at, interfaces) {
  const id = text(object, "id");
  const declared = new Set(records(object.fields).map((f) => text(f, "name")));
  for (const name of strings(object.implements)) {
    const fields = interfaces.get(name);
    if (fields === undefined) {
      run.out.push({ rule: "interface", at: `${at}/implements`, message: `object type ${id} implements ${name}, which is not a declared interface` });
      continue;
    }
    const missing = fields.filter((f) => !declared.has(f));
    if (missing.length > 0) run.out.push({ rule: "interface", at: `${at}/implements`, message: `object type ${id} implements ${name} but does not declare its field ${missing.join(", ")}` });
  }
}

/** The values a Sourced record's origin holds (rule 17). */
const ORIGINS = ["real", "synthetic"];

/** The interface Sourced, when declared, has the field origin, an enum of exactly real and synthetic. @param {Run} run @param {Json} face @param {string} at */
function checkSourced(run, face, at) {
  const origin = records(face.fields).find((f) => text(f, "name") === "origin");
  if (origin === undefined) {
    run.out.push({ rule: "sourced", at: `${at}/fields`, message: `interface Sourced declares no field origin; origin is an enum of exactly ${ORIGINS.join(" and ")} (rule 17)` });
    return;
  }
  const values = strings(origin.values);
  if (text(origin, "type") !== "enum" || values.length !== ORIGINS.length || !ORIGINS.every((v) => values.includes(v))) {
    const now = text(origin, "type") === "enum" ? `lists ${values.length === 0 ? "no values" : values.join(", ")}` : `is of type ${text(origin, "type") || "none"}`;
    run.out.push({ rule: "sourced", at: `${at}/fields`, message: `interface Sourced's field origin ${now}; it is an enum of exactly ${ORIGINS.join(" and ")} (rule 17)` });
  }
}

/** Each field's pattern compiles, and its example, when both are given, matches it. @param {Run} run @param {string} owner @param {Json} record @param {string} at */
function checkFormats(run, owner, record, at) {
  for (const field of records(record.fields)) {
    const [label, source, example] = [`${owner}.${text(field, "name")}`, text(field, "pattern"), field.example];
    if (source === "") continue;
    let pattern;
    try {
      pattern = new RegExp(source, "u");
    } catch (err) {
      run.out.push({ rule: "format", at: `${at}/fields`, message: `field ${label}'s pattern ${source} does not compile: ${err instanceof Error ? err.message : String(err)}` });
      continue;
    }
    if (typeof example === "string" && !pattern.test(example)) run.out.push({ rule: "format", at: `${at}/fields`, message: `field ${label}'s example "${example}" does not match its pattern ${source}` });
  }
}

/**
 * A home whose line does not name its symbol cannot be watched by that symbol: the drift check lists it.
 * @param {string} label @param {string} home @param {string} symbol @param {string} at @returns {Finding}
 */
const unwatchedHome = (label, home, symbol, at) => ({
  rule: "unwatched", at, message: `${label} is not watched for drift: its home ${home} does not name ${symbol}; give it a path#symbol home`,
});

/** @param {Run} run @returns {Record<string, number>} */
function checkObjects(run) {
  const owners = sound(run, "owners");
  oneRecordEach(owners.map(([r]) => r), "id", "owner", "owners", run.out);
  const ownerIds = new Set(owners.map(([r]) => text(r, "id")));
  const interfaceRecords = sound(run, "interfaces");
  oneRecordEach(interfaceRecords.map(([r]) => r), "id", "interface", "interfaces", run.out);
  const interfaces = new Map(interfaceRecords.map(([r]) => [text(r, "id"), records(r.fields).map((f) => text(f, "name"))]));
  for (const name of interfaces.keys()) run.homes.typeNames.add(name);
  for (const [face, at] of interfaceRecords) {
    if (text(face, "id") === "Sourced") checkSourced(run, face, at);
    checkFormats(run, text(face, "id"), face, at);
  }
  const objects = sound(run, "objects");
  if (records(run.onto.objects).length === 0) run.out.push({ rule: "exists", at: "/objects", message: "the ontology names no object type, so it does not exist yet" });
  oneRecordEach(objects.map(([r]) => r), "id", "object type", "objects", run.out);
  const firsts = objects.filter(([r], i) => objects.findIndex(([o]) => text(o, "id") === text(r, "id")) === i);
  checkAliases(run, firsts);
  /** @type {Map<string, string>} */
  const homeHolder = new Map();
  for (const [object, at] of firsts) {
    const id = text(object, "id");
    const symbol = homeSymbol(text(object, "home")) || text(object, "symbol") || id;
    const owner = text(object, "owner");
    if (!ownerIds.has(owner)) run.out.push({ rule: "owner", at: `${at}/owner`, message: `object type ${id}'s owner "${owner}" is not a declared owner` });
    if (text(object, "systemOfRecord") !== "") run.systemOf.set(id, text(object, "systemOfRecord"));
    const holder = homeHolder.get(text(object, "home"));
    if (holder !== undefined) run.out.push({ rule: "two-owners", at: `${at}/home`, message: `object types ${holder} and ${id} share the home ${text(object, "home")}` });
    homeHolder.set(text(object, "home"), id);
    const fields = records(object.fields).map((f) => text(f, "name"));
    if (new Set(fields).size !== fields.length) run.out.push({ rule: "two-owners", at: `${at}/fields`, message: `object type ${id} declares a field twice` });
    run.fieldsOf.set(id, new Set(fields));
    checkImplements(run, object, at, interfaces);
    checkFormats(run, id, object, at);
    const home = run.code.resolveHome(text(object, "home"), symbol, `object type ${id}`, `${at}/home`, run.out);
    if (home === null) continue;
    run.named.push({ name: symbol, file: home.file, label: `object type ${id}`, kind: "object", owner: id });
    /** @type {import("./ontology-exists.mjs").Owned} */
    const owned = { object: id, symbol, line: home.line, fields: new Set(fields) };
    run.homes.objectFiles.set(home.file, [...(run.homes.objectFiles.get(home.file) ?? []), owned]);
    if (isSqlFile(home.file)) run.homes.sqlTables.push(owned);
    if (!home.named) run.unwatched.push(unwatchedHome(`object type ${id}`, text(object, "home"), symbol, `${at}/home`));
    for (const field of checkFieldsInHome(run.code, object, at, home, run.out, run.unwatched)) run.named.push({ name: field, file: home.file, label: `field ${id}.${field}`, kind: "object", owner: id });
  }
  return { owners: owners.length, objects: objects.length, interfaces: interfaceRecords.length };
}

/** Every derivedFrom names declared fields other than the field itself. @param {Run} run */
function checkDerived(run) {
  for (const [object, at] of sound(run, "objects")) {
    for (const field of records(object.fields)) {
      const self = `${text(object, "id")}.${text(field, "name")}`;
      for (const ref of strings(field.derivedFrom)) {
        if (ref === self) run.out.push({ rule: "derived", at: `${at}/fields`, message: `field ${self} is derived from itself` });
        else if (!isField(run, ref)) run.out.push({ rule: "derived", at: `${at}/fields`, message: `field ${self} is derived from ${ref}, which is not a declared field` });
      }
    }
  }
}

/** @param {Run} run @returns {number} the links checked */
function checkLinks(run) {
  const links = sound(run, "links");
  oneRecordEach(links.map(([r]) => r), "id", "link", "links", run.out);
  /** @type {Map<string, string>} each name a link uses on a type, to the link that uses it */
  const used = new Map();
  for (const [link] of links) used.set(`${text(link, "from")}.${text(link, "id")}`, `the link ${text(link, "id")}`);
  for (const [link, at] of links) {
    const [id, from, to] = [text(link, "id"), text(link, "from"), text(link, "to")];
    for (const [end, type] of [["from", from], ["to", to]]) {
      if (!run.fieldsOf.has(type ?? "")) run.out.push({ rule: "link", at: `${at}/${end}`, message: `link ${id}'s ${end} "${type}" is not an object type` });
    }
    const via = text(link, "via");
    if (via !== "" && !isField(run, via)) run.out.push({ rule: "link", at: `${at}/via`, message: `link ${id} is held by ${via}, which is not a declared field` });
    else if (via !== "" && via.split(".")[0] !== from) run.out.push({ rule: "link", at: `${at}/via`, message: `link ${id} is held by ${via}, which is not a field of its from type ${from}` });
    if (text(link, "backedBy") === "foreign-key" && via === "") run.out.push({ rule: "link", at: `${at}/backedBy`, message: `link ${id} is backed by a foreign key but names no via field` });
    const inverse = text(link, "inverse");
    if (inverse === "") continue;
    const clash = run.fieldsOf.get(to)?.has(inverse) === true ? `the field ${to}.${inverse}` : used.get(`${to}.${inverse}`);
    if (clash !== undefined) run.out.push({ rule: "link", at: `${at}/inverse`, message: `link ${id}'s inverse ${inverse} on ${to} is already ${clash}; one name on a type names one thing` });
    else used.set(`${to}.${inverse}`, `the inverse of ${id}`);
  }
  return links.length;
}

/**
 * Each storage entry names fields of its own type for its key and scope, a declared link touching the type as its
 * parent, and a location no other entry holds.
 * @param {Run} run @returns {number} the storage entries checked
 */
function checkStorage(run) {
  /** @type {Map<string, string>} each location, to the object type that stores records there */
  const holder = new Map();
  const links = new Map(sound(run, "links").map(([l]) => [text(l, "id"), l]));
  let count = 0;
  for (const [object, at] of sound(run, "objects")) {
    const id = text(object, "id");
    records(object.storage).forEach((entry, i) => {
      count += 1;
      const where = `${at}/storage/${i}`;
      const location = text(entry, "location");
      const held = holder.get(location);
      if (held !== undefined && held !== id) run.out.push({ rule: "two-owners", at: `${where}/location`, message: `object types ${held} and ${id} both store records at ${location}; one location belongs to one type` });
      else if (held === id) run.out.push({ rule: "two-owners", at: `${where}/location`, message: `object type ${id} lists the location ${location} twice` });
      holder.set(location, id);
      const scope = isRecord(entry.scope) ? entry.scope : {};
      const named = [...strings(entry.key).map((f) => ["key", f]), ...["tenant", "owner"].map((k) => [`scope ${k}`, text(scope, k)]).filter(([, f]) => f !== "")];
      for (const [role, field] of named) {
        if (!isField(run, `${id}.${field}`)) run.out.push({ rule: "storage", at: where, message: `${id}'s storage at ${location} names ${field} as its ${role}, which is not a declared field of ${id}` });
      }
      const parent = text(entry, "parent");
      if (parent === "") return;
      const link = links.get(parent);
      if (link === undefined) run.out.push({ rule: "storage", at: `${where}/parent`, message: `${id}'s storage at ${location} is erased under ${parent}, which is not a declared link` });
      else if (text(link, "from") !== id && text(link, "to") !== id) run.out.push({ rule: "storage", at: `${where}/parent`, message: `${id}'s storage at ${location} is erased under ${parent}, a link that does not touch ${id}` });
    });
  }
  return count;
}

/** A view that reads no field says what it shows: "shows ...", "displays ..." or "placeholder". */
const SAYS_WHAT_IT_SHOWS = /\b(?:shows?|displays?|placeholder)\b/i;

/**
 * A view action writes none and reads at least one field, unless its description says what it shows (a placeholder
 * screen with no stored field yet); a change action, the default, writes at least one.
 * @param {Run} run @param {Json} action @param {string} at
 */
function checkActionKind(run, action, at) {
  const id = text(action, "id");
  const [reads, writes] = [strings(action.reads), strings(action.writes)];
  if (text(action, "kind") === "view") {
    if (writes.length > 0) run.out.push({ rule: "view-writes", at: `${at}/writes`, message: `action ${id} is a view but writes ${writes.join(", ")}; a view changes nothing, so make it a change action or empty its writes` });
    if (reads.length === 0 && !SAYS_WHAT_IT_SHOWS.test(text(action, "description"))) run.out.push({ rule: "view-reads", at: `${at}/reads`, message: `action ${id} is a view that reads nothing; a view names at least one field it reads, or its description says what it shows (a placeholder screen)` });
  } else if (writes.length === 0) {
    run.out.push({ rule: "change-writes", at: `${at}/writes`, message: `action ${id} is a change that writes nothing; name the fields it writes, or give it kind view` });
  }
}

/** @param {Run} run @param {Json} action @param {string} at */
function checkActionWrites(run, action, at) {
  const [id, object, system] = [text(action, "id"), text(action, "object"), text(action, "system")];
  for (const side of ["reads", "writes"]) {
    for (const ref of strings(action[side])) {
      if (!isField(run, ref)) run.out.push({ rule: "action", at: `${at}/${side}`, message: `action ${id} ${side} ${ref}, which is not a declared field` });
    }
  }
  for (const ref of strings(action.writes)) {
    const type = ref.split(".")[0] ?? "";
    const owner = run.systemOf.get(type);
    if (type === object || owner === undefined || owner === system) continue;
    const names = system === "" ? "names no system" : `names ${system}`;
    run.out.push({ rule: "system", at: `${at}/writes`, message: `action ${id} writes ${ref}, but ${type}'s system of record is ${owner} and the action ${names}` });
  }
  const ruleIds = records(action.rules).map((r) => text(r, "id"));
  for (const dup of new Set(ruleIds.filter((r, i) => ruleIds.indexOf(r) !== i))) {
    run.out.push({ rule: "rules", at: `${at}/rules`, message: `action ${id} declares its rule ${dup} twice; each rule is stated once` });
  }
}

/** A property of an action's inputs is typed when it names a type, an enum, a const or a $ref. */
const TYPED = ["type", "enum", "const", "$ref"];

/**
 * An action's inputs are a closed object schema: type object, additionalProperties false, every property typed, and
 * required naming its properties.
 * @param {Run} run @param {Json} action @param {string} at
 */
function checkInputs(run, action, at) {
  const inputs = action.inputs;
  if (!isRecord(inputs)) return;
  const id = text(action, "id");
  /** @param {string} why */
  const loose = (why) => run.out.push({ rule: "inputs", at: `${at}/inputs`, message: `action ${id}'s inputs ${why} (rule 3)` });
  if (inputs.type !== "object") loose(`are not type "object"; an action's arguments are one object`);
  if (inputs.additionalProperties !== false) loose("do not set additionalProperties to false; an argument nobody declared is refused");
  const properties = isRecord(inputs.properties) ? inputs.properties : {};
  for (const [name, property] of Object.entries(properties)) {
    if (!isRecord(property) || !TYPED.some((key) => Object.hasOwn(property, key))) loose(`leave the property ${name} untyped; give it a type, enum, const or $ref`);
  }
  for (const name of strings(inputs.required)) if (!Object.hasOwn(properties, name)) loose(`require ${name}, which is not one of their properties`);
}

/**
 * When the ontology declares modules (a list of at least one), every action names one of them; an action never names a module that is not declared.
 * @param {Run} run @param {Json} action @param {string} at @param {Set<string> | null} modules null when the ontology declares none
 */
function checkModule(run, action, at, modules) {
  const [id, module] = [text(action, "id"), text(action, "module")];
  if (module === "" && modules !== null) run.out.push({ rule: "module", at, message: `action ${id} names no module; the ontology declares modules, so every action names one (rule 3)` });
  else if (module !== "" && modules?.has(module) !== true) run.out.push({ rule: "module", at: `${at}/module`, message: `action ${id} names the module "${module}", which is not a declared module (rule 3)` });
}

/** @param {Run} run @returns {number} the actions checked */
function checkActions(run) {
  const actions = sound(run, "actions");
  oneRecordEach(actions.map(([r]) => r), "id", "action", "actions", run.out);
  const moduleRecords = records(run.onto.modules).length > 0 ? sound(run, "modules") : null;
  if (moduleRecords !== null) oneRecordEach(moduleRecords.map(([r]) => r), "id", "module", "modules", run.out);
  const modules = moduleRecords === null ? null : new Set(moduleRecords.map(([r]) => text(r, "id")));
  for (const [action, at] of actions) {
    const id = text(action, "id");
    if (run.actionObject.has(id)) continue;
    const symbol = homeSymbol(text(action, "home")) || text(action, "symbol") || id;
    const object = text(action, "object");
    run.actionObject.set(id, object);
    run.homes.actionNames.add(id).add(symbol);
    if (!run.fieldsOf.has(object)) run.out.push({ rule: "action", at: `${at}/object`, message: `action ${id} acts on "${object}", which is not an object type` });
    checkActionKind(run, action, at);
    checkActionWrites(run, action, at);
    checkInputs(run, action, at);
    checkModule(run, action, at, modules);
    const agent = text(action, "agent");
    if (hasPersonOnlyRule(action) && agent !== "" && agent !== "never") run.out.push({ rule: "agent", at: `${at}/agent`, message: `action ${id} carries the person-only rule, which means agent "never", but says agent "${agent}"; one of them is wrong (rule 15)` });
    const home = run.code.resolveHome(text(action, "home"), symbol, `action ${id}`, `${at}/home`, run.out);
    if (home === null) continue;
    run.named.push({ name: symbol, file: home.file, label: `action ${id}`, kind: "action", owner: id });
    run.homes.actionFiles.add(home.file);
    if (!home.named) run.unwatched.push(unwatchedHome(`action ${id}`, text(action, "home"), symbol, `${at}/home`));
  }
  return actions.length;
}

/** @param {Run} run @returns {Record<string, number>} */
function checkPatterns(run) {
  const patterns = sound(run, "patterns");
  oneRecordEach(patterns.map(([r]) => r), "id", "pattern", "patterns", run.out);
  const patternIds = new Set(patterns.map(([r]) => text(r, "id")));
  const implementations = sound(run, "implementations");
  oneRecordEach(implementations.map(([r]) => ({ key: `${text(r, "pattern")} in ${text(r, "subject")}` })), "key", "implementation", "implementations", run.out);
  for (const [impl, at] of implementations) {
    const subject = text(impl, "subject");
    const label = `implementation of ${text(impl, "pattern")} in ${subject}`;
    if (!patternIds.has(text(impl, "pattern"))) run.out.push({ rule: "pattern", at: `${at}/pattern`, message: `${label} names no declared pattern` });
    if (!run.fieldsOf.has(subject) && !run.actionObject.has(subject)) run.out.push({ rule: "pattern", at: `${at}/subject`, message: `${label}: ${subject} is neither an object type nor an action` });
    if (text(impl, "status") === "deviation" && text(impl, "reason") === "") run.out.push({ rule: "pattern", at: `${at}/reason`, message: `${label} is a deviation with no reason` });
    run.code.resolveHome(text(impl, "home"), "", label, `${at}/home`, run.out);
  }
  return { patterns: patterns.length, implementations: implementations.length };
}

/** @param {string} path @returns {string} */
function real(path) {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/**
 * Every registered control names a declared object type and an action on it, and every api control's route is in
 * the code; with an attribute set, the screens and the registry agree.
 * @param {Run} run @param {Json} defs @param {string} folder @returns {{ controls: number, credit: Record<string, number> | null }} credit is null when no attribute is set
 */
function checkControls(run, defs, folder) {
  const none = { controls: 0, credit: { literal: 0, byFamily: 0, byPattern: 0, byPassedProp: 0, none: 0 } };
  const settings = run.onto.controls;
  if (!isRecord(settings)) return none;
  const registryFile = resolve(folder, text(settings, "registry"));
  const registry = readRegistry(registryFile, defs, run.out);
  if (registry === null) return none;
  const { controls, carriers, families } = registry;
  checkRegistry(controls, { ...ontologyView(run.onto), fieldsOf: run.fieldsOf, actionObject: run.actionObject }, run.out);
  const skip = new Set([real(resolve(folder, "ontology.json")), real(registryFile)]);
  checkRoutes(controls, run.code, skip, run.out);
  const attribute = text(settings, "attribute");
  if (attribute === "") return { controls: controls.length, credit: null };
  const onScreens = sourceIds(run.code, attribute, skip, carriers);
  const credit = checkScreens(controls, onScreens, attribute, run.out, { strict: run.options.strict === true, families: checkFamilies(controls, families, onScreens, run.code, run.out) });
  return { controls: controls.length, credit };
}

/**
 * Runs the exists check on an ontology whose shape was validated.
 * @param {Json} onto @param {Set<string>} broken @param {Code} code @param {Json} defs @param {string} folder
 * @param {Finding[]} out @param {{ strict?: boolean }} [options] strict: a control credited only by a pattern is a finding
 * @returns {{ checked: Record<string, number | string>, named: Named[], homes: Homes, unwatched: Finding[] }}
 */
export function existsTest(onto, broken, code, defs, folder, out, options = {}) {
  /** @type {Run} */
  const run = {
    onto, broken, code, out, named: [], fieldsOf: new Map(), actionObject: new Map(), systemOf: new Map(), unwatched: [], options,
    homes: { objectFiles: new Map(), sqlTables: [], actionFiles: new Set(), actionNames: new Set(), typeNames: new Set() },
  };
  const objects = checkObjects(run);
  checkDerived(run);
  const links = checkLinks(run);
  const storage = checkStorage(run);
  const actions = checkActions(run);
  const patterns = checkPatterns(run);
  const { controls, credit } = checkControls(run, defs, folder);
  // With no controls.attribute this check never reads the screens; check-controls does, so say so rather than print zeros.
  const credits = credit === null ? { controlsOnScreens: "not checked here (no controls.attribute): run check-controls" } : { controlsLiteral: credit.literal, controlsByFamily: credit.byFamily, controlsByPattern: credit.byPattern, controlsByPassedProp: credit.byPassedProp, controlsNone: credit.none };
  return { checked: { ...objects, links, storage, actions, ...patterns, controls, ...credits }, named: run.named, homes: run.homes, unwatched: run.unwatched };
}
