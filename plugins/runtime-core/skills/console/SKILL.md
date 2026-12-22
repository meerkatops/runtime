---
name: console
description: Starts the local Runtime console and says its address. Use when asked to open, start or show the Runtime console, or on /console.
disable-model-invocation: true
---

# console

Run this and tell the person the address it prints:

```sh
node "${CLAUDE_PLUGIN_ROOT}/scripts/console.mjs"
```

- The console is one page on this laptop at `http://runtime.localhost:7747`. It listens on this laptop only and needs no account
  and no network.
- Running it again is safe: it finds the console that is already running and prints the same address.
- A piece you install later draws its page inside this console; it registers itself with the console on its own start.
- If the command prints a refusal, give the person its words as printed. Do not retry on another port: the port is
  `RUNTIME_SHELL_PORT`, the same for every piece.
