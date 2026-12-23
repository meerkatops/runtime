# Cleaning up a plan that already exists

This makes a plan buildable without changing what the person asked for.

1. **Read it all:** `read_spec`, `list_phases` and `list_cards`, then `read_card` on each open card. Save it to a file outside the repo; that is the "before". Then [grade](grade.md) the plan.
2. **No spec: stop,** and offer to draft one with /runtime-spec-writer from the outcomes the plan has, for the person to approve.
3. **Touch only open cards nobody has started.** Leave alone a card that is held, checked in or landed, or has a branch.
4. **Fix by yourself,** each write with its `reason`:
   - a missing why, surface or check that the plan or the code answers; never guess one;
   - a missing blocker the plan or the code proves;
   - an outcome, check or task that is unclear: say the same thing plainly;
   - tasks a card needs to reach the outcome it already has;
   - the order of cards and tasks, so each follows what it waits on;
   - numbers typed into card and task titles, and missing `Covers E1.` lines;
   - a phase's title and outcome, put in the [two parts](two-parts.md) form and in plain words, when all its cards belong to one part. When they don't, list the split for the person.
5. **Never by yourself:** change the spec, its criteria, a person's quoted words or what a card delivers; add, merge or drop a phase or card; drop a task; or invent something to clear a fail.
6. **List the rest for the person,** one line each: where, what is wrong, what you recommend. Lead with the one that blocks the most work.
7. **Judge** each changed card with the `outcome-oracle` agent, then grade again.

**Done when** every fail is fixed or on the list. Show each changed card before and after, the list and both grades.
