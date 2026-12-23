# Security

Report a vulnerability privately through GitHub's private vulnerability reporting on this repository: open the
Security tab and choose "Report a vulnerability". Do not open a public issue for it.

Include the version, what an attacker can do, and the steps that show it. We answer within 7 days and say what we will
do and when.

Supported: the latest release.

## Security model

runtime-core's console listens on the loopback addresses (`127.0.0.1` and `::1`) only, so no other machine can reach it.
It answers only your own account's processes: when a connection opens, it asks the system whose process is at the other
end, with `lsof` on macOS and `/proc` on Linux, and refuses it when the answer is not your account or cannot be had. On
other systems it refuses every connection. Before it sends its token to a piece, or a piece registers, the same check is
made of whoever holds that port.

It also says it is alive on a socket in its private folder, which only your account can open.

There is no password or cookie to keep. Programs you run as yourself can still reach the console, and an administrator
of the computer can always act as you.
