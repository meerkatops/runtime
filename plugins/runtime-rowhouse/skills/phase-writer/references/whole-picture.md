# Cards from the whole picture

Read this before writing a phase's cards, or when a batch of findings becomes cards. Work that belongs in one place is one change, made once.

1. **Read everything in flight:** what was learned (review findings, what failed and what replaced it, what the person said), every open card (`list_plans`, `list_cards`, `read_card`) and who holds each.
2. **Mark what is already done.** Search the code for each need. Record it as built, with the file and commit, and what is left.
3. **Group by home.** For each need left, name the one place whose change closes it: a module, call path, table, config or policy. Needs that share a place are one change.
4. **One card per home.** Its tasks name every place it changes and any copy it deletes. A second card on a home is a task on the first.
5. **Treat a review finding as a class:** fix it at its home with every other instance.
6. **Size by places and lines changed.** Order by risk closed and code deleted, most first, after what each card waits on.
7. Change the plan with `add_card`, `add_task` and `update_card`, each change with a one-line reason.

**Done when** each need is built or on one card. Report the needs counted before and the cards after.
