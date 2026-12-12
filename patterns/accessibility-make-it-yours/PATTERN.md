---
id: accessibility-make-it-yours
title: "Make it yours: an accessibility figure in every top bar that opens private display settings, each applied the moment it changes"
version: 0.2.0
status: proven
license: Apache-2.0
visibility: public
uses: [design-clear-ui, platform-tenancy]
provides: [DisplaySettings]
requires: [Theme, TenantContext]
environment:
  language: []
  runs: both
  cloud_services: []
  local_needs: [a browser]
---

# Make it yours

## Problem

Accessibility kept in a profile page, an "accessibility mode" or a request form goes unfound by the people who need it, tells others that someone needed it, and often makes the product worse for everyone else. A setting named for a condition ("dyslexia mode") makes people choose a label for themselves before they can get help.

## Use when / Do not use when

- **Use when** a product has screens people read, scan or work in for a while.
- **Do not use when** the floor is not met yet. Keyboard, screen reader names, captions, contrast and color never being the only signal come first, for everyone, and are never settings.

## Environment

Runs in the browser, with one small record per person on the product's server: the settings change the product's own theme, follow a signed-in person to every device, and stay in the browser for a guest.

## Solution

Every top bar, signed in or not, carries the accessibility figure (the standard person icon). It opens **Make it yours**, a flyout beside the figure, not a modal, so the page stays in view and shows each change as it is made. The panel holds a few switches and two short choices (motion and text size), each named for what it does, with one plain line on what it changes and a **More** link that says who it might help.

```
top bar ─► figure ─► flyout: Make it yours
                       switches + choices ─► theme rebuilt ─► page changes now
                                          └─► saved with the person's account
                       Reset · Accessibility statement
```

## Ports

- **DisplaySettings.read() → settings; change(one setting) → settings; reset() → settings.** A change rebuilds the theme at once.
- Required: a **Theme** the whole product draws from (colors, type, spacing, focus ring, motion), so one setting changes every screen; **TenantContext** ([platform-tenancy](../platform-tenancy/PATTERN.md)), so a person's settings are read and written only as that person.

## Rules

1. **One figure, the same place in every top bar,** guest screens included, with a tooltip and an accessible name of "Accessibility", so it is found without being looked for.
2. **A flyout, never a modal.** Opening it moves focus to its title; Escape and Close return focus to the figure; a click outside closes it. It fits a phone and scrolls inside when larger text makes it taller.
3. **Each setting is named for what it does**, never for a condition or a person, and its More text says who it might help ("This might help if some colors look alike to you").
4. **Each setting applies the moment it changes,** with no Save, so the person sees the effect and can undo it at once. Reset returns every setting to the default and is disabled when nothing has changed.
5. **The defaults change nothing for anyone:** the product looks and moves as designed until the person chooses otherwise, and nothing is degraded for someone who never opens the panel.
6. **Private, and they follow the person.** Signed in, the settings are one record keyed by tenant and person, and load on every device the person uses; a guest's stay in the browser and move to the account at sign-in. They are never shown, listed, exported, counted or logged where another person could see them, administrators included. The panel says so.
7. **Read stored settings as outside input:** anything the product did not write reads as the default, setting by setting, and a browser that refuses storage keeps the settings for the visit.
8. **Each change is announced to screen readers only,** through a polite live region ("High contrast on"). A screen reader speaks it; nothing is shown or played for anyone else.
9. **The settings, and what each changes:**
   - **Motion:** On, Off, or Match device, as a light and dark choice offers. On is the default, because a device setting made long ago, or for another app, should not freeze this one; Match device follows the device's reduced-motion setting. Off stops animations and sliding panels.
   - **Easier reading:** a typeface made for telling letters apart (for example Atkinson Hyperlegible), larger body text, more space between lines and words, and a softer, less glaring page in light mode. The spacing goes on running text only, never on nav rows, tiles or control labels, where it cuts words off.
   - **Easier-to-tell-apart colors:** one hue for actions, selected and good, and one for problems, chosen to differ for every common color-vision type (for example blue and orange). Links are underlined, and chosen items show a check, so nothing relies on hue. The logo keeps its brand color.
   - **High contrast:** stronger text, edges and outlines, in light and dark: secondary text at 7:1 or more, edges and disabled text at 4.5:1 or more, 2-pixel lines and a 3-pixel focus ring.
   - **Text size:** Standard, Larger and Largest, as a root size the whole theme scales from, on top of the browser's own size.
10. **Settings combine.** High contrast applies first, then Easier reading and Easier-to-tell-apart colors over it, and each pairing is tested.
11. **The panel links to the Accessibility statement,** which says what the product meets and how to report a barrier.

## Conformance

1. **Given** any screen, **when** a keyboard user tabs to the figure and presses Enter, **then** the panel opens with focus on its title, and Escape returns focus to the figure.
2. **Given** the panel open, **when** a setting changes, **then** the page behind changes at once, and Reset becomes available.
3. **Given** every setting on together, in light and in dark, **when** the screens are checked, **then** every contrast and focus rule still holds and no label is cut off.
4. **Given** stored settings written by something else, **when** the page loads, **then** each unknown value reads as its default.
5. **Given** two people, **when** one asks for the other's settings by any route, **then** it is refused, and no screen, export or log shows them.
6. **Given** the browser's forced-colors mode, **when** the panel opens, **then** every switch, its state and each chosen item's check stay visible.
7. **Given** Motion set to Match device and the device set to reduce motion, **when** a panel slides, **then** it appears without moving.

## Swap points

Replace the icon set, the typeface and the colors with the product's own; keep every rule.

## Sources

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): resize text (1.4.4), contrast minimum and enhanced (1.4.3, 1.4.6), non-text contrast (1.4.11), text spacing (1.4.12), use of color (1.4.1), focus visible (2.4.7), animation from interactions (2.3.3).
- [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/): a typeface designed for legibility for low-vision readers.
- [ARIA dialog role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/dialog_role): a non-modal dialog, its label, and where focus goes.

## Known gaps

- Calmer alerts and spoken guidance are not covered.
