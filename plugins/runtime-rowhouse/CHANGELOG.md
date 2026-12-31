# Changelog

## 0.4.20

Your plans open as they are. Once this version has opened them, an older version refuses the file, so update every place that uses it.

- Move cards to another plan: `rehome_report` shows what would move and what would clash, `rehome_cards` moves them, and `undo_rehome` puts them back. A moved card keeps its tasks, proofs, tags, todo and order.
- Archive one card with `archive_card`, and bring a card or a plan back with `restore_card` and `restore_plan`. Nothing archived can be built until it is back.
- `spec_criteria` lists each of a spec's exit criteria with the phases and cards that cover it, and names every gap. A phase can point at a criterion with `Covers E1, E2.` in place of copying its words.
- Comments on a plan's text, from your agent: `add_comment`, `reply_comment`, `list_comments`, and `withdraw_comment` to take one back.
- Projects: `create_project`, `list_projects` and `update_project`. A project belongs to a workspace, can sit inside another project, and holds plans.
- `work_without_card` takes a list of pushed branches and says which have no card, and `record_merges` marks the cards whose work is merged.
- An edit can name the text it was `expected` to replace, and is refused when someone changed it in between.
- `read_card` shows the tasks that were dropped, and when a card started, was completed and was merged.
- Read and edit a plan and its specs on one page, with tabs, a search for a plan, filters, and a list of what is wrong. Dropped cards can be shown or hidden, for one phase or the whole plan.
- `reorder_phases` puts a plan's phases in the order you want them read. It needs every phase named once, and every list, page and export follows it.
- Plan from the page: add a plan, a phase or a card with its first tasks, and write a plan's or a phase's first spec. On a plan with named specs, a new phase asks which it serves. Add, reword, reorder, move or drop a card's tasks, and drop a phase.
- A change on the page to work another session holds is refused, names who holds it and writes nothing.
- A card with no tasks is no longer counted as finished. It keeps its phase open and the cards waiting on it blocked until you add tasks or drop it. Before, checking in a phase's last built card marked its empty cards completed too. Phases completed already stay as they are.
- `drop_phase` is refused while another session holds one of the phase's cards.
- `add_phase` and `add_spec` refuse an id that is `.` or `..` or holds a slash or backslash, which no link could open, and `load_plan` refuses such a phase id. One that already exists still opens.
- The spec editor loads when you press Edit, so the page opens with less to fetch.
- A card's check that says what you should see, such as "Type Lincoln and see one result", is no longer flagged as vague, and the flag now says what to write.
- A call that is refused changes nothing. Before, a refused call with `take: true` could still move the card from the session that held it.
- `plan_waves` answers in pages, so a plan with hundreds of open cards can be read whole. If the plan changes between two pages, it says so and asks you to start again.
- A card with a very long list of files can be taken and opened. The answer cuts the list and says how many files it leaves out. Before, it was refused as too large.
- A `session` that is not a session id is refused, where it used to count as the server's own. A call that takes a card without naming its session, agent or `spawned_by` is warned.
- Asking the program for its version or help, or starting its server without a session or an agent, leaves your plans file as it was. A file a newer version wrote is refused in plain words.

## 0.4.18

- Every plan now comes in two parts. "Make it work" is the fewest steps to something a person can really use from start to finish; "Make it stronger" is everything after that. The last "Make it work" step says "It works when", step titles are numbered and in plain words, and the grade fails a plan without the split.

## 0.4.17

- The skills now share one prefix, so you can tell them from other plugins' skills: `/runtime-rowhouse`, `/runtime-spec-writer`, `/runtime-plan-writer` and `/runtime-todo-writer`. The old names are gone.
- `/runtime-plan-writer`, which was `phase-writer`, is the one skill to call for a plan. It runs `/runtime-spec-writer` first when a plan has no spec, and grades what it wrote (`references/grade.md`).
- `/runtime-plan-writer add` adds one card or task to a plan you have, and `/runtime-plan-writer cleanup <plan>` fixes one that has drifted, without changing what you asked for.
- Two of the server's messages still say `phase-writer`; they mean `/runtime-plan-writer`.

## 0.4.16

- One Plans page to read and to edit: the plan list, each plan with its phases and cards, a card with its tasks, and the plan's specs, in light and dark and on a phone's width. Every plan, card and spec has its own address, so a link opens where you were.
- Edit a spec where you read it, in a rich text editor: save it, name a version, or bring an earlier one back. A save over someone's newer text is refused and keeps your draft.
- Dropping a card or archiving a plan another session holds works from the page: it names who holds it and asks first.

## 0.4.15

- `drop_card` and `archive_plan` no longer end another session's work unnoticed. When another session holds the card, its phase or any card of the plan, they are refused and name who holds it. Going ahead takes `over_hold: true` with a reason, which the plan's history keeps.
- A refusal for a hold gives `holds_seen`. Send it back with `over_hold`, and the write goes ahead only while those same sessions hold the work; if someone else has taken it since, it is refused again with the new holder.
- The writing skills are clearer where they were easy to misread: when a card's reason names exit criteria, how criteria are named in a plan with several specs, what to do after a refused merge, and how to save a spec without losing someone's newer edit.
- `SECURITY.md` says to use the console page on a Mac only you sign in to.

## 0.4.14

- Spec versions you control: editing a spec makes no version. `save_spec_version` saves the text as the next minor (1.1) or major (2.0) one, with a note; `list_spec_versions` lists them, `read_spec` reads one by `version_name`, and `restore_spec_version` brings one back. A spec you already have reads as 1.0.
- A save can name the `expected_revision` it was edited from, and is refused when someone saved a newer text in between.
- `list_cards` with `tags` gives each task its own tags, quote and source, and says how many matched when a long list is cut. `list_tags` can count one plan alone.
- `spec-writer` numbers a spec's exit criteria (`E1.`), `phase-writer` puts each in one phase's check, and a card says which it covers.
- Cards list in the order you added them until you reorder them. Before, they listed by id.
- A card with a very long to-do list or deployment history opens in `read_card`. Before, it could be refused as too large.
- `add_card` refuses an id that is `.` or `..` or holds a slash, which no link could open. A card that already has one still opens.

## 0.4.13

- Deployment tracking: a plan names its own steps, such as local, dev, prod (`update_plan` with `steps`), and `record_step` says which cards reached one, whether it worked, failed or was rolled back, and when. Past deployments can be recorded too.
- `read_card` shows a card's current step and its history. `list_cards` shows each card's step and a count for each step, and filters by `step`, alone or with `tags`.
- Rowhouse records deployments; it never runs one.

## 0.4.12

- Adding a tag to a task keeps the tags it has; `remove_tags` takes one off. Before, `update_task` replaced the whole list.
- Tasks on finished cards can be tagged.
- `list_cards` with `tags` says how many matching tasks are done, and names each one under its phase and card. `list_tags` gives tasks done and total for every tag, across all your plans.
- `add_card` takes each task whole: its title, tags, quote, source and kind.
- `phase-writer` tags work from call notes with the call it came from (`references/tags.md`).

## 0.4.11

- A plan with a named spec is no longer told it has no spec; a plan with none is pointed to `add_spec`.
- `list_plans`, `read_plan`, `list_phases` and `next_card` name a plan's specs by name and title; a phase with none of its own reads as falling under the plan's spec.
- `update_card`'s description says its `blockers` is a JSON array.
- The bugs card and the lookback card are explained, with their text, in the README, the `rowhouse` skill and `phase-writer`. `add_phase` no longer says cards wait for them.
- `phase-writer` reads the code first and names real files and fields in tasks, makes and records the choices only code depends on, asks you about the rest, and rereads each phase's check after its cards change.
- `outcome-oracle` says what changing each unmade decision later would take.
- What a card needs is written once, in `phase-writer`'s `references/card-rules.md`: `phase-writer` writes to it and `outcome-oracle` judges by it.
- One size limit for cards, in `card-size.md` and `todo-writer`: aim for 40 to 60 minutes, say why above 75, split above 120.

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
