---
id: connector-m365-graph
title: Organization source adapter
version: 0.4.0
status: mixed
license: Apache-2.0
visibility: public                # public | private: marked for, not where it is published
uses: [connector, connector-auth-entra-fic, connector-delta-sync, connector-throttle]
provides: [Source]
requires: [Connection, ItemSink]
---

# Organization source adapter

## Problem

Stable-looking identifiers can change on moves, repeated delta entries can undo newer state, and attachment requests can target the wrong mailbox. A source adapter must preserve meaning across these provider behaviors.

## Use when / Do not use when

Use for organization drives, selected sites, mail folders, and supported calendar views. Do not use a file permission as evidence of permission to read messages or other protected resources.

## Environment

Microsoft Graph v1.0, a verified connection, shared delta and throttle handling, and durable intake. Application and personal access remain distinct.

## Solution

Enumerate approved resources. Keep progress per drive, mail folder, and calendar window. Map files, complete messages, events, and attachment children through shared intake with destination and provenance.

Use selected-resource access by default. Organization-wide drive access requires a separately approved broad connection. Keep per-connection observations when the same source item appears through several principals; one disappearance cannot retire another principal's valid observation.

## Ports

- **Source:** Discovers approved resources and supplies mapped items and byte streams.
- **Connection:** Supplies authorization bound to the verified organization and principal.
- **ItemSink:** Accepts resolved items and structured parents through shared intake.

## Rules

1. **Request immutable Outlook identifiers on every listing and fetch and encode opaque identifiers,** because ordinary identifiers change on moves. Immutable identity survives moves only within the same mailbox. [Identity](https://learn.microsoft.com/en-us/graph/outlook-immutable-id).
2. **Keep the last repeated drive item across the whole delta round,** because this is current state, not an event log. Renaming a folder does not return descendants; track them by identity. OneDrive for Business omits the content-change token on creation and modification: enrich before skipping bytes. Treat the deletion marker as removal evidence. [Drive delta](https://learn.microsoft.com/en-us/graph/api/driveitem-delta).
3. **Select the mailbox owner explicitly for application mail and attachment reads,** because application access has no signed-in mailbox. Fetch raw MIME for complete mail and stream file attachments; preserve child identities and inherited access. Handle embedded-message and reference attachments separately. [Messages](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-1.0), [attachments](https://learn.microsoft.com/en-us/graph/api/attachment-get?view=graph-rest-1.0).
4. **Keep mail delta projections minimal and enrich separately,** because delta support does not establish support for every ordinary message property. Message sensitivity is absent from the v1.0 property list; use the MAPI sensitivity extended property with Graph's Integer type. [Messages](https://learn.microsoft.com/en-us/graph/api/resources/message?view=graph-rest-1.0), [MAPI sensitivity](https://learn.microsoft.com/en-us/office/client-developer/outlook/mapi/pidtagsensitivity-canonical-property), [extended properties](https://learn.microsoft.com/en-us/graph/api/resources/extended-properties-overview).
5. **Use v1.0 calendar-view delta on the primary calendar, one cursor per bounded window,** because unbounded per-calendar event delta is beta and unsupported for production. Calendar-view delta rejects property selection, expansion, filtering, ordering, and search. Ignore removal notices outside the window; group series while preserving occurrences and exceptions. Build event content from full bodies with time zones, because previews omit full content. [v1.0](https://learn.microsoft.com/en-us/graph/api/event-delta?view=graph-rest-1.0), [beta distinction](https://learn.microsoft.com/en-us/graph/api/event-delta?view=graph-rest-beta).
6. **Keep selected-site consent separate from broad access,** because Sites.Selected needs an explicit grant per site. Resolving a Teams channel's file folder lists Files.Read.All as its least-privileged application permission; do not silently add it to a selected-site identity. [Selected access](https://learn.microsoft.com/en-us/graph/permissions-selected-overview), [channel folder](https://learn.microsoft.com/en-us/graph/api/channel-get-filesfolder?view=graph-rest-1.0).
7. **Paginate discovery and recurse mail folders,** because listing children returns only that folder's collection and excludes hidden folders by default. Split enrichment into at most 20 requests and inspect every batch part, because wrapper success can hide failures. Joined-team listing supports no OData customization, and channel listing supports only filtering and property selection; do not add a generic page-size option. [Joined teams](https://learn.microsoft.com/en-us/graph/api/user-list-joinedteams?view=graph-rest-1.0), [channels](https://learn.microsoft.com/en-us/graph/api/channel-list?view=graph-rest-1.0), [Folders](https://learn.microsoft.com/en-us/graph/api/mailfolder-list-childfolders?view=graph-rest-1.0), [batching](https://learn.microsoft.com/en-us/graph/json-batching).
8. **Do not use folder item totals as expected message counts,** because they include other Outlook item types. [Folder counts](https://learn.microsoft.com/en-us/graph/api/resources/mailfolder?view=graph-rest-1.0).
9. **Refresh download capabilities and bind resume to strong content evidence,** because download URLs expire independently of item identity. [Downloads](https://learn.microsoft.com/en-us/graph/api/driveitem-get-content).

## Conformance

Pass the connector, authorization, delta, and throttle cases as well as these adapter cases.

1. Given a move within a mailbox, the item retains its canonical identity.
2. Given repeated drive entries on different pages, the final occurrence determines accepted state.
3. Given a missing content token, enrichment or byte comparison establishes whether content changed.
4. Given application mail access, message and attachment retrieval both select the authorized mailbox owner.
5. Given calendar windows and an out-of-window removal, only the relevant view changes.
6. Given attachments inserted or removed, surviving child identities and inherited access remain stable.
7. Given selected-resource access, ungranted resources remain unreadable.

## Swap points

Change enabled resources, calendar window size, or enrichment batching without changing identity, mailbox ownership, or shared intake.

## Sources

- [Stable API overview](https://learn.microsoft.com/en-us/graph/api/overview).
- [Event representation](https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0).

## Known gaps

Calendar delta coverage is limited to supported primary-calendar views. Embedded-message and reference attachments require explicit handling; ordinary file-attachment support does not cover them. Source permission replication requires complete sharing evidence and identity mapping.
