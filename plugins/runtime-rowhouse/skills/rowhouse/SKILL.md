---
name: rowhouse
description: Build from a Rowhouse plan kept on this laptop. Make or find the plan, check out a card, build it, mark its tasks done, check it in. Use when work comes from a Rowhouse plan.
---

# Rowhouse

Rowhouse holds build plans: phases, each with cards, each with tasks. The server is `plugin:runtime-rowhouse:rowhouse`.
It runs on this laptop over one SQLite file and starts with no plans.

## Which plan

Pass `plan` (the name from `list_plans`) on every call except `list_plans` and `create_plan`. `list_plans` listing
nothing means no plan exists yet: `create_plan` with a `name` makes one, then `add_phase`, `add_card` (a card needs an
outcome, a check and `blockers`, `""` for independent) and `add_task` shape it. A spec is optional:
`update_plan` (`spec`, the page; `head`, its path or commit; `reason`) gives the plan one. `next_card` hands out cards
either way.

## Session id

Read it once with `echo $CLAUDE_CODE_SESSION_ID` and pass it as `session` on every call. Pass `agent` too, a name a
person reads beside your hold.

## Flow, card by card

1. `next_card` (`plan`, `session`, `agent`, `spawned_by`: the spawning session's id, or `owner`) checks the next ready
   card out to you and gives it. Called again, it gives the card you hold.
2. Build it. Before code, write your steps with `update_todo` as `- [ ]` lines and tick each as you go.
3. `mark_done` with the task id and one line of proof: the test or command and its result.
4. When every task is marked, `checkin_card` with the `sha` of the build commit and optional `evidence`.
5. Back to step 1.

`read_card` reads any card, `list_cards` lists them with who holds each, `release_card` gives one back unfinished.
