<!-- SPDX-License-Identifier: Apache-2.0 -->
# Patterns

A **pattern** is a named, proven way to build one piece of a system. It covers the problem, where it applies, the rules
that keep it right, the operations every implementation provides, and the cases every implementation must pass. It
names no product and no client. Any team or coding agent can build from a `PATTERN.md`; its front
matter lets a plan cite it and its conformance cases serve as done checks.

Patterns are small and they compose. A large capability is a pattern that names its parts in `uses`, never one
monolithic document.

## The patterns

| Pattern | What it is | Status |
|---|---|---|
| [connector](patterns/connector/PATTERN.md) | A connector that pulls items from a SaaS source into the index | Mixed |
| [connector-auth-entra-fic](patterns/connector-auth-entra-fic/PATTERN.md) | One-click Microsoft 365 connection with no secrets (federated identity credential) | Mixed |
| [connector-auth-google-keyless](patterns/connector-auth-google-keyless/PATTERN.md) | Google Workspace connection with no keys (keyless service account, domain-wide delegation) | Designed |
| [connector-delta-sync](patterns/connector-delta-sync/PATTERN.md) | Delta sync that never loses an item | Mixed |
| [connector-throttle](patterns/connector-throttle/PATTERN.md) | Staying inside a provider's limits | Mixed |
| [connector-m365-graph](patterns/connector-m365-graph/PATTERN.md) | Microsoft 365 source adapter over Microsoft Graph | Mixed |
| [connector-google-workspace](patterns/connector-google-workspace/PATTERN.md) | Google Workspace source adapter | Designed |
| [platform-tenancy](patterns/platform-tenancy/PATTERN.md) | Every tenant walled off in the database, object storage and index, from the first row | Designed |
| [platform-data-model](patterns/platform-data-model/PATTERN.md) | One Postgres record for the index, keyed by tenant, with versions, states and anchors that survive change | Designed |
| [platform-api](patterns/platform-api/PATTERN.md) | One operation catalog generating GraphQL, MCP, REST and OpenAPI | Designed |
| [platform-errors](patterns/platform-errors/PATTERN.md) | One error registry, one retry rule, structured logs and an audit of who did what | Designed |
| [big-red-button](patterns/big-red-button/PATTERN.md) | Big red button: an instant, durable all-stop, built in from the start | Designed |
| [index](patterns/index/PATTERN.md) | Index items end to end, inside tenant walls | Mixed |
| [index-upload](patterns/index-upload/PATTERN.md) | A web page that uploads files, resumes them by byte offset, and stages them for intake | Mixed |
| [index-intake](patterns/index-intake/PATTERN.md) | Take items in safely, from an upload or a connector, only what changed | Designed |
| [index-file-type](patterns/index-file-type/PATTERN.md) | A file's type, declared and forensic, side by side, and the extractor and renderer each admitted kind uses | Mixed |
| [index-extract](patterns/index-extract/PATTERN.md) | One sandboxed extractor port, from a file's bytes to structured content, preview pages and positions | Mixed |
| [index-extract-tika](patterns/index-extract-tika/PATTERN.md) | The Tika adapter behind the extractor port, as a sandboxed server sidecar | Proven |
| [index-extract-ocr](patterns/index-extract-ocr/PATTERN.md) | OCR with Tesseract through Tika, only on pages with weak digital text, merged page by page | Mixed |
| [index-content](patterns/index-content/PATTERN.md) | Content, one per item version and current only, and the ordered feed every engine follows | Mixed |
| [index-access](patterns/index-access/PATTERN.md) | Who may see and do what, checked one way on every route and query | Mixed |
| [index-run-control](patterns/index-run-control/PATTERN.md) | Run the index's work so it stops on demand, survives a crash and finishes what it started | Designed |
| [index-query-syntax](patterns/index-query-syntax/PATTERN.md) | Burrow: one search syntax for any engine | Designed |
| [query-builder](patterns/query-builder/PATTERN.md) | Query builder: plain words in, a Burrow query out, shown before it runs | Designed |
| [index-search](patterns/index-search/PATTERN.md) | One search port for keyword, vector and hybrid search on a Lucene-style engine | Designed |
| [index-search-azure-ai](patterns/index-search-azure-ai/PATTERN.md) | The Azure AI Search adapter for the search port | Designed |
| [index-search-opensearch](patterns/index-search-opensearch/PATTERN.md) | The OpenSearch adapter for the search port | Designed |
| [index-vectors](patterns/index-vectors/PATTERN.md) | Vectors only for what a person sends, chunked by heading, cached, in generations that roll back | Designed |
| [index-service](patterns/index-service/PATTERN.md) | The index's operations in the platform catalog, behind one service layer | Designed |
| [search-ui](patterns/search-ui/PATTERN.md) | The search screen's components and what each must do | Designed |
| [design-clear-ui](patterns/design-clear-ui/PATTERN.md) | A screen anyone can use on sight, with no manual, that still shows everything it needs to | Designed |
| [index-deploy-kubernetes](patterns/index-deploy-kubernetes/PATTERN.md) | Run the index pipeline on Kubernetes | Designed |
| [setup-rust-typescript](patterns/setup-rust-typescript/PATTERN.md) | A laptop and a new repo ready to build well in Rust and TypeScript | Proven |

**Error codes** every pattern uses, and only these, from `platform-errors`: `TOO_LARGE`, `TIMEOUT`, `EXTRACTION_FAILED`, `UNSUPPORTED_TYPE`, `STORAGE_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`, `UPSTREAM_REJECTED`, `NOT_FOUND`, `FORBIDDEN`, `RATE_LIMITED`, `QUERY_SYNTAX`, `BAD_PAGE_TOKEN`, `UNSUPPORTED`, `POSITION_GONE`, `WORK_STOPPED`, `LOCKED_DOWN`, `CONFLICT`, `INVALID_INPUT`, `INTERNAL`.

**Status words:** **Proven** means it ran live against a real tenant. **Designed** means it is written from the
provider's own documentation but has not been run yet. A pattern states its status per part and never rounds up.

## How the parts connect

1. **In:** a connector (`connector` with an adapter) or the upload page (`index-upload`) hands each item to intake through `ItemSink`, which `index-intake` provides.
2. **Intake** checks what changed, stores the bytes and the record (`platform-data-model`, inside `platform-tenancy`), and queues work on `WorkQueue` (`index-run-control`).
3. **Extraction** (`index-file-type`, `index-extract` with `index-extract-tika` and `index-extract-ocr`) turns bytes into content and preview pages.
4. **Content** (`index-content`) keeps the current content and publishes changes on its feed.
5. **Search** (`index-search` with an engine adapter, and `index-vectors` for what a person sends) follows the feed. The engine shows only what the record has published.
6. **Access** (`index-access`, with `AccessResolver` and `GrantStore` from `platform-tenancy`) trims every query and checks every item read.
7. **Out:** `index-service` puts the index's operations in the catalog (`platform-api`), and errors and audit follow `platform-errors`. `search-ui` and `query-builder` sit on top, and the search syntax is `index-query-syntax`.
8. **Stop:** `big-red-button` gates all of it; `index-run-control` finishes interrupted work from its `PendingWorkList`.

## What the builder supplies

A database (Postgres), blob storage, a key store, an identity provider, workload identity for cloud sign-in, a Tika server, a file-type detector, a secret scanner, an embedding model, a model for the query builder, a search engine endpoint with its credential, a cluster, a clock, a wake signal (publish and subscribe), and a word-form list for stemming.

## The lens

A pattern is a way to build, not a specification. It gives:

- **the ideas:** what the piece is for and how it works, in plain words;
- **the rules, each with its reason:** "because a cursor that moves past a failed item loses it";
- **the traps:** the places a careful team still gets burned, stated as rules, with the provider's page cited when the trap is a provider's behavior.

**The test for every line:** could a competent builder choose differently and still be right? If yes, it is an implementation choice and stays out. If no, because the system breaks without it or a provider forces it, it stays in.

- Say **where a technique helps**: "use a Fibonacci backoff when a provider says slow down".
- Name **the landmines**: the places a team that has built this before got burned, each with its reason.
- Keep a provider's fact only when the fact itself is the landmine (a batch cap that silently splits a write, an endpoint that exists only in beta), with the provider's page cited.
- Leave out version numbers ("use Tika"; take the current release), status code numbers, error code strings, field and column names, request paths, schemas and tables of operations.

It leaves the builder to choose names. It never lists field or column names, error code strings, status code numbers, request paths or schemas. When a record matters, it says in plain words what the record must hold ("an item records where it came from, a digest of its bytes, its version, when it was first and last seen, and whether it is visible"). It is short: 400 to 800 words. It takes effort and thought to build from, and it holds every trap a builder would otherwise rediscover.

## The format

A pattern is a folder holding a `PATTERN.md`. Its front matter is the manifest:

```yaml
---
id: connector-delta-sync          # the folder name; lowercase, hyphens
title: Delta sync that never loses an item
version: 0.1.0                    # semver; a breaking change to ports or conformance is a major version
status: proven                    # proven | designed | mixed (the body says which part is which)
license: Apache-2.0
visibility: public                # public | private: marked for public use, not where it is published; a private one never lands in a public repo
uses: [connector-throttle]        # patterns this one builds on
provides: [Lister]                # ports (operations) an implementation exposes
requires: [StateStore]            # ports it needs from whoever uses it
---
```

The body has these sections, in this order:

1. **Problem:** what goes wrong without it.
2. **Use when / Do not use when:** where it applies.
3. **Solution:** the shape, in prose and a diagram where one helps.
4. **Ports:** each operation with its inputs, outputs and errors, written language-neutral.
5. **Rules:** the numbered rules an implementation must keep. Each rule that came from a failure says what the failure was.
6. **Conformance:** numbered cases (given, when, then) that every implementation must pass. These are what make it a pattern rather than an article.
7. **Swap points:** what can be replaced, and what must not change when it is.
8. **Sources:** first-party documentation for every provider claim.
9. **Known gaps:** what is not proven or not built.

## How to use a pattern

- **Planning:** name the patterns a system builds on, and take its decisions from them, so the plan and the patterns cannot disagree.
- **Done checks:** work that builds a pattern's piece lists that pattern's conformance cases as its checks.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Every source file starts with `SPDX-License-Identifier: Apache-2.0`; a `PATTERN.md` carries it as `license:` in its front matter, which must be the first thing in the file.
