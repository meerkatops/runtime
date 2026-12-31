// @ts-check
// The exists check and runtime-agentic-controls' check-controls.mjs both read controls here, so a change reaches both.
import { execFileSync } from "node:child_process";
import { basename, dirname, isAbsolute, join, relative } from "node:path";
import { blockAt, placeOf } from "./ontology-code.mjs";
import { commentKind } from "./ontology-comments.mjs";
import { InputError, isRecord, readJson, records, strings, text, validate } from "./ontology-input.mjs";
import { ONTOLOGY_LISTS, REGISTRY_LISTS, isPartPath, withParts } from "./ontology-parts.mjs";
import { MAX_CONTROL_TEXT, templateFits } from "./ontology-template.mjs";
import { callArguments, valueLiterals, valueText } from "./ontology-values.mjs";

/** @typedef {import("./ontology-input.mjs").Finding} Finding */
/** @typedef {import("./ontology-input.mjs").Json} Json */
/** @typedef {import("./ontology-code.mjs").Code} Code */
/**
 * @typedef {object} OntologyView what a control is held to
 * @property {Map<string, Set<string>>} fieldsOf each object type's declared fields
 * @property {Map<string, string>} actionObject each action's object type
 * @property {Set<string>} [personOnly] the actions an agent may never run: agent "never", or its alias the person-only rule (rule 15)
 * @property {Map<string, Json>} [actions] each action's record, for what a control copies from it and needs of it
 */

/**
 * @typedef {object} ScreenIds what a screen's source carries
 * @property {Map<string, string[]>} ids literal control ids, each to its places
 * @property {Map<string, string[]>} patterns template literals set as the attribute, each to its places
 * @property {Map<string, string[]>} passed what a controlId prop was given, each to its places
 * @property {Map<string, Set<string>>} passedProps the prop names each passed value was given to
 * @property {Set<string>} receivers the controlId-like names some code sets the attribute from
 * @property {Map<string, Site[]>} sites where each template literal (a pattern) was read, for the family check
 */

/**
 * @typedef {object} Site one place a template literal was read as a control id
 * @property {string} file the file's full path @property {number} line 1-based @property {string} place as shown in findings
 * @property {string} [prop] the controlId prop it was given to, when it was a passed value
 */

/**
 * @typedef {object} Registry what a control registry holds
 * @property {Json[]} controls @property {Json[]} carriers calls that make a control id from a literal argument
 * @property {Json[]} families templates that name many ids from one place
 */

/**
 * @typedef {object} FamilyCredit what the families give the screen check
 * @property {Set<string>} credit the ids of the members a verified family puts on a screen
 * @property {Set<string>} exempt the places of the template literals a verified family declares: no pattern finding, no pattern credit
 */

export const CONTROL_ATTRIBUTE = "data-agentic-control-id";

/**
 * @param {string} file @param {Json} defs @param {Finding[]} out @param {Json} [registry] the document, its parts merged
 * @returns {Registry | null} the registry, or null when its shape fails
 */
export function readRegistry(file, defs, out, registry = readJson(file)) {
  /** @type {Finding[]} */
  const shapeFindings = [];
  validate(defs.controlRegistry, defs, registry, "", shapeFindings);
  if (isRecord(registry)) {
    records(registry.carriers).forEach((carrier, i) => {
      if (!Number.isInteger(carrier.arg) || /** @type {number} */ (carrier.arg) < 0) shapeFindings.push({ rule: "shape", at: `/carriers/${i}/arg`, message: "must be a whole number, 0 or more: the position of the id among the call's arguments" });
    });
  }
  for (const f of shapeFindings) out.push({ ...f, at: `registry${f.at}`, message: `control registry ${f.at || "/"}: ${f.message}` });
  if (shapeFindings.length > 0 || !isRecord(registry)) return null;
  return { controls: records(registry.controls), carriers: records(registry.carriers), families: records(registry.families) };
}

/**
 * Read leniently: the ontology's shape is not checked here.
 * @param {Json} onto @returns {OntologyView}
 */
export function ontologyView(onto) {
  /** @type {OntologyView} */
  const view = { fieldsOf: new Map(), actionObject: new Map(), personOnly: new Set(), actions: new Map() };
  for (const object of records(onto.objects)) view.fieldsOf.set(text(object, "id"), new Set(records(object.fields).map((f) => text(f, "name"))));
  for (const action of records(onto.actions)) {
    view.actionObject.set(text(action, "id"), text(action, "object"));
    if (view.actions?.has(text(action, "id")) === false) view.actions.set(text(action, "id"), action);
    if (isPersonOnly(action)) view.personOnly?.add(text(action, "id"));
  }
  return view;
}

/** @param {Json} action @returns {boolean} it carries the rule person-only, the alias of agent "never" */
export const hasPersonOnlyRule = (action) => records(action.rules).some((r) => text(r, "id") === "person-only");

/** @param {Json} action @returns {boolean} an agent may never run it: agent "never", or its alias the person-only rule (rule 15) */
export const isPersonOnly = (action) => text(action, "agent") === "never" || hasPersonOnlyRule(action);

/** @param {Json} control @param {Json} action @param {string} at @param {Finding[]} out */
function checkCopies(control, action, at, out) {
  for (const side of ["requires", "reads", "writes"]) {
    if (!Array.isArray(control[side])) continue;
    const [mine, theirs] = [new Set(strings(control[side])), new Set(strings(action[side]))];
    const extra = [...mine].filter((x) => !theirs.has(x));
    const missing = [...theirs].filter((x) => !mine.has(x));
    if (extra.length === 0 && missing.length === 0) continue;
    const diff = [extra.length > 0 ? `adds ${extra.join(", ")}` : "", missing.length > 0 ? `lacks ${missing.join(", ")}` : ""].filter(Boolean).join(" and ");
    out.push({ rule: "copy", at: `${at}/${side}`, control: text(control, "id"), message: `control ${text(control, "id")}'s ${side} differ from its action ${text(action, "id")}'s: it ${diff}; leave ${side} out and a reader takes them from the action (rule 4)` });
  }
}

/**
 * Rules 4 and 15.
 * @param {Json[]} controls @param {OntologyView} view @param {Finding[]} out
 */
export function checkRegistry(controls, view, out) {
  /** @type {Map<string, number>} */
  const first = new Map();
  controls.forEach((control, i) => {
    const [id, object, action] = [text(control, "id"), text(control, "object"), text(control, "action")];
    const at = `registry/controls/${i}`;
    const seen = first.get(id);
    if (seen === undefined) first.set(id, i);
    else out.push({ rule: "two-owners", at, message: `control ${id} is declared twice (controls ${seen} and ${i}); one concept has one record` });
    if (id.length > MAX_CONTROL_TEXT) out.push(overCap("control", `${at}/id`, "control id"));
    if (!view.fieldsOf.has(object)) out.push({ rule: "control", at: `${at}/object`, message: `control ${id} is registered against "${object}", which is not an object type` });
    const actsOn = view.actionObject.get(action);
    if (actsOn === undefined) out.push({ rule: "control", at: `${at}/action`, message: `control ${id} runs "${action}", which is not a declared action` });
    else if (actsOn !== object) out.push({ rule: "control", at: `${at}/action`, message: `control ${id} is registered against ${object}, but its action ${action} acts on ${actsOn}` });
    const kind = text(control, "kind");
    const record = view.actions?.get(action);
    if ((kind === "api" || kind === "tool") && view.personOnly?.has(action) === true) {
      out.push({ rule: "person-only", at: `${at}/kind`, control: id, message: `control ${id} is ${kind === "api" ? "an api" : "a tool"} control for ${action}, which is person-only: an agent surface must leave it out (rule 15)` });
    }
    if ((kind === "api" || kind === "tool") && record !== undefined && view.personOnly?.has(action) !== true && text(record, "agent") === "") {
      out.push({ rule: "agent-mark", at: `${at}/kind`, control: id, message: `control ${id} is ${kind === "api" ? "an api" : "a tool"} control for ${action}, which says no agent: a missing agent reads as never, so no agent is given it; mark the action agent "allowed", "propose" or "never" (rule 15)` });
    }
    if ((kind === "api" || kind === "tool") && record !== undefined && view.personOnly?.has(action) !== true && !isRecord(record.inputs)) {
      out.push({ rule: "inputs", at: `${at}/kind`, control: id, message: `control ${id} is ${kind === "api" ? "an api" : "a tool"} control for ${action}, which declares no inputs: give the action its inputs in ontology.json, the one home of its arguments (rule 4)` });
    }
    if (record !== undefined) checkCopies(control, record, at, out);
    for (const side of ["reads", "writes"]) {
      for (const ref of strings(control[side])) {
        const [type = "", field = "", extra] = ref.split(".");
        if (extra !== undefined || view.fieldsOf.get(type)?.has(field) !== true) {
          out.push({ rule: "control", at: `${at}/${side}`, message: `control ${id} ${side} ${ref}, which is not a declared ObjectType.field` });
        }
      }
    }
  });
}

/** Only code whose comments can be blanked is read as a screen, never prose; a test builds its own ids. */
const isScreenCode = (/** @type {string} */ path) => commentKind(path) !== null;
const TEST_CODE = /\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)(?:tests?|__tests__)\//i;
const CONTROL_PROP = /\b\w*[cC]ontrolId\b/g;

/** The fixed text a pattern must keep, below which it fits nearly any id. */
const MIN_FIXED_TEXT = 3;

/**
 * A controlId prop counts too: a child may use what its parent passes down whole or as a prefix.
 * @param {string} attribute @returns {{ setter: RegExp, prop: RegExp }}
 */
function setters(attribute) {
  return {
    setter: new RegExp(`${attribute.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']?\\s*([:=])(?![=>])\\s*`, "g"),
    prop: new RegExp(`\\b(\\w*[cC]ontrolId)["']?\\s*([:=])(?![=>])\\s*`, "g"),
  };
}

/** @param {string} name a function name, as a dotted path @returns {RegExp} a call of it: not a method of something else, not its definition */
function callOf(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\w$.])(?<!\\b(?:function|fn|def)\\s+)${escaped}\\s*\\(`, "g");
}

/**
 * The value on that line alone.
 * @param {string} rest @returns {string}
 */
function valueOf(rest) {
  const first = rest[0] ?? "";
  if (first === "{") {
    let depth = 0;
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === "{") depth++;
      else if (rest[i] === "}" && --depth === 0) return rest.slice(0, i + 1);
    }
    return rest;
  }
  if (first === '"' || first === "'" || first === "`") return rest.slice(0, rest.indexOf(first, 1) + 1 || rest.length);
  return /^[^\s,}>]*/.exec(rest)?.[0] ?? "";
}

/**
 * A pattern with too little fixed text would credit nearly any control.
 * @param {string} pattern @returns {{ fixed: string, wide: boolean }}
 */
export function patternWidth(pattern) {
  const parts = pattern.split(/\$\{[^}]*\}/);
  const fixed = parts.join("");
  return { fixed, wide: fixed.length < MIN_FIXED_TEXT || ((parts[0] ?? "") === "" && (parts[parts.length - 1] ?? "") === "") };
}

/**
 * @param {Code} code @param {string} attribute @param {Set<string>} skip files not to scan
 * @param {Json[]} [carriers] calls the registry declares as making an id: `{ function, arg }`, a literal at that position of a call of that function is an id
 * @returns {ScreenIds} each to its file:line places; passed holds what a controlId prop was given: it credits a
 * registered control only when some code sets the attribute from that prop, and is never itself an unregistered id
 */
export function sourceIds(code, attribute, skip, carriers = []) {
  /** @type {ScreenIds} */
  const found = { ids: new Map(), patterns: new Map(), passed: new Map(), passedProps: new Map(), receivers: new Set(), sites: new Map() };
  const forms = setters(attribute);
  const calls = carriers.map((carrier) => ({ arg: Number(carrier.arg), call: callOf(text(carrier, "function")) }));
  for (const file of code.files()) {
    const shown = code.show(file);
    if (skip.has(file) || !isScreenCode(shown) || TEST_CODE.test(shown)) continue;
    const lines = code.source(file) ?? [];
    lines.forEach((line, i) => {
      /** @type {string | undefined} */
      let placed;
      const here = () => (placed ??= placeOf(shown, lines, i + 1));
      /** @param {Map<string, string[]>} into @param {string} key */
      const note = (into, key) => into.set(key, [...(into.get(key) ?? []), here()]);
      /** @param {string} template @param {string} [prop] */
      const site = (template, prop) => found.sites.set(template, [...(found.sites.get(template) ?? []), { file, line: i + 1, place: here(), ...(prop === undefined ? {} : { prop }) }]);
      for (const { index = 0, 0: matched, 1: operator = "=" } of line.matchAll(forms.setter)) {
        for (const [prop] of valueOf(line.slice(index + matched.length)).matchAll(CONTROL_PROP)) found.receivers.add(prop);
        const value = valueLiterals(valueText(lines, i, index + matched.length, operator));
        for (const id of value.literals) note(found.ids, id);
        for (const template of value.templates) {
          note(found.patterns, template);
          site(template);
        }
      }
      for (const { index = 0, 0: matched, 1: prop = "", 2: operator = "=" } of line.matchAll(forms.prop)) {
        const value = valueLiterals(valueText(lines, i, index + matched.length, operator));
        for (const id of [...value.literals, ...value.templates]) {
          note(found.passed, id);
          found.passedProps.set(id, new Set([...(found.passedProps.get(id) ?? []), prop]));
        }
        for (const template of value.templates) site(template, prop);
      }
      for (const { call, arg } of calls) {
        for (const { index = 0, 0: matched } of line.matchAll(call)) {
          const value = valueLiterals(callArguments(lines, i, index + matched.length)[arg] ?? "");
          for (const id of value.literals) note(found.ids, id);
          for (const template of value.templates) {
            note(found.patterns, template);
            site(template);
          }
        }
      }
    });
  }
  return found;
}

/** @param {string} rule @param {string} at @param {string} what @returns {Finding} */
const overCap = (rule, at, what) => ({ rule, at, message: `${what} at ${at} is over the ${MAX_CONTROL_TEXT} character cap, so nothing is matched against it` });

/**
 * @param {ScreenIds} onScreens @param {string} id
 * @returns {boolean} a controlId prop was given this id, literally or by a narrow pattern that fits it, and some code sets the attribute from that prop
 */
const passedTo = (onScreens, id) => [...onScreens.passed.keys()].some((value) => {
  const received = [...(onScreens.passedProps.get(value) ?? [])].some((prop) => onScreens.receivers.has(prop));
  if (!received) return false;
  return value.includes("${") ? value.length <= MAX_CONTROL_TEXT && !patternWidth(value).wide && templateFits(value)(id) : value === id;
});

/**
 * A pattern too wide to mean anything credits nothing, or it would pass any control.
 * @param {Json[]} controls @param {ScreenIds} found
 * @param {string} attribute @param {Finding[]} out @param {{ strict?: boolean, families?: FamilyCredit }} [options]
 * @returns {{ literal: number, byFamily: number, byPattern: number, byPassedProp: number, none: number }} the screen controls each credit reached, the strongest credit each
 */
export function checkScreens(controls, found, attribute, out, options = {}) {
  const exempt = options.families?.exempt ?? new Set();
  const credited = options.families?.credit ?? new Set();
  /** @param {Map<string, string[]>} from @returns {Map<string, string[]>} without the places a verified family declares */
  const without = (from) => new Map([...from].map(([key, places]) => [key, places.filter((place) => !exempt.has(place))]).filter(([, places]) => places.length > 0));
  const onScreens = { ...found, patterns: without(found.patterns), passed: without(found.passed) };
  const registered = new Set(controls.map((c) => text(c, "id")));
  for (const [id, places] of onScreens.ids) {
    for (const where of places) {
      if (!registered.has(id)) out.push({ rule: "control", at: where, message: `screen control ${id} at ${where} is not registered` });
    }
  }
  const matchers = [];
  for (const [pattern, places] of onScreens.patterns) {
    if (pattern.length > MAX_CONTROL_TEXT) {
      for (const where of places) out.push(overCap("control", where, "screen control pattern"));
      continue;
    }
    const { fixed, wide } = patternWidth(pattern);
    if (wide) {
      for (const where of places) out.push({ rule: "control", at: where, message: `screen control pattern ${pattern} at ${where} is a pattern too wide to credit a control: its fixed text "${fixed}" is under ${MIN_FIXED_TEXT} characters or it has no fixed start or end` });
      continue;
    }
    const test = templateFits(pattern);
    matchers.push({ pattern, places, test });
    if (![...registered].some(test)) {
      for (const where of places) out.push({ rule: "control", at: where, message: `screen control pattern ${pattern} at ${where} matches no registered control` });
    }
  }
  for (const [value, places] of onScreens.passed) {
    if (!value.includes("${")) continue;
    if (value.length > MAX_CONTROL_TEXT) {
      for (const where of places) out.push(overCap("control", where, "controlId value"));
      continue;
    }
    if (!patternWidth(value).wide) continue;
    for (const where of places) out.push({ rule: "control", at: where, message: `controlId value ${value} at ${where} is a pattern too wide to credit a control: its fixed text "${patternWidth(value).fixed}" is under ${MIN_FIXED_TEXT} characters or it has no fixed start or end` });
  }
  const credit = { literal: 0, byFamily: 0, byPattern: 0, byPassedProp: 0, none: 0 };
  for (const control of controls) {
    const id = text(control, "id");
    if ((text(control, "kind") || "screen") !== "screen") continue;
    const by = matchers.find(({ test }) => test(id));
    if (onScreens.ids.has(id)) credit.literal++;
    else if (credited.has(id)) credit.byFamily++;
    else if (by !== undefined) {
      credit.byPattern++;
      if (options.strict === true) out.push({ rule: "control", at: by.places[0] ?? "registry/controls", message: `registered control ${id} is credited only by the pattern ${by.pattern} at ${by.places.join(", ")}: give it a literal ${attribute}="${id}"` });
    } else if (passedTo(onScreens, id)) credit.byPassedProp++;
    else {
      credit.none++;
      out.push({ rule: "control", at: "registry/controls", message: `registered control ${id} is on no screen: no ${attribute}="${id}" under the code root` });
    }
  }
  return credit;
}

const ROUTE_SURFACE = /^(?:[A-Z]+\s+)?(\/\S*)$/;

/**
 * A route is looked for where the screen check looks, so one in a comment or a test counts for nothing.
 * @param {Json[]} controls @param {Code} code @param {Set<string>} skip files not to scan @param {Finding[]} out
 */
export function checkRoutes(controls, code, skip, out) {
  const routes = controls.map((c, i) => ({ i, id: text(c, "id"), route: text(c, "kind") === "api" ? ROUTE_SURFACE.exec(text(c, "surface"))?.[1] ?? "" : "" })).filter((r) => r.route !== "");
  if (routes.length === 0) return;
  const unseen = new Set(routes.map((r) => r.route));
  for (const file of code.files()) {
    const shown = code.show(file);
    if (unseen.size === 0) break;
    if (skip.has(file) || !isScreenCode(shown) || TEST_CODE.test(shown)) continue;
    const body = (code.source(file) ?? []).join("\n");
    for (const route of unseen) if (['"', "'", "`"].some((q) => body.includes(`${q}${route}${q}`))) unseen.delete(route);
  }
  for (const { i, id, route } of routes) {
    if (unseen.has(route)) out.push({ rule: "route", at: `registry/controls/${i}/surface`, control: id, message: `api control ${id}'s route ${route} is in no code file: no string literal "${route}" under the code root` });
  }
}

/**
 * Only a verified family credits its members; the format is in runtime-agentic-controls' references/registry.md.
 * @param {Json[]} controls @param {Json[]} families @param {ScreenIds} onScreens @param {Code} code @param {Finding[]} out
 * @returns {FamilyCredit}
 */
export function checkFamilies(controls, families, onScreens, code, out) {
  /** @type {FamilyCredit} */
  const result = { credit: new Set(), exempt: new Set() };
  const ids = new Set(families.map((family) => text(family, "id")));
  controls.forEach((control, i) => {
    const named = text(control, "family");
    if (named !== "" && !ids.has(named)) out.push({ rule: "family", at: `registry/controls/${i}/family`, message: `control ${text(control, "id")} is in the family "${named}", which the registry's families do not declare` });
  });
  /** @type {Map<string, number>} */
  const first = new Map();
  families.forEach((family, i) => {
    const [id, template] = [text(family, "id"), text(family, "template")];
    const at = `registry/families/${i}`;
    const seen = first.get(id);
    if (seen === undefined) first.set(id, i);
    else out.push({ rule: "two-owners", at, message: `family ${id} is declared twice (families ${seen} and ${i}); one concept has one record` });
    const members = controls.filter((control) => text(control, "family") === id);
    if (members.length === 0) out.push({ rule: "family", at, message: `family ${id} has no member: no control names it in its family field` });
    if (template.length > MAX_CONTROL_TEXT) {
      out.push(overCap("family", `${at}/template`, `family ${id}'s template`));
      return;
    }
    const fits = templateFits(template);
    const fitting = members.filter((member) => {
      const fit = fits(text(member, "id"));
      if (!fit) out.push({ rule: "family", at, message: `control ${text(member, "id")} is a member of family ${id} but does not fit its template ${template}` });
      return fit;
    });
    const home = code.resolveHome(text(family, "home"), "", `family ${id}`, `${at}/home`, out);
    const table = code.resolveHome(text(family, "from"), "", `family ${id}`, `${at}/from`, out);
    if (home === null) return;
    const block = blockAt(code.source(home.file) ?? [], home.line);
    const here = (onScreens.sites.get(template) ?? []).filter((site) => site.file === home.file && site.line >= block.first && site.line <= block.last
      && (site.prop === undefined || onScreens.receivers.has(site.prop)));
    if (here.length === 0) {
      out.push({ rule: "family", at: `${at}/template`, message: `family ${id}'s template ${template} is not set as a control id at its home ${text(family, "home")}` });
      return;
    }
    if (table === null) return;
    for (const site of here) result.exempt.add(site.place);
    for (const member of fitting) result.credit.add(text(member, "id"));
  });
  return result;
}

/** On a control that was there before, these rules warn; they fail only on one a change adds or touches. */
export const NEW_RULES = new Set(["copy", "inputs", "person-only", "route", "agent-mark"]);

/** Git, run from the repository the caller named, never from a folder the ontology names, and never on a bare repository it discovers. */
const GIT = (/** @type {string} */ repo, /** @type {string[]} */ args) => execFileSync("git", ["-c", "safe.bareRepository=explicit", ...args], { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 << 20 });

/**
 * @param {string} base a git ref @param {string} repo the folder named on the command line @param {string} ontologyFile @param {string} registryFile
 * @returns {Set<string>}
 */
export function touchedSince(base, repo, ontologyFile, registryFile) {
  /** @type {string} */
  let top;
  try {
    top = GIT(repo, ["rev-parse", "--show-toplevel"]).trim();
    GIT(repo, ["rev-parse", "--verify", "--quiet", `${base}^{commit}`]);
  } catch {
    throw new InputError(`--base ${base} is not a commit in the repository holding ${repo}`);
  }
  /** @param {string} file @returns {Json | null} the file as it stood at base, or null when it did not exist there */
  const atBase = (file) => {
    const path = relative(top, file);
    if (path === "" || path.startsWith("..") || isAbsolute(path)) throw new InputError(`${file} is outside the repository at ${top}`);
    try {
      return JSON.parse(GIT(top, ["show", `${base}:${path.split("\\").join("/")}`]));
    } catch {
      return null;
    }
  };
  /** @param {string} folder @param {string} name @returns {string[]} the parts under folder at base, absolute */
  const partsAtBase = (folder, name) => {
    const inside = relative(top, folder);
    const listed = GIT(top, ["ls-tree", "-r", "-z", "--name-only", base, ...(inside === "" ? [] : ["--", inside.split("\\").join("/")])]);
    return listed.split("\0").filter((path) => path !== "" && isPartPath(relative(inside, path), name)).map((path) => join(top, path)).sort();
  };
  /** @param {string} file the root file @param {string} partName @param {string[]} lists @param {boolean} fromBase @returns {unknown} root plus parts */
  const whole = (file, partName, lists, fromBase) => {
    const how = { folder: dirname(file), rootName: basename(file), partName, lists };
    if (fromBase) return withParts(atBase(file), { ...how, read: atBase, files: partsAtBase(how.folder, partName) }).whole;
    return withParts(readJson(file), { ...how, read: readJson }).whole;
  };
  /** @param {unknown} doc @param {string} key */
  const byId = (doc, key) => new Map(records(isRecord(doc) ? doc[key] : []).map((r) => [text(r, "id"), JSON.stringify(r)]));
  const [actionsWere, actionsAre] = [byId(whole(ontologyFile, "ontology.part.json", ONTOLOGY_LISTS, true), "actions"), byId(whole(ontologyFile, "ontology.part.json", ONTOLOGY_LISTS, false), "actions")];
  const registryNow = whole(registryFile, "control-registry.part.json", REGISTRY_LISTS, false);
  const controlsWere = byId(whole(registryFile, "control-registry.part.json", REGISTRY_LISTS, true), "controls");
  const touched = new Set();
  for (const control of records((/** @type {any} */ (registryNow) ?? {}).controls)) {
    const [id, action] = [text(control, "id"), text(control, "action")];
    if (controlsWere.get(id) !== JSON.stringify(control) || actionsWere.get(action) !== actionsAre.get(action)) touched.add(id);
  }
  return touched;
}

/**
 * With no base (touched null), every new-rule finding only warns.
 * @param {Finding[]} findings @param {Set<string> | null} touched @returns {{ failing: Finding[], warnings: Finding[] }}
 */
export function splitNewRules(findings, touched) {
  /** @type {{ failing: Finding[], warnings: Finding[] }} */
  const split = { failing: [], warnings: [] };
  for (const f of findings) {
    const warns = NEW_RULES.has(f.rule) && f.control !== undefined && touched?.has(f.control) !== true;
    if (warns) split.warnings.push({ ...f, warning: true });
    else split.failing.push(f);
  }
  return split;
}
