# Runtime build

A way to build one feature at a time with a coding agent, so that it works from end to end before any part of it is finished.

You name something a person should be able to do. The `runtime-build` skill says the story back to you, looks for what already exists, writes the shared types and tests first, and builds the whole thing thin so you can try it. Then it makes one part real at a time and walks the whole feature after each.

## Install

```
/plugin marketplace add https://github.com/meerkatops/runtime.git
/plugin install runtime-build@runtime
```

## Use

```
/runtime-build a visitor books a room and sees the booking on their page
```

If another plugin has a skill of the same name, use `/runtime-build:runtime-build`.

## Works well with

None of these is required.

- **`runtime-rowhouse`**: holds the card for each feature, its parts and their proof. Without it, the skill uses the session's own task list.
- **`runtime-engineering`**: engineer and reviewer agents for Rust, TypeScript, Python and React.
- **A browser tool**, such as the Playwright plugin, so the agent can walk a page itself. Without one, it asks you to walk it.

## License

Apache License 2.0; see LICENSE.
