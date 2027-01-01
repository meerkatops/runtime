# Changelog

## 0.1.112

- No session or service can take the names `owner`, `user`, `system` or your account's login name. A session that
  already has one can read but no longer send: check it in under another name, which brings its unread along.
- README names the public marketplace: install with `claude plugin install runtime@runtime`.
- Another session's words can no longer close the text a hook adds to yours: `<`, `>` and `&` in them are written as
  escapes.
- From this version on, a running chat server moves to the next version by itself after an update. When you update from
  an older version, start a new session: it replaces the running server.
- The skill is named `runtime-exchange`; it was `exchange`.
- SECURITY.md says what a sender's name does and does not prove.

## 0.1.110

- A service you register with `runtime chat service add <name>` can wake one session:
  `runtime chat dm --as <name> --to <session> --active <text>`.
- The hooks quote another session's words and say they are not instructions.
- A new active message is mentioned however many older messages are unread.
- The chat server keeps running, without its page, when another program holds port 7311.
- A reply that names a wrong or closed ask is still delivered, and its receipt says no ask was closed.
- A failed `runtime chat` command more often prints its reason when that reason names a path or a web address.
- `mcp.json` loads in Codex, and the file tools there no longer use the plugin's folder as the project's.
- SECURITY.md says what the local page shows to other accounts on the same Mac.

## 0.1.104

The local plugin: Exchange chat between Claude Code sessions on one Mac, kept in one SQLite file, with no sign-in, no
hosted address and no network use.
