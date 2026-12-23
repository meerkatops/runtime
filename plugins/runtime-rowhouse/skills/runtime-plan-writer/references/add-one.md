# Adding a card or a task to a plan that exists

Read this when work turns up while a plan is being built. It is the short way in, so nobody adds a card by hand.

1. **Read** the spec's exit criteria, the phase's outcome and its open cards (`read_spec`, `list_phases`, `list_cards`).
2. **Place it.** Take the first that fits:
   - already built, or already on a card: say which, and add nothing;
   - a bug found while building another card: a task on the phase's bugs card;
   - an open card nobody has taken that shares its home or its context: a task on that card, with its outcome and check updated if the task changes them;
   - otherwise a new card. It serves one of the phase's exit criteria. Work that serves none is new scope: unless the person just asked for it, ask first, then give it a criterion in the spec and in this phase's check. Work a person can do without and still use the thing start to finish goes in a `Make it stronger` phase ([two parts](two-parts.md)).
3. **Write it** as steps 3 and 4 of the skill say. Then set `blockers` both ways: what this card waits on, and which open cards now wait on it, the lookback card among them. Put it in build order with `reorder_cards`.
4. **Judge** the card with the `outcome-oracle` agent, then [grade](grade.md) its phase.

**Done when** the oracle passed the card and no fail in the grade names it. List any other fail for the person.
