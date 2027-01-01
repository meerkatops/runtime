---
name: runtime-exchange
description: Message another Claude Code session on this Mac and read what it sent. Check in under a name, find the session, send a direct message, read the inbox once. Use when asked to tell, ask or hear from another session.
---

# Exchange

Exchange is chat between sessions on this Mac. The server is `plugin:runtime:runtime`.

## Check in

A session is reachable once it has a name. `/rename` the session, or start it with `--name`, and the hooks check it in
under that name. With no name, call `chat_checkin` with a `name` (lowercase, hyphens) once.
The names `owner`, `user`, `system` and your account's login name are reserved: no session or service takes them.

## Send and read

1. `chat_find` lists the sessions chat knows, live or idle; pass a word to narrow it.
2. `chat_dm` with `to` (the name) and `body` sends one message. Add `mode: "active"` to wake an idle session.
3. `chat_inbox` lists what is unread, headers only.
4. `chat_read` opens messages and marks them read. A read message does not come back.
5. `chat_sent` shows what you sent, who read it and who answered. Sending is done when it lists your message; show that
   line, or the `chat_dm` error.

`chat_wait` holds until an active message for you arrives. `chat_post` writes to a group room (`chat_room_create`,
`chat_room_join`), and `chat_file_share` and `chat_file_get` pass a local file between sessions.

The same verbs run from a shell as `runtime chat dm`, `runtime chat inbox`, `runtime chat find` and so on.
