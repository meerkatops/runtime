# Migration notes

## Inputs, modules, agent, Sourced and formats (0.5.0)

- New, optional, on an action: `inputs` (its arguments, a strict JSON Schema object), `module` (one of a new top-level `modules` list) and `agent` (`allowed`, the default, `propose` or `never`). The `person-only` precondition still works and reads as `agent: "never"`.
- New, optional, on a field: `pattern` and `example`; the exists check refuses an example its pattern does not match.
- The starter adds the interface `Sourced` (`origin`: `real` or `synthetic`); rule 17 says which types implement it.
- Rule 15 widens: erasing or deleting and approving or granting access join spending as `agent: "never"`.
- Breaking: an `api` or `tool` control whose action has no `inputs` fails, and a control's `requires`, `reads` or `writes` that differs from its action's fails. Fix: add the action's `inputs`; delete the copied lists from each control, or make them equal the action's.
- New: an `api` control whose surface is a path fails when no code file holds that path as a string literal; give a prefixed or built route a route constant.
- Warning period: none.

## Candidates fail in CI (0.4.1)

- New: `check.mjs --settle` fails on any drift candidate; `checks.md` puts it in the CI command. Without the flag a candidate still exits 0.
- `checks.md` adds Recovering a product that drifted: the data-side test first, then storage, then the domain pass.
- Warning period: none for the flag. A CI that adopts it fails on each new source file not yet added or ignored, which is the point.

## Storage on object types (0.4.0)

- New, optional: an object type may carry `storage`, each place its records are stored, with its key, its tenant and owner scope, the link it is erased under and its retention (`shapes.md`). The exists check refuses a key or scope that is not the type's field, a parent that is not a link touching the type, and one location held twice.
- `ignored` may also name a table or bucket prefix that holds no person or tenant data.
- Rule 7 now says where a type is stored is recorded on it, and rule 16 flags stored data no type maps; `checks.md` adds the data side, the product's own test that every table and prefix is mapped.
- Warning period: none. An ontology with no `storage` passes as before.

## Docs skipped, tooling never a candidate (0.3.1)

- The exists summary no longer prints zero screen counts when `controls.attribute` is unset: it says the screens were not checked there, and check-controls checks them.
- No folder named `docs` is scanned for screens, moved homes or SQL alters: mockups and design artifacts under it were reported as unregistered controls.
- A new script, config or document is never a candidate; a new source file still is.
- Drift on a branch that merged its landing branch in diffs from the merge base, so merged-in code is not reported as the change's.
- The checks are installed in the repository and run in its CI from the first commit; a check that cannot run fails the build.

## Control ids may hold dots (0.3.0)

- Old form: a control's `id` was held to the schema's `id` pattern, `^[A-Za-z_$][A-Za-z0-9_$-]*$`, so a registry whose shipped screens carry dotted ids (`rail.toggle`) failed its shape on every control and the controls were never checked further.
- New form: a control's `id` is held to `controlId`, `^[A-Za-z_$][A-Za-z0-9_$-]*(\.[A-Za-z0-9_$-]+)*$`: an id, or ids joined by single dots as segment separators, with no leading, trailing or doubled dot. Every other id (object types, actions, links, families, rules) keeps the `id` pattern.
- Warning period: none. The change only widens what passes; a registry that passed before passes the same.

## Comments are not screens (toolbox 0.10.48)

- Old form: the control reading took a comment for code, so a control whose attribute, `controlId` prop, carrier call or family template survived only in a comment still counted as on a screen, and a dead control passed.
- New form: before any id is read, the comments of a screen file are blanked (line, block and JSX comments in TypeScript, JavaScript, Rust, Swift, Kotlin and Java; `#` comments in Python; `<!-- -->` in HTML, Vue and Svelte), keeping every line number. A `//` or `/*` inside a string or a template literal is text, so a URL in either is still read. A quote that is not a string (an apostrophe in JSX text, a regex literal) leaves a comment later on that line read as code, as before.
- Warning period: none. A registry whose controls were credited only by a comment now reports each as on no screen, and each such finding was a dead control that passed.

## Conditionals, carriers and families (toolbox 0.10.47)

- Old form: a control id a screen sets with a conditional (`open ? "a" : "b"`) was not read; an id made by a function call was not read; an id built from a template whose fixed text is under three characters could not be credited at all, so a product that builds ids from a table had its controls reported on no screen.
- New form: each string literal branch of a conditional attribute or `controlId` value is a literal id (a template branch is a pattern); the registry may carry `carriers: [{ function, arg }]`, and a literal at that argument of a call is a literal id; the registry may carry `families: [{ id, template, home, from }]` with a `family` field on each member control, and a verified family credits its members through its template at its home (counted as `byFamily`, or `controlsByFamily` in check.mjs). A family has four findings: its template is not at its home, a member does not fit the template, it has no member, and a control names a family nothing declares. A template outside a family is held to the same width rule as before.
- Warning period: none. The change is additive: a registry with none of the new fields reads as before, except that a conditional's literal branches now count as ids (so an unregistered branch is a finding, and a registered one is credited) and `checked` gains a `byFamily` count.

## The drift check watches every type, lists what it cannot, and reads SQL (toolbox 0.10.43)

- Old form: drift watched only the last object type homed in a file, and only when its id equalled its code symbol, and reported ok for the rest; any edit to `ontology.json` in a diff silenced the whole check; a `path#symbol` home in a SQL file landed on the first comment naming the table; an enum whose type was imported was read as the import path; the summary had no `unwatched` count.
- New form: every type homed in a file is watched by its own home's symbol; a name the check cannot watch is a `"rule": "unwatched"` line (exit 0) and an `unwatched` count in the summary; an edit to `ontology.json` excuses only the types and actions whose records it touched; `ignored` may name `path#export`; an imported enum is followed under the same root or listed unwatched; a SQL `create` is a definition (a home symbol may now hold dots, as `schema.table`), and a column added by `alter table` counts as the table's.
- Warning period: none. A repository that read ok before may now print `unwatched` lines and find drift in types it never watched; none of it fails a check that passed except drift that was always there. A repository that parsed the summary line ignores the added `unwatched` key and the added `controls*` counts.

## Pattern credit is narrow, and each credit is counted (toolbox 0.10.43)

- Old form: a template pattern with no fixed text (`${id}`) or almost none (`${a}-${b}`) credited every registered control, and a `controlId` literal credited its control whether or not anything used the prop; `checked.onScreens` counted literal ids only.
- New form: a pattern with under three characters of fixed text, or no fixed start or end, is a finding ("pattern too wide") and credits nothing; a passed `controlId` credits a control only when some code sets the attribute from that prop; `checked` adds `literal`, `byPattern`, `byPassedProp` and `none` (flat `controlsLiteral`, `controlsByPattern`, `controlsByPassedProp` and `controlsNone` in check.mjs); `--strict` on either check fails a control only a pattern credits.
- Warning period: none. A product whose controls were credited only by a wide pattern now reports them on no screen; give each a literal `data-agentic-control-id` or a pattern with fixed text.

## The ontology faces by relative import (toolbox 0.10.42)

- Old form: other code imported the pack's face and test helper by the package alias `#ontology` and `#ontology/test-copy`, which Node resolves only inside the toolbox repository, so `check-controls.mjs` and the tests failed with `ERR_PACKAGE_IMPORT_NOT_DEFINED` anywhere else.
- New form: `import { ... } from "../../ground-ontology/scripts/index.mjs"` and `"../../ground-ontology/scripts/test-copy.mjs"`, from a sibling skill folder.
- Warning period: none. The aliases are removed, and the only importers were `agentic-controls`' script and test, which are changed with it. Any other importer replaces the alias with the relative path.

## The agents name only the pack's skills (toolbox 0.10.42)

- Old form: the `skills` list of `ontology-engineer` and `ontology-review` also named two skills that are not part of the pack.
- New form: the list is `ground-ontology` and `agentic-controls`.
- Warning period: none. Whoever relied on those two skills loading with the agents loads them itself.

## A site map file is defined (toolbox 0.10.42)

- New, optional: `sitemap.json` beside `ontology.json` (`references/shapes.md`, The site map). A product with none changes nothing.

## One install step is documented (toolbox 0.10.42)

- New: `checks.md`, Install the checks says to copy the two folders side by side into one folder of a repository, Node 22 or later, development tooling only. No shape changes; a repository that already copied them is unaffected.
