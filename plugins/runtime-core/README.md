# runtime-core

The local Runtime console. One page on your laptop, at `http://runtime.localhost:7747`, draws each installed Runtime piece
inside one frame. This plugin holds the console and nothing else: no account, no sign-in, no hosted address and no
network use. It starts with no pieces.

## Install

You need Claude Code and Node 22.15 or newer. In a terminal, add the marketplace and install the plugin:

```sh
claude plugin marketplace add meerkatops/runtime
claude plugin install runtime-core@runtime
```

The first line adds the public marketplace named `runtime` from the GitHub repository `meerkatops/runtime`. The second installs the
`runtime-core` plugin from it.

## Open the console

- Start a new Claude Code session. The plugin starts the console in the background, and you open it at
  `http://runtime.localhost:7747` in a browser. If the name does not resolve, `http://127.0.0.1:7747` opens the same page.
- Or, in a session, ask Claude to open the Runtime console, or type `/runtime-core:runtime-console`. It starts the console, or finds
  the one already running, and prints its address.
- `RUNTIME_SHELL_PORT` moves it to another port; set it the same for every piece.
- The menu comes only from the installed pieces' own manifests. A piece's one-color SVG icon (`currentColor` or black)
  takes the menu's text color; an icon with other colors is drawn as its file has them. Uninstalling a plugin takes its
  rows away, even while its process still runs.
- A piece appears in the console when it starts and registers itself. `examples/hello-piece` is a working one to read: its page, its api
  and the files every piece copies.

## One core per machine

A machine runs one runtime-core. A piece lists it as a dependency and never bundles it. The console is found at
`RUNTIME_CORE_ROOT`, else at the plugin folder when its `package.json` is named `@meerkatops/runtime-core`, else through
Claude Code's install record.

## Security model

The console listens on the loopback addresses only, so no other machine can reach it. It answers only your own account's
processes, on macOS and Linux. Programs you run as yourself can still reach it, and an administrator of the computer can
always act as you. See `SECURITY.md`.

## License

Apache-2.0. See `LICENSE`, `NOTICE` and `dist/THIRD-PARTY-NOTICES`.
