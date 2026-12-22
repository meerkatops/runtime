# Changelog

## 0.4.10

- Opening a card, adding a task and changing one card read only the part of the plan's history they need.
- The docs give the Runtime console's address as `http://runtime.localhost:7747`; `http://localhost:7747` still works.

## 0.4.9

- From the Plans page you can release, edit and reorder a card another session holds, giving a reason; editing leaves the holder in place.

## 0.4.8

- A Plans page in the Runtime console at `http://localhost:7747`: every plan, its phases and cards, who holds each one, and the edits a plan needs.
- The plugin now depends on `runtime-core` 2.13 or newer, and starts the page's local server when a session opens.

## 0.4.7

- A plan holds named specs (`add_spec`, `update_spec`, `read_spec {plan, spec}`); a phase names the specs it serves with `specs`, and one spec can cover many phases.
- `add_phase` needs an outcome and a check, and `specs` once the plan has a named spec.
- `add_card` takes the card's `tasks` and can `take` it in the same call; a card is never left empty.
- Writer tokens are gone: no tool takes `written_by`.
- Tool descriptions name only what this plugin ships.

## 0.4.6

- The writing pack ships: the `spec-writer`, `phase-writer` and `todo-writer` skills and the `outcome-oracle` agent.
- The `rowhouse` skill says how to use each part, from plan and spec to landing.

## 0.4.5

- A plan needs no spec before `next_card` hands out its cards; a missing spec is a warning.
- A plan made after the server starts is usable at once, a second plan no longer hides the others, and a session keeps
  its card across a restart.
- `drop_phase` marks a phase that will not be built; `update_phase` with `restore` brings it back, and `list_phases`
  with `include_dropped` shows it with the reason. A checked-in phase can be retitled.
- A phase's why and check can take several lines.
- `plan_waves` shows the open cards by dependency level, which are ready, the critical path and what each waits on.
- Plans, phases, cards and tasks take tags; `list_tags` lists them and `list_cards` filters by them.
- A card can name what it reuses (`reuses` on `add_card` and `update_card`); `read_card` shows it.
- `list_cards` and `read_card` give a card's state and when it was started, completed and landed. Phases and cards are
  numbered.
- New commands: `rowhouse claim` checks out a named card and `rowhouse landed` records that it landed.
- Clearer refusals: they name what is missing or which call to make next.

## 0.3.0

The blank plugin: Rowhouse over one SQLite file on this laptop, no sign-in, no hosted address, and no plans until you
make one.
