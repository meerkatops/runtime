---
name: ground-accessibility
description: Grounds every accessibility claim in the standard's own page, read this session, and sets the rules for the floor every screen meets, the private display settings, map content as lists, and the Accessibility statement and self-assessed ACR. For the engineer who builds a screen and the reviewer who checks it. Use for any UI, color, keyboard, screen reader, caption, target size or display-settings work, and on "is this accessible", WCAG, Section 508, ADA Title II, VPAT or ACR.
---

# ground-accessibility

Base every standard or legal claim on a page read in this session, and write its URL beside the claim.

1. Read the page the rule cites, listed in [sources](references/sources.md), with curl or WebFetch. A fact from a page you could not read is "unverified", never stated as true.
2. The rules each have a stable id. Cite the id; never restate the rule.
   - A1 to A10, the floor every screen meets from its first build: [floor](references/floor.md).
   - A11 to A14, display settings: [settings](references/settings.md).
   - A15 to A19, the statement and the ACR: [statement-acr](references/statement-acr.md).
   - A20 and A21, map content as lists: [map-as-list](references/map-as-list.md).
   - A22 to A24, how a screen is checked, when it is done and how severe a finding is: [check](references/check.md).
3. Colors and their meanings are the product's brand tokens. Never change a color or a meaning without the product's owner: a token that fails a check stays as it is, and the finding names the token, the failing pair and its contrast ratio.
