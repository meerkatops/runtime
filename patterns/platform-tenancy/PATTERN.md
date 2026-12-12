---
id: platform-tenancy
title: Every tenant walled off in the database, object storage and index, from the first row
version: 1.1.0
status: designed
license: Apache-2.0
visibility: public
uses: [platform-data-model, platform-errors, platform-permissions]
provides: [TenantContext, CrossTenantOps, TenantLimits, UsageMeter]
requires: [Database, BlobStore, SearchIndex, IdentityProvider]
environment:
  language: []
  runs: unknown
  cloud_services: []
  local_needs: [a Postgres database, object storage, a search engine, an identity service]
---

# Tenancy

## Problem

A forgotten scope check can expose another tenant's records, files, search results, counts, or cached content. Isolation must survive pooled connections, background workers, administrative work, and interrupted removal.

## Use when / Do not use when

Use when storing data for independent organizations, including an installation with one tenant. Do not use when every participant intentionally shares one security boundary.

## Environment

A transactional database with forced row-level security, object storage, a search engine, and a supplied identity service.

## Solution

Establish tenant context from verified identity and current membership before opening access. Bind that context to one transaction. Every record and relationship belongs to a tenant; every stored object, staging area, derivative, cache entry, and engine document belongs to the same boundary.

Keep ordinary access separate from exceptional cross-tenant work. A narrow privileged service handles job claims, deployment stop checks, usage roll-ups, and tenant removal. It exposes approved actions rather than unrestricted database access.

## Ports

- TenantContext.establish(credential, tenant) → scope, or refused; it also builds every storage location for that scope.
- CrossTenantOps.run(approved action) → its result, with an audit entry; never arbitrary database work.
- TenantLimits.reserve(tenant, cost) → reservation, or refused; budgets are held per tenant.
- UsageMeter.record(tenant, usage) → nothing; it never changes an admission decision.
- Required: a Database with transactions and forced row isolation; a BlobStore holding objects within tenant boundaries; a SearchIndex that stores the tenant on every document and filters every query, count and facet by it ([index-search](../index-search/PATTERN.md)); an IdentityProvider that verifies people, membership and the first administrator.

## Rules

1. Verify credential authenticity, intended recipient, validity, and current membership before selecting a tenant, because possession of a tenant reference proves no authority. A person choosing among memberships must have the chosen membership verified.
2. Provision the first administrator through a trusted, single-use bootstrap bound to the verified organization and person, because open self-promotion defeats every later grant. Keep operator authority separate; administrators may delegate only within their authorized tenant and scope.
3. Set scope for each transaction and deny absent or malformed context, because pooled connections outlive requests. Transaction-local settings end with their transaction. [Transaction settings](https://www.postgresql.org/docs/current/sql-set.html).
4. Force row isolation on every tenant-owned record and relationship, because owner access otherwise escapes ordinary policies. Ordinary application roles must lack bypass privileges and any route to assume privileged ownership. [Row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html), [forced isolation](https://www.postgresql.org/docs/current/sql-altertable.html).
5. Give exceptional routines only the bypass authority needed under forced isolation, because running with an owner's privileges alone does not establish cross-tenant visibility. Use a non-login owner, fixed trusted name resolution, restricted invocation, bounded actions, and audits; callers cannot assume its identity or submit arbitrary database work. [Privileged routines](https://www.postgresql.org/docs/current/sql-createfunction.html), [bypass behavior](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).
6. Build all storage locations through tenant context, including uploads, render caches, and vector caches, because an untracked staging area escapes isolation and removal.
7. Apply the same scope to search, counts, facets, progress, and diagnostics, because aggregates disclose data too.
8. Reserve limits atomically before costly work and measure actual usage, because concurrent requests and false size declarations bypass advisory checks. Metering failures must not change authorization.
9. Record tenant removal durably and cover every artifact and retained generation, because a crash or restored backup must not revive removed data. Preserve removal evidence through recovery.
10. Nest scopes in at most three levels: the tenant (who bought it; what must never leak), a workspace inside it (what a person is doing now), and a project (who owns a record). Store each record once, at the highest scope that owns it, read by every scope below, because a copy per scope drifts. Sharing sideways is a grant on the one record, never a copy ([platform-permissions](../platform-permissions/PATTERN.md)).
11. Give every store its own enforcing control and a test that refuses another tenant's read and write, because a name prefix alone is not isolation: objects under a tenant's path, read with one shared credential, are one wrong path from another tenant. Keys start with the tenant and hold only ids that never change, never names or titles.
12. Read every setting through one resolver that returns the value and the layer it came from (product default, tenant, then run), with bounds on each, because a tenant's value in shared code or a second store leaks into every other tenant. A missing value is refused, naming its key.
13. Mark each record real or practice in its own field, kept apart from scope, because practice and generated data must never be counted, billed or exported as real.

## Conformance

1. Given absent context, a forged credential, or an unauthorized tenant selection, when access is attempted, then reads and writes are refused.
2. Given a pooled connection reused across tenants, when a transaction omits context, then it sees neither tenant.
3. Given forced isolation, when an ordinary worker attempts a global claim, then it is refused; the authorized narrow path claims eligible work and sees deployment stops without exposing other records.
4. Given interrupted tenant removal, when recovery completes, then staged bytes, caches, derivatives, and every engine generation remain inaccessible and are removed.
5. Given no administrator yet, when two first-administrator attempts arrive at once, then only the authorized bootstrap succeeds, once.
6. Given two tenants with different settings, when each runs the same operation, then each result uses its own tenant's values.
7. Given a record owned at a workspace, when a project inside it reads the record, then it reads the one copy.

## Swap points

Replace identity verification, storage, engine, or limit values while preserving transaction scope, restricted privilege, and complete artifact ownership.

## Sources

- [SET](https://www.postgresql.org/docs/current/sql-set.html): transaction-local settings end with their transaction.
- [Row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) and [ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html): forced row isolation, and which roles bypass it.
- [CREATE FUNCTION](https://www.postgresql.org/docs/current/sql-createfunction.html): privileged routines, fixed name resolution and who may run them.

## Known gaps

- Designed, not run against a live database, store or engine.
- Dedicated databases per tenant and jurisdiction-specific retention policies are outside this shared-storage pattern.
