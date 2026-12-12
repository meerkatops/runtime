# How a screen is checked: A22 to A24

A screen is done when a headless browser (the Observer, where it is installed) has driven it by A22 and A23 and the accessibility-review agent, applying A22 to A24 to that run, finds nothing critical or high. Anything a tool cannot settle is "needs human", never "met".

**A22. Measure in the running page.**
- Drive every changed page in a headless browser at 1440×900 and 390×844, in the day and night themes, and with all settings on (A14).
- With the Observer, read `observe_design`. Its F2 signs are A8, F4 signs are A7, and F5 signs are A6.
- Read the axe-core results once the observer carries them. axe-core is MPL-2.0 (https://raw.githubusercontent.com/dequelabs/axe-core/develop/LICENSE). Its WCAG 2.2 rules, `target-size` among them, are off by default (https://raw.githubusercontent.com/dequelabs/axe-core/develop/doc/rule-descriptions.md). Run it with the tags wcag2a, wcag2aa, wcag21a, wcag21aa and wcag22aa.
- Deque says axe finds on average 57% of WCAG issues, and marks what it cannot settle "incomplete" for manual review (https://github.com/dequelabs/axe-core). So a clean axe run is never a claim of conformance. Each incomplete result is "needs human".

**A23. Use the page as a keyboard and screen reader user would.**
- Tab through every changed page with `observe_act` press. Every control is reached in a sensible order, shows focus, is never hidden under our own panels, and works with Enter or Space (A2).
- Read the DOM for names, roles and live regions (A3).
- A spoken screen reader pass and a braille pass need a person until a tool can drive one: mark them "needs human", never "met".

**A24. Severity.**
- Critical: a task a keyboard or screen reader user cannot finish, anything that flashes (2.3.1), or a sound with no visual equivalent on an alert.
- High: any other A1 failure on a changed screen, a broken A5 color meaning, or a setting shown to someone other than its owner (A11).
- Medium: below our own defaults but above the floor, such as a target from 24 to 43 px (A7), or a setting named for a condition.
- Low: wording in the statement or ACR (A15 to A17).
