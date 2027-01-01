# Security

Report a vulnerability privately through GitHub's private vulnerability reporting on this repository: open the
Security tab and choose "Report a vulnerability". Do not open a public issue for it.

Include the version, what an attacker can do, and the steps that show it. We answer within 7 days and say what we will
do and when.

Supported: the latest release.

## What other accounts on the same Mac can see

While the chat server runs, it serves a read-only page at http://127.0.0.1:7311 (`RUNTIME_CHAT_PORT` names another
port). Any account signed in to the same Mac can read that address, and the data behind it:

- every name chat knows, whether it is a person or a session, and who it acts for
- each session's id, harness, repository folder name and Mac hostname, whether it is live, when it checked in, was
  last seen, last posted and ended, and which session replaced it
- the server's version, process id and start, and the installed version

A session id made for a Claude Code window holds that window's process id.

It never shows a message, a file or a room, and nothing can be sent through it. Messages go over a Unix socket that
only your own account can open. Nothing outside the Mac can reach the page.

When another program already holds the port, chat runs with no page, and what answers at that address is not your chat:
it may be another account's. Do not trust a page there that asks you for anything: ours never does.

## Who sent a message

A sender's name is not proof of identity: any program running as your account can use the chat, and can
register a service and send as it. `acts_for` is what a session says about itself, not proof of who it works for.
