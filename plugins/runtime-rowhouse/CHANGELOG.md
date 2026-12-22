# Changelog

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
- `set_method_tokens` sets optional writer tokens; once set, guarded plan writes must pass one as `written_by`.
- New commands: `rowhouse claim` checks out a named card and `rowhouse landed` records that it landed.
- Clearer refusals: they name what is missing or which call to make next.

## 0.3.0

The blank plugin: Rowhouse over one SQLite file on this laptop, no sign-in, no hosted address, and no plans until you
make one.
