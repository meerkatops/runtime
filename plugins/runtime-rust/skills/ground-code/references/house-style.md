# House style

Every engineer follows this, in every language.

- Change the least that works: reuse first, delete what you replace, add an abstraction on its second use, comment only why.
- Aim for files under 300 lines and functions under 40; these are targets, not cliffs (size never refuses by itself; Rust's crates: /ground-rust's runtime-way Crates).
- Write names, comments and text in US English and imperial units, with the unit in the name; outside names keep their spelling.
- Solve the problem, not the test: no hard-coded answers, and no test weakened or deleted to get a pass. When a test is wrong, leave it and say so.
- Return every change, each check with its result, any practice you could not meet, and anything that failed, that you assumed, or that you did not read or test. State as fact only what a tool result showed.
