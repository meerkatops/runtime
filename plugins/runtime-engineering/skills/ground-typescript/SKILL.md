---
name: ground-typescript
description: Best practices for writing well-structured TypeScript and Node.js, grounded in their own documentation and respected guides, read this session. Use for any claim about TypeScript or Node.js, and before writing or reviewing it.
---

# ground-typescript

Base every TypeScript claim on a page read this session, with its URL beside it; the pages are in [sources](references/sources.md).

- Set `strict: true` with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- Set `module: nodenext` and `verbatimModuleSyntax: true`.
- Declare `"type"` and `"exports"` in package.json and use `#` subpath imports for internals.
- Use named exports and export only what other modules use.
- Split each component into entry points, domain logic and data access.
- Prefer `unknown` to `any`, and put explicit types on exported APIs.
- Throw `Error` instances and wrap with `{ cause }`; handle errors centrally.
- Use async/await and attach handlers to unhandled rejections.
- Validate config at startup and each request when it arrives.
- Lint with typescript-eslint `strict-type-checked` and `stylistic-type-checked`.
- Test with `node --test`, mocking external calls and using per-test data.
- Keep functions under 40 lines.

The `typescript-engineer` agent builds by these practices and `typescript-review` judges by them.
