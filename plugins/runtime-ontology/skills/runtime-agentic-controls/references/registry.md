# The control registry

The registry's fields, the attribute on the screen and every form the check reads.

## What the registry is for

The control registry is the product's dynamic FAQ: for every thing a person or agent can do, it says where it is, what it is called, which object it acts on, what it reads and changes, and who may do it. A browser check reads it to drive the product by id, and a site map (the file /ground-ontology's `references/shapes.md` defines) builds its edges from it. Each entry is a sentence of the product's ontology (/ground-ontology): this control runs this action on this object.

## The registry

Each product has one control registry: the file the ontology's `controls.registry` names, by default `control-registry.json` beside `ontology.json` (an example entry is in /ground-ontology's `references/shapes.md`). When the product has none, create it as `{"registryVersion": "1", "controls": []}`; when the repository declares its controls in its source and generates the registry from them, declare them there and regenerate. Each control has:

- `id`: `<object>-<action>` in lowercase words, from the ontology's names (`booking-cancel` for `cancelBooking` on `Booking`). An id may also be segments joined by single dots (`rail.toggle`, `note.source.remove`), as a product's shipped ids already are; no leading, trailing or doubled dot (the schema's `controlId`). Keep an id once it ships: a rename is a new id, with the old entry removed.
- `kind`: `screen` (the default), `api` for an endpoint, or `tool` for an agent tool. An API or tool control has no screen to be on.
- `label`: what it does, in the words a person sees. The label is public copy: it names no internal tool, codename or event.
- `surface`: the screen or route it is on, or the endpoint's path or the tool's name.
- `object` and `action`: the ontology's object type and the action on it that the control runs. Each runs one action (/ground-ontology rule 4).
- `requires`, `reads` and `writes`: leave them out; a reader takes them from the action. When one is given, the check holds it equal to the action's as a set, order ignored (/ground-ontology rule 4).

An `api` or `tool` control's arguments are its action's `inputs` in `ontology.json`, never fields on the control. The fields above are the whole of a control: the schema's `control` refuses any other, so a new field is a schema change. A site map producer reads `id`, `label` and `surface`, and `requires`, `reads` and `writes` from the action when the control leaves them out.

An `api` control whose `surface` is a path (`/api/x`, or with its method, `POST /api/x`) is held to the code: the check looks for that path as a string literal in a code file under the code root (comments blanked, tests skipped) and reports the control when no file has it. A route built from pieces, mounted under a prefix, or defined only by a file's place (a Next.js `route.ts`) is not a literal the check can find; give it one, such as a route constant.

A crate or module may keep its own controls in a `control-registry.part.json` anywhere under the registry's folder, holding only `controls`, `carriers` and `families`; the check reads them with the root registry as one, and an id in two files is a `parts` finding.

## On the screen

Each control a person uses carries `data-agentic-control-id="<id>"`. A control repeated on each row, tile or item also carries `data-agentic-control-value="<the object's id>"`, the id of the object it acts on, so an agent picks the right row. The check reads the attribute as a JSX attribute or an object key (`'data-agentic-control-id': 'x'`, as MUI slotProps and inputProps set it); a template literal such as `nav-${path}` as a pattern that must match a registered id; and a `controlId` prop given a literal as credit for that registered control, when some code sets the attribute from that prop. When the value, or a `controlId` prop's value, is a conditional (`open ? "a" : "b"`), each string literal branch is read as a literal id, on one line or several; a branch that is a name or a call is read as nothing. A pattern whose fixed text is under three characters, or that has no fixed start or end (`${id}`, `${a}-${b}`), is refused as too wide and credits nothing. Two optional parts of the registry cover ids that code builds. `carriers: [{ "function": "idOf", "arg": 1 }]` names a function that makes a control id: a string literal at that position of a call to it is read as a literal id and held to the registry both ways; a string that merely equals a registered id elsewhere earns no credit. `families: [{ "id", "template", "home", "from" }]` declares ids built from one template, such as `${group}-${field}` (written as in the code, without backticks), where `home` is the place that sets it and `from` the table the ids come from; a control joins it with `"family": "<id>"`. The check finds both homes, requires the template as a control id inside `home`'s block, requires each member to fit it, and then credits the members as `byFamily`. A template too wide to credit anything is allowed only there; the same template elsewhere is still refused. It reports a family whose template is not at its home, a member that does not fit, a family with no member and a control naming no family. The check proves the template and the members agree, not that the table and the registry list the same ids: a product with families writes its own test that builds the ids from the `from` table and asserts they equal the registry's members of that family.

The summary counts the screen controls each credit reached, apart: `literal`, `byFamily`, `byPattern`, `byPassedProp` and `none`; `--strict` also fails a control only a pattern credits, naming the pattern and its place. It skips markdown, JSON and test files.

`node check-controls.mjs <repository folder>` reads the ontology from `<folder>/ontology.json` (`--ontology` names another), the registry the ontology's `controls.registry` names, else `<folder>/control-registry.json` (`--registry`), and the source under the ontology's `codeRoot` and `roots`, else the folder. It exits 0 when they agree, 1 on any finding and 2 when an input cannot be read.

A `codeRoot`, root or registry that ontology.json places outside the folder's git repository is refused unless the run passes `--allow-outside`.

## The fixture

`assets/fixture-unregistered/` is a notes screen whose Pin button the registry lacks; the check fails on it, naming `note-pin`. /ground-ontology's `assets/example/` passes.
