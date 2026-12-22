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
- Or, in a session, type `/runtime-core:console`. It starts the console, or finds the one already running, and prints its address.
- `RUNTIME_SHELL_PORT` moves it to another port; set it the same for every piece.
- A piece appears in the console when it starts and registers itself. `examples/hello-piece` is a working one to read: its page, its api
  and the files every piece copies.

## One core per machine

A machine runs one runtime-core. A piece lists it as a dependency and never bundles it. The console is found at
`RUNTIME_CORE_ROOT`, else at the plugin folder when its `package.json` is named `@meerkatops/runtime-core`, else through
Claude Code's install record.

## Security model

The console listens on `127.0.0.1` only, so no other machine can reach it. It does not ask who is calling: any other
user account on the same Mac can open the same address and read or change what the console shows, such as your
workspace and project lists. It is meant for single-user machines. Do not run it on a Mac that other people sign in to.

## License

Apache-2.0. See `LICENSE`, `NOTICE` and `dist/THIRD-PARTY-NOTICES`.
