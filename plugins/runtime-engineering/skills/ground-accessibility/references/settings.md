# Display settings: A11 to A14

The settings are there for anyone who wants them and announce nothing to anyone, and someone who never opens them gets a product that is in no way degraded. How to build them is the [Make it yours pattern](https://github.com/meerkatops/runtime/blob/main/patterns/accessibility-make-it-yours/PATTERN.md); these are the rules a reviewer holds them to.

**A11. One accessibility figure, one private panel.**
- Every top bar, guest screens included, carries the accessibility figure (the standard person icon), named "Accessibility". It opens one panel, Make it yours, as a flyout beside it, never a modal and never a profile page, so the page stays in view.
- The defaults change nothing for anyone. Every setting is open to anyone, with no request, approval or proof of need.
- Settings stay in the person's own browser. They are never sent, shown, listed, exported, counted or logged where anyone else can see them, administrators and the product's staff included. The panel says so.
- Each setting is named for what it does ("Larger text", "Less motion"), never for a condition or a person ("dyslexia mode", "for the visually impaired"). Its More text says who it might help: "This might help if some colors look alike to you."
- Each setting applies the moment it changes, with no Save. Reset returns every setting to its default.
- The person's own choice decides. The device's reduced-motion setting is not followed: Less motion is off until the person turns it on, because a device setting made for one app should not change another's.

**A12. The settings, and what each changes.**
1. **Less motion.** Stops animations and sliding panels (A9).
2. **Easier reading.** A typeface made for telling letters apart, larger body text, more space between lines and words up to A8's 1.4.12 values, and a softer, less glaring page in light mode. The spacing goes on running text only, never on nav rows, tiles or control labels.
3. **Easier-to-tell-apart colors.** One hue for actions, selected and good, and one for problems, chosen to differ for every common color-vision type. Links are underlined and chosen items show a check, so nothing relies on hue (A5).
4. **High contrast.** Stronger text, edges and outlines in light and dark: secondary text at 7:1 or more, edges and disabled text at 4.5:1 or more, thicker lines and focus ring. It keeps A5's meanings.
5. **Text size.** Standard, Larger and Largest, as a root size the whole theme scales from, on top of the browser's own size (A8's 1.4.4).

**A13. What is never a setting.** Screen reader and braille support (A1 to A3), captions and visual alerts (A4), keyboard (A2), and color as more than the only signal (A5). Those are on for everyone.

**A14. Every setting is tested like a theme.** A1 holds under each setting alone and under all of them together, in light and in dark. High contrast applies first, then Easier reading and Easier-to-tell-apart colors over it. A setting that breaks a layout or cuts a label off is a floor failure, not a setting failure.
