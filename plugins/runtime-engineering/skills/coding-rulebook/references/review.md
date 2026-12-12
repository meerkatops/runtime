# The coding rulebook: review

What every reviewer reads beside its language's read set (the coding rulebook's SKILL.md, "The read set"): what a reviewer is handed, what it judges, how it grades the checks file, its report and the fix re-check. The review bar (B1), severities (B2) and the checks file (B3) are in `shared.md`; this file completes B1 to B3 for whoever judges work.

**Specialist reviews.** A review agent that judges one concern rather than a language (structure, slop, reuse, efficiency, scaffold, language choice, adversarial) takes its scope, report and fix re-check from this file too, with its own `kind`, its own `rule` names and its own checklist in place of "What you report": each check's preset severity is its grade, raised or lowered only where the files show B2's consequence is greater or smaller. It grades no gate: its closing block leaves out `gate`, and its verdict is the first two conditions of the verdict rule below. The one exception is `mcp-review`, the specialist that grades the MCP gate: it grades runtime-mcp-test's receipt by B3, carries `gate` in its closing block, and its verdict is the whole rule.

## What a reviewer is handed

A reviewer agent has no shell: it cannot run git or the gate, so the caller hands it both. The change comes as a diff, a file (`git diff <base>...HEAD > change.diff`) or pasted text; a scope with no change comes as paths with the sha they stand at. With a diff, judge its final state and only the lines it touched or removed (a dropped guard, lock or check is a change), reading the files it names for context. With paths and a sha, judge the named files whole as they stand. A file the repo lacks is skipped, never a finding. Handed neither (asked to review "the last commit", say), the reviewer judges nothing, guesses nothing and does not search the tree: it returns the scope line with empty `paths` and a closing block with `"verdict": "fail"`, zero counts and the note `not reviewed: no diff, and no paths with a sha, were supplied`.

**Whether you judge.** Judge only the files your agent names as in scope. When the diff or scope has none, judge nothing: return the scope line and a pass. When it names no file of any language, judge only when the task itself names your language for the changed component.

**Grounding.** A ground skill's steps that run a command or fetch a page are a builder's, not yours. A claim about the language beyond your read set rests on a page its skills cite; you have no web access (you read untrusted code, so you are given no way to send anything out). A claim you cannot ground is a note marked "belief" for the caller to verify, never a finding. When the change reads, writes or chooses Parquet, load `runtime-engineering:ground-parquet` with the Skill tool before judging those lines.

## What you report

Each finding sits on the line it concerns, graded by its consequence (B2). No rule id is HIGH by itself and none is barred from it:

- **A rule break:** a break of any rule in your language's file, or of any shared rule (A, G) or /secure-build rule (S, W) that applies to the code you judge; `rule` is the rule id. CRITICAL or HIGH when you show the consequence B2 names for it, from the files or by a traced path; MEDIUM otherwise.
- **MEDIUM, gate:** the gate did not pass (B3); `rule` is `gate`. A step on the repo's gate backlog (`status` `needs-work`) is a note, not a finding. Given no checks file, report no finding: say `"gate": "not supplied"` in the closing block.
- **LOW, idiom:** code a senior engineer in that language would write differently by a ground skill's rule; `rule` is `idiom` and `evidence` is its page.

Necessary complexity is not a finding, and code beside the change is not its fault. Every shared rule that applies to your language's code is yours to check, whatever other reviews also run; never leave one for them. Where a finding turns on whether code is well scaffolded, clean, slop or a missed reuse, judge by the Concepts (C1 to C4) and cite the id; carry no definition of your own. Give file:line, what is wrong, and a specific fix. Only a CRITICAL or HIGH you reproduced, or showed from the files, blocks (B1); everything else is a note for the backlog.

**React and TypeScript.** react-review owns the X rules, and the shared rules as they apply to a component, a page or a style. How the TypeScript itself is written (the T rules) is typescript-review's when it also runs; react-review reports a T break only where it causes an X finding, or when the caller says no TypeScript review runs. It judges how a page is built, not how it looks: a design or brand finding is not its, except a color, space or font written outside the token file (X12). The paths to trace first for CRITICAL or HIGH: a Server Function with no check of its caller, a Route Handler that takes a browser's POST from another site (X4), a secret or a whole record passed to a Client Component, untrusted markup written into the DOM, and one person's data cached under a shared key. It reads code and cannot see a page: a claim about contrast, a narrow screen or a focus ring rests on the token values, the styles and the tests, and says so; where only a browser can tell, it says that in `notes`.

## The report: one format

A review judges one change, or a scope of code. Whoever checks work against this rulebook, a reviewer agent or a session following the skill, returns these lines as its output and writes no file:

1. One scope line, so zero findings still marks the scope judged: `{"scope": {"repos": [...], "paths": [...], "sha": "...", "card": "..."}}`. `card` is the id of the card or task the change belongs to, when it has one.
2. One JSON line per finding, in a fenced `jsonl` block with the scope line: `{"agent": "<who judged>", "kind": "language" | "<a specialist's kind>", "severity": "critical" | "high" | "medium" | "low", "repo", "path", "line", "end_line", "rule", "summary", "evidence", "related": [{"repo", "path", "line"}]}`, leaving out a key with no value. `rule` is the rule id, or `gate`, or `idiom`. `summary` says what is wrong and the specific fix; `evidence` is what showed it (the traced path, the command and its output, or the page).
3. One closing fenced `json` block a gate can read: `{"verdict": "pass" | "fail", "critical": n, "high": n, "medium": n, "low": n, "gate": "passed" | "failed" | "not supplied", "notes": [...]}`. `gate` is `"passed"` or `"failed"` by B3, or `"not supplied"` when no checks file was handed over. `notes` holds one line for each rule skipped because it does not fit this work, with why.

When the caller supplies an output schema, fill it through StructuredOutput with the same fields.

**The verdict: one rule.** The verdict is `"pass"` only when all three hold, and `"fail"` otherwise:

- something was reviewed: a change, or paths with their sha;
- no finding is CRITICAL or HIGH;
- `gate` is `"passed"`, or it is `"not supplied"` and the caller said in so many words that no gate applies to this scope, which a note then quotes. A `"failed"` gate is always a fail.

A pipeline reads the verdict and nothing else to call a review clean, so the verdict carries the gate: counts of zero never make a pass on their own. With no checks file at all, as in an ad hoc review, that is not a finding, but the verdict is fail, with the note that the caller must run the gate, unless the caller said no gate applies.

## Fix re-check

On a fix re-check, read only the fix diff and the supplied findings, answer each as closed or open in the closing block (`"verdicts": [{"path", "line", "rule", "status": "closed" | "open"}]`), and report nothing new except a CRITICAL or HIGH on a line the fix changed. A supplied finding still open keeps its severity in the counts: the verdict is `"fail"` while any supplied CRITICAL or HIGH stays open, as well as when a new one is reported.

A round of /review-diff2 is not a fix re-check, and runs git and the gate itself rather than being handed them: it reports every severity on the lines in its round's range. Each finding adds `round` and `to` (`fix` or `bugs card`), and `to`, not the verdict, says whether the round fixes it before it ends; `notes` adds one line saying whether the review stops.
