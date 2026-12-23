# How to build a part

## Copy a finished example

Keep one finished example of each kind of page, route, table and test, and name them in `docs/STORY.md`. Copy the example of the kind you are about to write. When a kind has none, finish the first one with care and name it. When the person corrects how something is written, correct the example too, so the next file copies the correction.

## Keep the joins in one place

Every part imports the joins. A part that needs a different shape changes the join and everything that imports it, never a copy.

## Use helpers for files that do not overlap

Subagents may write files once the joins compile, two at most and never on the same file. Give each:

- its files, the joins, its tests, and an example of each kind it will write;
- a check that covers only its own files and would catch a wrong answer;
- what it may not do: weaken a test, switch off a lint rule, or change a file outside its list;
- the order to stop and report after two failed fixes.

Read every diff and walk the result yourself. A mistake that no test covers reaches you as finished work.

## When the session gets long

Finish the part, commit, write what is left in STORY and push. Then continue in a fresh session.
