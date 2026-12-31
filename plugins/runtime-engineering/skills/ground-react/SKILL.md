---
name: ground-react
description: Best practices for building React front ends with Next.js, Material UI and MUI X Data Grid, grounded in their own documentation, read this session. Use for any claim about React, Next.js, MUI or front-end accessibility, and before writing or reviewing a front end.
---

# ground-react

Base every React claim on a page read this session, with its URL beside it; the pages are in [sources](references/sources.md). When a page cannot be read or does not cover a claim, mark the claim as belief.

- In an app with a server, fetch in Server Components, parallelize requests and stream slow parts with Suspense.
- Mark only interactive leaf files `"use client"` and render every provider except the root theme as deep as possible.
- Use effects only to sync with external systems, with cleanup for fetches; never chain effects that set state to trigger one another.
- Load data fetched in the browser through one shared cache, one TanStack Query `QueryClient` in a client app: one query key per resource, `staleTime` at least the refresh interval so a second mount reads the cache, and one `refetchInterval` in place of hand-written poll hooks.
- Turn the React Compiler on and lint with `eslint-plugin-react-hooks`'s `recommended` preset.
- Keep each context value stable: a provider passes memoized objects and functions, or the compiler memoizes them.
- Show loading as words or a still skeleton (`<Skeleton animation={false} />`), never a spinner that draws every frame.
- Build one `createTheme` with `ThemeProvider` at the root and enable `cssVariables`.
- Define Data Grid columns, slots and props outside the component or memoize them.
- Set `rowHeader` on the identifying Data Grid column and manage inner tab stops in `renderCell`.
- Meet WCAG 1.4.3 (4.5:1 text) and 1.4.11 (3:1 interface), and hold LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 at p75.
- Test as a user does, querying by role first and by test ID last.
- Prove each changed page on a built bundle: no repeated renders or fetches, and LCP and CLS within the limits above. Report pass or fail with the command run and its output; a check that errored or did not run is not a pass.

The `react-engineer` agent builds by these practices and `react-review` judges by them.
