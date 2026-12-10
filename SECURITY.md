# Security policy

Cairnlight is a hackathon project and not deployed on a public chain, so there is no live money to protect yet. I still want to hear about problems, especially in the realm (`gno/r/cairnlight/v0`) and the verifier sandbox (`cmd/cairnlight/verify.go`).

## Reporting

Please use GitHub's private vulnerability reporting on this repository (Security tab, "Report a vulnerability"). If that is switched off, open an issue that says you have a security report and leave out the details; I will arrange a private channel. Please do not post an exploit in a public issue.

I cannot promise a response time. This is a one-person project and I will answer when I can.

## What counts

- A way to move or lock money the realm holds that its rules say is impossible (see [`docs/security.md`](docs/security.md)).
- A way to make `cairnlight verify` or `seed` run code outside its throwaway directory, read the caller's environment or hold a key.
- A way for card text to escape the data fields in the MCP server's answers.
- A way to name someone else as the author or verifier of a call.

Known weaknesses, such as collusion between addresses of one person, are listed in `docs/security.md` and `docs/realm.md`; reports about those are still welcome if you have an idea to fix them, but they are not new findings.

## Supported versions

Only the latest commit on `main`.
