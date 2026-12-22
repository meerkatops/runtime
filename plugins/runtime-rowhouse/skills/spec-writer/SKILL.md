---
name: spec-writer
description: Writes a Rowhouse plan's spec - what becomes true for a person and why, with no technology in it, working backwards from the outcome. Use when a project starts, when new scope is not covered by a spec, when a spec has drifted technical, and on "write the spec" or "why are we building this".
---

# spec-writer

A spec says why we are building this and what we hope to achieve, with all technology kept out. Work backwards: the outcome, what becomes true, then why it is worth the time, who it is for and what changes for them.

Write **one project spec** when a project starts: a page read in a minute or two. Add another named spec only for later scope the project spec does not cover, and name the spec it extends. One spec can cover many phases.

## Ask only where it helps

Read what the person has already said. Where why, what, who or good is unanswered, name the gap, list the questions you would ask, and ask them on a yes:

- Why does this need to exist? Why can't something else be used? (Ask this early, while "then we don't build it" is still an answer.)
- What does it do? Who uses it?
- What does good look like?

*Good* is answered only when an outsider could observe it; keep asking past any adjective. That sentence is the spec's outcome, and /phase-writer turns it into exit checks. Unanswered, it stays Open.

## Sections

Headline · Customer moment · Problem · Outcome · Success signal · Not doing · Decisions · Open questions · Features

A section nobody answered stays open; never fill it with a guess. Features are the things a person could try and get a yes or no from, so that no idea lives only in prose.

## Save it

Show the draft. Then pick the plan (`list_plans`, or `create_plan {name}`) and save it as the plan's spec with `update_plan {plan, head, spec, reason}`: head is one line, the headline and outcome; spec is the page. A phase that needs its own spec gets `update_phase {plan, phase, head, spec, reason}`. Calling it again replaces it; earlier versions stay readable.

**Done when** `read_spec {plan}` returns it, it names no technology and its outcome is observable. Report the call and its result. Next: /phase-writer.
