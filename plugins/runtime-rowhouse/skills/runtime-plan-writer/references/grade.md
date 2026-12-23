# Grading a plan

Read the plan as it is saved (`read_spec`, `list_phases`, `read_card` on each open card), never from memory. Answer each line pass or fail with the words that decide it. A line you could not check is "not checked", which is never a pass.

**The plan tells one story**

1. The spec has an observable outcome and numbered exit criteria, `E1.`, `E2.`.
2. Each criterion is in exactly one phase's check, word for word, and at least one card covers it.
3. Each phase's outcome is one plain sentence: who, what they do, what they see.
4. Each phase's cards, all done and nothing else, make its outcome true.
5. No card builds something the spec's "Not doing" rules out.

**The cards can be built in order**

6. Each card's `blockers` name every card that makes something it uses, and the order never puts a card before one it waits on.
7. Each card's tasks are in the order they would be built.
8. No two open cards do the same work or share a home. `audit_duplicates` finds the plain cases.
9. Each card fits [card-size](card-size.md).

**The cards can be checked**

10. Each card has at least one task that says more than its title.
11. Each check has one pass condition a stranger could apply. Several numbered checks on a card usually mean several cards.
12. No check rests on someone's approval or opinion. An approval is a card's blocker or an open question.

Report each fail as: the card or phase, what is wrong, the fix. For a long plan, give the lines to a fresh agent, so the writer does not grade its own work.
