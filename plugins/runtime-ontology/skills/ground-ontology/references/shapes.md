# The records in ontology.json

`assets/ontology.schema.json` is the shape; this page says what each record is for. Each example line is from `assets/example/ontology.json`. Ids are code identifiers. A home is `path#symbol` (preferred) or `path:line`, relative to `codeRoot`, or `root:path#symbol` or `root:path:line`, relative to a root `roots` names. The check finds a symbol home's symbol wherever it moves in its file and prints the line it found; keep `path:line` for code with no symbol. In a SQL file the symbol is the qualified name of a create statement (`db/schema.sql#public.widgets`, or the bare `widgets`), matched without regard to case.

## The file

`ontologyVersion` ("1"), `product`, `description`, `codeRoot` (relative to ontology.json), optional `roots`, `controls`, `interfaces`, `modules` and `ignored`, and the lists below. Every list the schema requires is present, empty or not.

- `roots`: named folders beside `codeRoot`, each relative to ontology.json, for a product whose code is in more than one place: `{ "app": "src" }`, then a home `app:customer.ts#registerCustomer` or `app:room.ts:1`.
- `modules`: the code's modules, each `{ "id", "description" }` (description optional), each named once. `module` on an action is optional in the schema, but once the ontology declares `modules` every action names one of them (rule 3).
- `ignored`: files and types the drift check stops offering as candidates, each `{ "name", "reason" }`; `name` is a path relative to `codeRoot`, a type name, or `path#export` for one export of a file (a component the drift check would read as an action).

- Parts: a crate or module may keep its own records in an `ontology.part.json` anywhere under the ontology's folder, so changes to different crates edit different files. A part holds only record lists (`owners`, `objects`, `interfaces`, `links`, `modules`, `actions`, `patterns`, `implementations`, `ignored`); the checks read the root and every part as one ontology, homes stay relative to `codeRoot`, and an id in two files is a `parts` finding naming both.

## owner

Who answers for a concept: a team or a role, never a person's name.

```json
{ "id": "bookings", "name": "Bookings team" }
```

## object type

A thing the product holds. `owner` is one declared owner; `systemOfRecord`, when given, is the one system that writes its records (the owner stays the team or role). `home` is where the code defines it: by symbol, `src/booking.ts#Booking`, or by line, which names its id (or `symbol`, when the code spells it differently). Each field's name appears in the type's own block, the braces (or indented lines) its home line opens; keep one object type per file so the check is exact. `aliases` are other names people use for it, each naming this type only; `sameAs` are pages that define the same class elsewhere, such as schema.org. `implements` names the interfaces it implements; it declares each interface's fields.

`storage` lists each place the code stores the type's records (rule 7). Each entry has a `store` (`postgres`, `gcs` or `other`), a `location` (a table, `schema.table` or the bare name, or a bucket prefix ending in `/`) that no other entry holds, and a `retention`: `erase` (deleted with its owner), `shared` (deleted with its owner unless a grant shares it, then when the last grant ends) or `retained` (kept, with the reason in `description`). It may name its `key` (the type's fields that form the primary key, which never change once written), its `scope` (`tenant` and `owner`, each the type's field holding the tenant or the person a record belongs to) and its `parent` (the declared link to the type it is erased under, so its records go first). An eraser starts at a person's or tenant's id, walks each `parent` link down, deletes what is `erase` child first, settles what is `shared` through its grants and keeps what is `retained`.

```json
"storage": [
  { "store": "postgres", "location": "bookings", "key": ["id"], "scope": { "owner": "customerId" }, "parent": "bookedBy", "retention": "erase" },
  { "store": "gcs", "location": "booking-receipts/", "key": ["id"], "parent": "bookedBy", "retention": "erase" }
]
```

A field's `type` is one of `id`, `string`, `integer`, `number`, `boolean`, `date`, `datetime`, `enum` (with `values`, which must match the values its home file declares, both ways) or `reference`. A field may also carry `aliases`, `sameAs`, `derivedFrom` (the declared fields its value is computed from), `unique` (no two objects hold the same value), `pattern` (a regular expression, read with the `u` flag, every real value matches) and `example` (one value in the real format; when `pattern` is given it must match, and an example with no pattern is fine).

```json
{ "id": "Customer", "aliases": ["Guest"], "sameAs": ["https://schema.org/Person"], "owner": "accounts",
  "systemOfRecord": "accounts-service", "home": "src/customer.ts:1", "implements": ["Named"],
  "fields": [{ "name": "email", "type": "string", "unique": true }] }
{ "name": "nights", "type": "integer", "derivedFrom": ["Booking.startsAt", "Booking.endsAt"] }
```

## interface

A shape more than one object type shares: its `fields`, which each type that implements it declares.

```json
{ "id": "Named", "description": "Anything a person picks from a list by its name.", "fields": [{ "name": "name", "type": "string" }] }
```

The starter declares `Sourced`, whose field `origin` is an enum of exactly `real` and `synthetic`; a type that can hold generated records implements it (rule 17).

## link

A named relationship between two object types: `from`, `to`, `cardinality` (`one-to-one`, `one-to-many`, `many-to-one`, `many-to-many`), and `via`, the field of the `from` type that holds it, when one does. `backedBy` says what holds it: `foreign-key` (named in `via`), `join-table` or `object`. `inverse` is its name read from the `to` side, a name the `to` type does not already use.

```json
{ "id": "bookedRoom", "from": "Booking", "to": "Room", "cardinality": "many-to-one", "via": "Booking.roomId",
  "inverse": "bookings", "backedBy": "foreign-key" }
```

## action

Something a person or agent does to an object type. `kind` is `change` (the default) or `view`. `object` is the object type it acts on; `reads` and `writes` name every field it touches as `ObjectType.field`. What each kind reads and writes is rule 3. An action that writes another type's fields names that type's system of record in `system`. `requires` says who may run it; `rules` are what holds before it runs (`precondition`, or it is refused) and after every run (`invariant`), each stated once. `home` is the line that defines it. `inputs` is a JSON Schema for its arguments (rule 3), the one home of them: an `api` or `tool` control's input schema is read from here, never written on the control. `module` names one of `modules`. `agent` says what an agent may do with it: `allowed`, `propose` (an agent prepares it and a person applies it) or `never`, the default, so an action becomes an agent tool only when it says `allowed` or `propose` (rule 15); a `person-only` rule in `rules` is its alias for `never`.

```json
{ "id": "cancelBooking", "object": "Booking", "home": "src/booking.ts#cancelBooking", "requires": ["the customer who made the booking"],
  "rules": [{ "id": "onlyConfirmed", "says": "Only a confirmed booking can be canceled.", "kind": "precondition" }],
  "reads": ["Booking.id", "Booking.status"], "writes": ["Booking.status", "Booking.canceledAt"] }
{ "id": "registerCustomer", "object": "Customer", "home": "app:customer.ts#registerCustomer", "agent": "allowed",
  "inputs": { "type": "object", "additionalProperties": false, "properties": { "name": { "type": "string" }, "email": { "type": "string" } }, "required": ["name", "email"] },
  "reads": [], "writes": ["Customer.id", "Customer.name", "Customer.email"] }
{ "id": "showBooking", "kind": "view", "object": "Booking", "home": "src/booking.ts#showBooking",
  "reads": ["Booking.id", "Booking.status"], "writes": [] }
```

## pattern

A rule the code follows in more than one place, stated once.

```json
{ "id": "keepOnRecord", "rule": "A record a person can end is never deleted: a status and a timestamp mark its end, so history stays whole." }
```

## implementation

One place a pattern applies: `subject` is an object type or action, `status` is `conformant`, `deviation` (with `reason`, required) or `candidate` (the pattern may apply here and is not yet decided). One record per pattern and subject.

```json
{ "pattern": "keepOnRecord", "subject": "Room", "status": "deviation", "home": "app:room.ts:1",
  "reason": "Rooms come from a fixed list the app ships with; no person ends one, so a room has no status to mark." }
```

## control

A control, endpoint or agent tool, in the control registry that `controls.registry` names. Its fields, id form, carriers and families are in /runtime-agentic-controls' `references/registry.md`, the one home for them. With `controls.attribute` set, the check holds the screens and the registry's screen controls to each other.

```json
{ "id": "booking-cancel", "kind": "screen", "label": "Cancel booking", "surface": "/bookings", "object": "Booking",
  "action": "cancelBooking" }
```

## The site map

An optional file, `sitemap.json`, beside `ontology.json`: which screens the product has, which view actions each one shows, and how a person moves between them. `ontology-engineer` and `ontology-review` read it to tell a placeholder screen from a built one (rule 3) and to find every screen a control sits on; the checks do not need it. Only these fields are read; a producer may carry more.

```json
{ "screens": [ { "id": "bookings", "route": "/bookings", "views": ["showBooking"] },
               { "id": "booking", "route": "/bookings/:id", "views": ["showBooking"] } ],
  "edges":   [ { "from": "bookings", "to": "booking", "control": "booking-open" } ] }
```

- `screens[].id`: the screen's name, one per screen; when the producer has none, its route is the id.
- `screens[].route`: the path, or the tool or template name, where the screen is.
- `screens[].views`: the `view` actions the screen shows, each an action of the ontology; empty for a placeholder.
- `edges[]`: `from` and `to` are screen ids (`to` is left out when the control acts without leaving the screen); `control` is the id of the control in the control registry that makes the move.

A product may write the file by hand or generate it from its router.
