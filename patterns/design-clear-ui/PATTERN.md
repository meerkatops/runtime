---
id: design-clear-ui
title: A screen anyone can use on sight, with no manual, that still shows everything it needs to
version: 0.1.0
status: designed
license: Apache-2.0
visibility: public                # public | private: marked for, not where it is published
uses: []
provides: [DesignReview]
requires: []
environment:
  language: []
  runs: unknown
  cloud: []
  local_needs: []
---

# Clear, minimal design

## Problem

Software grows by addition. Each new need adds a column, a button, a banner, a help link, a setting. No single
addition looks harmful, so nobody removes anything, and the screen ends up needing a manual: people miss the one thing
they came to do, misread the numbers, and ask for training. Adding a tutorial treats the symptom. The cure is to
design so that the screen explains itself.

## Use when / Do not use when

- **Use when** designing or reviewing any screen, page, report, chart, form or message a person will read.
- **Do not use when** never. Brand colors, type and layout belong to the product's own design system; this pattern
  is the standard every design system is judged against, not a replacement for one.

## Environment

Any language and any platform. Nothing to install: it is a standard and a review.

## Solution

Three designers, each with a public body of work, define the standard. Their ideas are distilled here, then joined
into one test.

**Edward Tufte: show the data, and only the data.** Tufte's work is about showing a lot of information clearly in
one view. His sparkline is "a small intense, simple, word-sized graphic with typographic resolution": a trend the
size of a word, placed beside the number it explains, so a reader sees the history without opening a chart. His rule
is "design minimization, not data minimization": strip away decoration, borders, shading and chart furniture, and
keep the data. "Placed in the relevant context, a single number gains meaning." In practice:

- Put a number next to what it should be compared with: last week, the target, the rest of the group.
- Prefer a small trend beside the number to a separate chart on another screen.
- Every mark on the screen is either data or helps read the data. Remove the rest.

**Dieter Rams: everything has a purpose.** Rams's ten principles for good design end with "good design is as little
design as possible." Good design makes a product useful, understandable, unobtrusive, honest and thorough down to the
last detail. In practice:

- Every element earns its place by doing a job a person needs. If no one would miss it, delete it.
- The screen reveals how it works by how it is arranged; it does not need labels explaining labels.
- It never claims more than it does: no button for a feature that is not there, no status that is not true.
- Details are finished: alignment, spacing, empty states, error messages and the last row of every table.

**Jony Ive: no instruction manual needed.** The first iPod (2001), designed by Apple's industrial design team with
Ive as design director, put a whole music library under one thumb: a single scroll wheel that you turn to move
through a list, with a few buttons around it and one in the center to choose. Apple described it as letting you
"hold and operate iPod with just one hand." Turning the wheel moved the list and pressing the center chose: the
control showed how it worked. In practice:

- One obvious way to do the main thing, visible without searching.
- The control looks like what it does, and responds the moment it is touched.
- Fewer, deeper controls beat many shallow ones.

**The fourth-grader test.** Join the three into one test: a ten-year-old sits down in front of the screen with no
help and can say what it is for, find the main action and do it. Then show it to Tufte, Rams and Ive: each would say
nothing is missing and nothing is extra. Tufte keeps the screen from being empty; Rams and Ive keep it from being
crowded. Both halves must pass.

- **Words at a fourth-grade reading level.** Short sentences, everyday words, one idea per sentence. Measure it with
  a readability score, such as the Flesch-Kincaid grade level.
- **Show, at a fourth-grade level.** A picture, a trend or a single number before a table; a table only when a
  person must compare rows.
- **Do not overload.** Not too much data, not too many columns, not too much text. Show what answers the question;
  put the rest one click away.

## Ports

| Port | Operation | Gives |
|---|---|---|
| DesignReview (provided) | `review(screen, mainTask)` | → pass or fail per rule below, each failure with the element and the fix |

## Rules

1. **One primary action per screen,** and it is the most visible thing on it. Everything else is secondary.
2. **Every element has a job.** An element no one would miss is removed, because each one costs every reader time.
3. **No manual, no tour, no tooltip needed for the main task,** because a person who must be taught will not return.
4. **Data in context:** a number sits beside what it is compared with; a trend sits beside the number.
5. **Decoration is removed, data is kept:** no borders, shadows, gradients or icons that carry no meaning.
6. **Words are short and plain,** at about a fourth-grade reading level, measured, not guessed.
7. **Progressive disclosure:** the answer first; detail one click away; the full record one more click away. Nothing
   is lost by being simpler.
8. **Honest states:** empty, loading, partial and failed each look different and say so in words.
9. **The screen works at phone width** as well as on a desktop, with the primary action still visible.

## Conformance

1. **Given** the screen and its main task, **when** a person who has never seen it is given no help, **then** they
   name the screen's purpose and complete the main task.
2. **Given** the screen, **then** exactly one action is styled as primary.
3. **Given** each element on the screen, **when** a reviewer asks what job it does, **then** each has an answer; any
   without one is removed.
4. **Given** the screen's text, **then** its readability score is at or below grade 4.
5. **Given** a number on the screen, **then** what it is compared with is visible beside it.
6. **Given** the screen empty, loading, partly loaded and failed, **then** each state is visibly different and says
   what happened in words.
7. **Given** a phone-width view, **then** the primary action is visible without scrolling sideways.

## Swap points

- **Swappable:** the brand, colors, fonts, component library and layout grid.
- **Never swapped:** the fourth-grader test, one primary action, every element has a job, data in context.

## Sources

- Dieter Rams, ten principles for good design (Vitsœ): https://www.vitsoe.com/us/about/good-design
- Edward Tufte, sparkline theory and practice: https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/
- Apple, "Apple Presents iPod" (2001): https://www.apple.com/newsroom/2001/10/23Apple-Presents-iPod/
- The Museum of Modern Art, iPod (Jonathan Ive, Apple Industrial Design Group): https://www.moma.org/collection/works/89465
- U.S. General Services Administration, plain language guide: https://digital.gov/guides/plain-language

## Known gaps

- The fourth-grade reading level is a chosen standard, stricter than common public-writing targets; no formal source
  sets it.
- The conformance cases need people to run them; only case 4 and parts of 2 and 7 can be checked by a script.
