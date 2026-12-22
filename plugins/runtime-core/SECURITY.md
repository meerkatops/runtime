# Security

Report a vulnerability privately through GitHub's private vulnerability reporting on this repository: open the
Security tab and choose "Report a vulnerability". Do not open a public issue for it.

Include the version, what an attacker can do, and the steps that show it. We answer within 7 days and say what we will
do and when.

Supported: the latest release.

## Security model

runtime-core's console listens on `127.0.0.1` only, so no other machine can reach it. It does not ask who is calling: any other
user account on the same Mac can open the same address and read or change what the console shows, such as your
workspace and project lists. It is meant for single-user machines. Do not run it on a Mac that other people sign in to.
