---
name: runtime-spec-writer
description: Writes a Rowhouse plan's spec - what becomes true for a person and why, with no technology in it, working backwards from the outcome. Use when a project starts, when new scope is not covered by a spec, when a spec has drifted technical, and on "write the spec" or "why are we building this".
---

# runtime-spec-writer

A spec says why we are building this, with all technology kept out. Work backwards: the outcome, what becomes true, then why it is worth the time, who it is for and what changes for them.

Write **one project spec** when a project starts: a page read in a minute or two. Add another named spec only for later scope the project spec does not cover, and name the spec it extends. One spec can cover many phases.

## Ask only where it helps

Read what the person has already said. Where why, what, who or good is unanswered, name the gap, list the questions you would ask, and ask them on a yes:

- Why does this need to exist? Why can't something else be used? (Ask this early, while "then we don't build it" is still an answer.)
- What does it do? Who uses it?
- What does good look like?

*Good* is answered only when an outsider could observe it; keep asking past any adjective. That sentence is the spec's outcome. Unanswered, it stays Open.

## Sections

Headline · Customer moment · Problem · Outcome · Success signal · Not doing · Decisions · Open questions · Features · Exit criteria

Leave an unanswered section open; never guess. Features are the things a person could try and get a yes or no from, so that no idea lives only in prose. Exit criteria are what must be true to call it done, one testable sentence a line, numbered `E1.`, `E2.`; a number never moves to another criterion. Open questions also hold the choices /runtime-plan-writer brings back for the person to make.

## Save it

Show the draft. Then pick the plan (`list_plans`, or `create_plan {name}`) and call `add_spec {plan, spec, title, body}`, the body in Markdown. Change it with `update_spec` and the `expected_revision` from `read_spec`; if refused as stale, read again and redo the change. An edit makes no version: save 1.1 or 2.0 with `save_spec_version` only when the person asks.

**Done when** `read_spec {plan, spec}` returns it, it names no technology and its outcome is observable. Report pass or fail with what `read_spec` returned. Next: /runtime-plan-writer. If the outcome is still Open, save the spec anyway, report it not ready with the one question that would settle it, and stop before /runtime-plan-writer.
