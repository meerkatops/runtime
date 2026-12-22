# Tags: where work came from

A tag says where a card or task came from, so you can ask for it later. A card or task can carry up to 20.

Write a call as `call:YYYY-MM-DD`, such as `call:2026-12-22`. When a day has two calls, add a word to each: `call:2026-12-22-design`. Tags use lowercase letters, digits and hyphens only.

## Work written from call notes

1. Tag each task, not the card: one card often holds work from several calls.
2. Give each task its `quote`, the line of the notes it answers, and its `source`, the notes file and line: `notes/2026-12-22-call.md:14`.
3. Look for an open task that already covers the line. When there is one, add the call's tag to it and write no second task.
4. End with a list of the notes' lines that became no task, each with why.

`add_card` takes each task whole: `{title, tags, quote, source}`.

## Work that already exists

`update_task {task, tags, reason}` and `update_card {card, tags, reason}` add tags and keep the ones there, on finished cards too. `remove_tags` takes one off. Tag a card only when all of it came from the call. Ask the person about any item you cannot match to a call; never guess one.

## Asking for a call

`list_cards {plan, tags: ["call:2026-12-22"]}` gives the call's tasks done of total, then each task under its phase and card. `list_tags` lists every call with its tasks done and total, across all your plans.
