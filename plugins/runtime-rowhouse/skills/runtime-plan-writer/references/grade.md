# Grading a plan

Read the plan as it is saved (`read_spec`, `list_phases`, `read_card` on each open card), never from memory. Answer each line pass or fail with the words that decide it. A line you could not check is "not checked", which is never a pass.

**The plan tells one story**

1. The spec has an observable outcome and numbered exit criteria, `E1.`, `E2.`.
2. Each criterion is in exactly one phase's check, copied word for word or named in a `Covers` line, and at least one card covers it. `spec_criteria` lists the gaps.
3. Each open phase's title and outcome are words a 4th grader understands, with no card id, criterion number, file name or code: who, what they do, what they see.
4. The plan is in [two parts](two-parts.md): every open phase's title starts `Make it work:` or `Make it stronger:`, numbered in build order, every Make it work phase first, and the last of those has an outcome starting "It works when". A finished phase is exempt.
5. No card in a Make it work phase only hardens, scales, bills, supports or polishes, and none waits on a Make it stronger card.
6. Each phase's cards, all done and nothing else, make its outcome true.
7. No card builds something the spec's "Not doing" rules out.

**The cards can be built in order**

8. Each card's `blockers` name every card that makes something it uses, and the order never puts a card before one it waits on.
9. Each card's tasks are in the order they would be built.
10. No two open cards do the same work or share a home. `audit_duplicates` finds the plain cases.
11. Each card fits [card-size](card-size.md).

**The cards can be checked**

12. Each card has at least one task that says more than its title.
13. Each check has one pass condition a stranger could apply. Several numbered checks on a card usually mean several cards.
14. No check rests on someone's approval or opinion. An approval is a card's blocker or an open question.

Report each fail as: the card or phase, what is wrong, the fix. For a long plan, give the lines to a fresh agent, so the writer does not grade its own work.
