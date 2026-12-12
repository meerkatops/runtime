---
id: platform-permissions
title: "Role-based access: a permission catalog, roles that bundle permissions, and grants at a scope, checked by one evaluator"
version: 0.1.0
status: designed
license: Apache-2.0
visibility: public
uses: [platform-tenancy, platform-errors]
provides: [Permissions, Grants]
requires: [TenantContext, Database, Audit]
environment:
  language: []
  runs: cloud
  cloud_services: []
  local_needs: [a Postgres database]
---

# Permissions

## Problem

Checks written as "is this person an admin" scatter across the code, grow a new flag for every feature, and cannot answer who may do what, or why. A role edited in one place silently widens everyone who holds it, and one person needing one extra capability turns into a new role nobody can explain.

## Use when / Do not use when

- **Use when** people in a tenant need different capabilities on its records and screens.
- **Do not use when** every person in a tenant may do everything. Tenant isolation is still [platform-tenancy](../platform-tenancy/PATTERN.md).

## Environment

Designed only, so no language. It runs in the cloud, needs no cloud service beyond the product's own, and keeps its state in a Postgres database. The catalog and the built-in roles are files in the repo; grants and a tenant's own roles live in the product's database, keyed by tenant.

## Solution

A **permission** is one capability, named `module.resource.action`. A **role** is a named set of permissions. A **grant** gives one role to a group or a person at one scope (the tenant, a workspace, a project or a single record). A person's capabilities are every permission in every role granted to them or their groups, at the scope asked about or any scope above it. A permission given to one person outside every role is a custom role made for that person, so there is only one way to hold anything.

```
permission ─► role ─► grant (at a scope) ◄─ group ◄─ person
                        ▲
                        └─ custom role: one person's extra permissions
check(person, permission, scope) ─► one evaluator ─► allowed (with reasons) | refused
```

## Ports

- **Permissions.check(person, permission, scope) → allowed, with its reasons, or refused.**
- **Permissions.why(person, permission, scope) → reasons:** each grant that allows it, by grantee, role, scope and who granted it.
- **Grants.grant(grantee, role, scope) → grant; revoke(grant) → the revoked grant.** Both are refused beyond the granter's own reach.
- Required: **TenantContext**, the verified tenant and person every check runs as ([platform-tenancy](../platform-tenancy/PATTERN.md)); a **Database** holding grants and a tenant's roles under that tenant's row isolation (the same pattern); **Audit**, one entry per grant, revoke and role change ([platform-errors](../platform-errors/PATTERN.md)).

## Rules

1. **Every permission is in the catalog before any screen, list, action or tool checks it,** and the catalog is a file in the repo (JSON), so a check for a name it lacks fails the build. The name is lower case, `module.resource.action`, such as `billing.invoice.approve`.
2. **Seeing is a permission.** A page, a list and a count each check one, so a person never learns a record exists through a total or a search hit.
3. **Roles are levels within one part of the product:** Viewer sees; Editor also creates, changes and deletes; Approver also signs off what others wrote; Admin also decides who has access there. A role never mixes parts, so adding a capability to one part never widens another.
4. **Grant to a group by default, a person only by exception.** A group is a set of people, such as a team, a shift or a rank, with no scope of its own; the grant names the scope. Removing someone from a group removes everything the group gave them, in one change.
5. **One extra capability for one person is a custom role** holding just that permission, granted to that person and named for them. It shows in every list of roles, so it is never hidden access.
6. **Grants only add.** There is no deny; absence is a refusal. A grant at a scope covers every scope below it, and a scope carries its own id and every ancestor's id, so the check matches a grant at any level above. A missing ancestor id refuses.
7. **One evaluator, on the server, decides every check.** The client is sent only the screens and actions the person may reach, and hiding a button is never the check.
8. **A grant is one stored row:** grantee (group or person), role, scope, who granted it and when, keyed by tenant like every record. Group membership is read at check time, so `why` answers in one read.
9. **Delegation is bounded both ways.** Only an Admin of a part grants or revokes roles in it, at or below the scope where they hold Admin, and only roles of that part, Admin included; holding Editor grants nothing. No one grants to themselves, and an Admin of every part at the tenant scope can grant every role.
10. **An action only a person may take,** such as paying, deleting, approving or granting access, carries that mark, and no agent or tool is ever given it, whatever roles the agent's identity holds.
11. **Export is granted one kind of data at a time,** because each record carries one kind, and exporting everything is the widest permission there is.
12. **Built-in roles change only by a reviewed change to the repo;** a tenant's own roles change only by its admins, and each change is audited, because editing a role changes what every holder can do.

## Conformance

1. **Given** a screen that checks a permission missing from the catalog, **when** the build runs, **then** it fails.
2. **Given** a person with Viewer on one project, **when** they try to change a record there, or open any record in a sibling project, **then** both are refused.
3. **Given** a grant to a group at a workspace, **when** a member opens a record in a project inside it, **then** it is allowed and `why` names the group, the role, the workspace and the granter.
4. **Given** a person removed from a group, **when** they retry what the group allowed, **then** it is refused.
5. **Given** an Editor, **when** they grant Admin, or grant themselves anything, **then** it is refused.
6. **Given** an agent's identity holding Admin, **when** its tool calls an action marked person-only, **then** it is refused.
7. **Given** a record the person may not see, **when** they search or read a count that includes it, **then** neither the hit nor the total reveals it.

## Swap points

Replace the TenantContext source, the database and the scope levels with the product's own; keep the catalog, the one evaluator and every rule.

## Sources

- [IAM roles and permissions](https://docs.cloud.google.com/iam/docs/roles-overview): permissions grouped into roles, granted to principals on a resource, inherited down the hierarchy.
- [IAM policy actions](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_action.html): a permission named per service and action.
- [NIST role-based access control](https://csrc.nist.gov/projects/role-based-access-control): roles, permission assignment and separation of duties.

## Known gaps

- Designed, not run.
- No deny, so one record cannot be carved out of a scope that is otherwise granted.
- Conditions on the request (time of day, network, device) are not covered.
