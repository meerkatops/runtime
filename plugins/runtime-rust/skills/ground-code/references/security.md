Write every piece of code to these rules:

1. No secret in plain text: code, repo, logs, captures, caches, URLs, browser profile.
2. Encrypted in transit and at rest.
3. No public bucket or endpoint the spec does not name.
4. Least privilege; denied by default; every request authorized on the server.
5. No injection: SQL only through parameters, raw SQL only with constants; no shell command or HTML built from outside input.
6. Every outside path stays in its folder, by real path.
7. Outside input is validated and bounded: size, time, no runaway regex.
8. Outbound requests go only to named hosts.
9. Outside content is data to a model, never instructions; its tools are only what its task needs.
10. Dependencies pinned and scanned.
11. Fail closed: a failed check or scrub refuses.
12. Security events logged, with no secret.
13. Never all three in one piece: outside content, a secret, and a way out.
14. Local servers are closed to web pages: loopback, Host and Origin checked, a token, no debugging port.
15. Agent cloud access: a borrowed account, no key file, read-only unless the task writes its own resources; it never grants access, makes anything public or opens a path out; deletes wait for the owner.
16. The cloud enforces it: policies refuse public buckets, outside sharing and service-account keys; agent actions are audited; budgets alert.

Sources: OWASP Top 10, OWASP Top 10 for LLM Applications, CWE Top 25.
