# Checks

The exists check, the drift check, what a pass proves and how to install them. Rule numbers are `rules.md`'s.

## The exists check

A product's ontology exists when `node <ground-ontology>/scripts/check.mjs <folder holding ontology.json>` exits 0. It checks, and names each failure as one JSON line:

A `codeRoot`, root or registry that ontology.json places outside the folder's git repository is refused unless the run passes `--allow-outside`.

1. The ontology names at least one object type, and every record has the schema's shape (`assets/ontology.schema.json`).
2. Every object type has one owner, a declared one, and one home; every field it declares appears in its own block in its home file (`block`), and an enum's values match the values its home file declares, both ways (`enum`). An enum whose type is imported from another file under the same root is followed there; when its values are written out nowhere the check can read, the enum is listed as unwatched, never read as ok.
3. Every name a person uses (an id, a symbol or an alias) names one object type, and within a type one field (`alias`); every interface a type implements is declared and the type declares each of its fields (`interface`); every `derivedFrom` names declared fields (`derived`); a field's `pattern` compiles, and its `example`, when both are given, matches it (`format`); an interface named `Sourced` has the field `origin`, an enum of exactly `real` and `synthetic` (`sourced`, rule 17).
4. Every link is named and joins two declared object types, through a field of its `from` type when it names one; a link backed by a foreign key names that field, and its inverse is a name its `to` type does not already use (`link`).
5. Every action is named, acts on a declared object type and names the fields it reads and writes, each declared; a view action writes nothing (`view-writes`) and reads at least one field, or says in its description what it shows when its screen is a placeholder (`view-reads`), and a change action writes at least one (`change-writes`); an action writing another type's fields names that type's system of record (`system`), and states each rule once (`rules`); its `inputs` are closed (`type` object, `additionalProperties` false, every property typed, `required` naming its properties; `inputs`, rule 3); once `modules` is declared, every action names a declared module, and with none declared it names none (`module`); an action carrying the `person-only` rule names no `agent` but `never` (`agent`, rule 15).
6. Every control in the registry names a declared object type and an action on that object type, and reads and writes declared `ObjectType.field`s; its `requires`, `reads` and `writes`, when given, equal the action's as sets (`copy`, rule 4); an `api` or `tool` control's action declares `inputs` (`inputs`) and does not say `agent: "never"` (`person-only`, rule 15); an `api` control whose `surface` is a path (`/api/x` or `POST /api/x`) has that path as a string literal in a code file under the code root, not in a comment or a test; with `controls.attribute` set, every control a screen carries is registered and every registered screen control is on a screen (an `api` or `tool` control has no screen).
7. Nothing has two owners: no object type, interface, link, action, pattern, control or implementation is declared twice, and no two object types share a home.
8. Every home resolves inside the code root or the root it names (`root`). A `path#symbol` home is found by its symbol, wherever it now stands in its file, and the check prints that line as `"rule": "located"`, which does not fail; when the file no longer has the symbol, the finding (`symbol`) names the file that defines it now. A `path:line` home's line names its object type or action; when it does not, the finding says where the name is now.
9. Every `storage` entry names its type's own fields as its `key` and `scope`, a declared link that touches the type as its `parent`, and a `location` no other entry holds (`storage`, `two-owners`).
10. A SQL file is a home too. A `create` of a table, view, materialized view, function, type, policy or index defines its qualified name (`schema.table`, or the bare name), matched without regard to case, and its block runs to the closing semicolon (a function's, to the semicolon after its closing dollar-quote), so `db/schema.sql#widgets` lands on the create statement and never on a comment that names the table. A table's fields are the create block's columns and every column an `alter table ... add column` in the same root adds. When a product keeps one current-schema file, home the tables there.

`assets/example-broken/` plants one fault for each rule, and its `change.diff` one for each drift rule below; the check names every one. Outside a git repository, check it with `--allow-outside`. Its code root is `assets/example/`, so outside a git repository pass `--allow-outside`.

Exit 0 passes, 1 is a finding, 2 is an input that cannot be read. Candidates and located lines print beside the findings and never fail the check.

## Keep it current

Run the check on every change, with the change's diff. It fails when the change removes a name the ontology holds from its home file, adds a field inside a declared type's block (or a column to its table, by create or by `alter table`), or adds an action-shaped export (a function or handler) to a declared home file, and the ontology did not change with it. A new source file holding no home, or a new type the ontology does not hold, is a candidate: one JSON line with `"rule": "candidate"`, exit 0. Add it to the ontology, or list it in `ignored` with its reason; an export that is not an action (a component, say) is listed by `path#export`. In CI, pass `--settle`: a candidate then fails the run, because a candidate left for later is never settled.

- Every object type homed in a file is watched by its own home's symbol, whatever its id is called. What the check cannot watch (a home whose line does not name its symbol, an enum whose values it cannot read) is listed as one JSON line with `"rule": "unwatched"`, counted in the summary and never reported as ok; exit 0.
- An edit to `ontology.json` in the diff excuses only the object types and actions whose records hold a changed line; the rest of the diff is still checked.
- `--strict` also fails a screen control that only a template pattern credits (/runtime-agentic-controls).
- Only source files count as new files: a new script, config or document (`ci/*.sh`, `*.json`, `*.yml`, `*.md`) is never a candidate.
- No folder named `node_modules`, `target`, `dist`, `build` or `vendor` is scanned for screens, moved homes or SQL alters, nor a `docs` folder with no `src` folder above it, so a mockup or design artifact under `docs/` or `ui/docs/` is never a screen, while `src/features/docs/` is. These folders hold built output, third-party copies and documents, never a product's own source. The skip fails closed for controls: a registered control whose only screen sits in one of them is reported on no screen.

- Before each commit, from the repository root: `git diff --text --no-ext-diff --no-textconv --cached | node <skill>/scripts/check.mjs <ontology folder> --diff -`, in `.git/hooks/pre-commit` or the repository's pre-commit tool.
- In CI, from the repository root: `git diff --text --no-ext-diff --no-textconv <base>...HEAD | node <skill>/scripts/check.mjs <ontology folder> --diff - --settle --base <base>`.
- Uncommitted work, as the engineer runs it: `git add -N .`, then `git diff --text --no-ext-diff --no-textconv $(git merge-base <landing branch> HEAD) | node <skill>/scripts/check.mjs <ontology folder> --diff - --settle`.
- A branch, for its review: `git diff --text --no-ext-diff --no-textconv <first commit>^ | node <skill>/scripts/check.mjs <ontology folder> --diff - --settle` on its head.
- On a branch that merged its landing branch in, diff from the merge base, `git diff --text --no-ext-diff --no-textconv $(git merge-base <landing branch> HEAD)`, so code the merge brought in is never reported as this change's drift.
- When the repository has its own gate, `sh ci/ontology.sh`, see Older findings below.
- A drift result run over an empty diff, or a controls result that found no controls, does not count: run it again on the change's own diff and screens.

Keep the three flags: a `.gitattributes` in the change can otherwise empty the diff that judges it, and the check exits 2 on a source file shown as binary. Paths in the diff are read from the current folder; pass `--repo <folder>` when the diff was made elsewhere. A change that edits ontology.json together with the code is not drift; the exists check then checks the new ontology.

### Older findings

When the repository has its own gate, `sh ci/ontology.sh`, that gate is the controls result. If it holds findings older than the change, the controls result passes when the change adds none: whoever runs the checks (the engineer, or the reviewer's caller) returns the gate's findings on the base and on the head, and the review compares them. This applies to the controls result only; exists and drift exit 0.

## What the checks prove and what they don't

A pass proves the ontology and the code still agree on names and on the shape of each file. The checks catch:

- a rename: a home whose symbol or line moved, a name a person uses that now names two things;
- a missing name: a type, field, enum value, action or control the ontology holds that its home no longer has;
- the shape of each file: every record has the schema's fields, and nothing is declared twice.

They do not prove that, and rules 1, 6, 8, 9, 11, 12 and 13 have no check at all, and rules 7, 15, 16 and 17 only in part; the review judges those:

- a control calls the action it maps to, or that a screen does what its registry entry says;
- that an action spends money, erases or deletes, or approves or grants access: the checks refuse an `api` or `tool` control for an action with `agent: "never"` (or its alias, the `person-only` rule), but whether an action should carry it is the review's (rule 15);
- which object types can hold generated records (seeded, fixture, demo or agent-made): the check proves `Sourced` is declared right when it is present, not that every such type implements it (rule 17);
- a view action's code writes nothing: `view-writes` reads the ontology's own declaration, not the code;
- a link's target or cardinality, a field's type or a route is true in code;
- that every table and bucket prefix the code writes is in some type's `storage` or in `ignored`: these checks read only what the ontology declares, so a new table nobody declared passes them. The data side, below, closes that.

Text in a comment is not read: a control id, a `controlId` prop, a carrier call or a family template that stands only in a `//`, `/* */`, JSX `{/* */}`, Python `#` or HTML `<!-- -->` comment is on no screen. A screen is read only in a language whose comments the check blanks (TypeScript, JavaScript, Rust, Swift, Kotlin, Java, Python, HTML, Vue and Svelte); a screen in any other language is not read, so its controls are reported on no screen rather than passed. A control id that reaches a screen through a spread (`{...props}`) or is built by code that is not a template literal, a conditional of literals, a declared carrier call or a declared family is not read, so the screen match cannot see it. A declared family is proved only as far as /runtime-agentic-controls' `references/registry.md` says. The `ontology-review` agent and a person judge what the checks cannot; a pass is never a reason to skip them.

## The data side

The checks above hold the ontology to the code; nothing in them holds the code to the ontology. A product whose data lives in a database or a bucket adds one test of its own, run in CI after every migration, that reads the real stores and fails on:

- a table (from `information_schema.tables`) or a bucket prefix the code writes that is in no type's `storage` and not in `ignored`;
- a `storage` location that names a table or prefix that does not exist;
- a table holding a person's or tenant's records whose entry names no `scope`, or whose scope column is missing;
- a foreign key (from `pg_constraint`) between two mapped tables with no declared link.

Seeds and fixtures are checked by the same product test: each value of a field with a `pattern` matches it, and each record of a `Sourced` type carries its `origin`.

The test is the product's, because only the product can reach its database; it reads `ontology.json` for the declared side. Without it, the ontology describes the screens and actions while new tables, crates and prefixes grow beside it unseen: that is how a product built ontology first still ends up with stores nobody can find to erase.

## Recovering a product that drifted

A product whose ontology fell behind its code is brought back in this order, by `ontology-engineer`, with `ontology-review` on the result:

1. Bottom up first: add the data-side test and run it. Its failures (stores no type maps) and the unsettled drift candidates are the real list; a green exists check proves only the declared side.
2. Map each store as a `storage` entry on the type whose data it holds, or list it in `ignored` with its reason, and add the parent links an erase walks.
3. Top down: name types by what the domain calls them (rules 7 to 9), fold look-alikes (rule 12), and record the patterns the code follows (rule 5).
4. Turn on `--settle` and the data-side test in CI in the same change, so the product cannot drift again unseen.

## Install the checks

Install them in the repository and run all three in its CI from the first commit, on every change (they run in seconds): exists, drift with `--settle`, and controls, each given `--base <landing branch>`, so every change runs them before it merges. A new rule warns on existing code and fails only on new code: newer rules (a control's copied `requires`, `reads` or `writes`, a tool or api control whose action has no `inputs` or is `agent: "never"`, an api route not in the code) print as `"warning": true` lines and fail only on a control the change adds or touches since `--base` (its entry or its action's record differs); with no `--base` they only warn. A check that cannot run (its scripts missing in CI, say) fails the build: a red that everyone learns to ignore hides every real finding behind it.

One step: copy the `ground-ontology` and `runtime-agentic-controls` folders, side by side, into one folder of the repository, for example `tools/ontology/`. Nothing else is needed: the scripts import each other by relative path, so there is no import map, no `package.json` entry and no edit. Then run `node tools/ontology/ground-ontology/scripts/check.mjs <ontology folder>` and `node tools/ontology/runtime-agentic-controls/scripts/check-controls.mjs <repository folder>`.

The checks need Node 22 or later and no packages. They are development tooling only: in a repository whose product is written in another language they live under a tools folder like this one and never ship in the product.
