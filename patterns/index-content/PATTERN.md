---
id: index-content
title: Content, one per item version and current only, and the ordered feed every engine follows
version: 0.5.0
status: mixed
license: Apache-2.0
visibility: public
uses: [platform-data-model, platform-tenancy, index-extract, big-red-button]
provides: [ContentStore, ContentFeed]
requires: [BlobStore, Database]
---

# Content

## Problem

An engine cannot rebuild without authoritative content. Byte equality cannot justify skipping changed processing. Advancing past unfinished feed work loses changes; valid leases cannot stop older jobs from replacing newer content.

## Use when / Do not use when

Use when content survives engine outages, supports multiple engines, or has a controlled lifecycle. Do not use for disposable, single-pass indexing without recovery requirements.

## Environment

A transactional record store holds authoritative content and ordered changes. Tenant-scoped storage holds retained originals and derivatives. Each consumer has durable progress.

## Solution

Keep one current content bundle for each item. Its record describes source identity and version, byte digest, processing versions, ordered text blocks, searchable zones, page positions, and visibility. Retain observed item history separately from retained content. Equal bytes in different items remain separate content.

Build markdown and derivatives from the extractor's common representation. Bundle identity includes the tenant, bytes, and the versions of every process that affects the output. Preserve all zones, including footnotes, slides, and sheets.

Commit content or lifecycle changes and their feed events together. Serialize feed publication per tenant through commit, so a consumer cannot mistake allocation order for commit order. Consumers advance only through fully handled events and publish only complete, queryable item versions in each engine generation.

## Ports

- ContentStore owns current bundles, lifecycle decisions, and conditional content commits.
- ContentFeed delivers commit-ordered changes and records consumer progress.
- BlobStore retains tenant-scoped originals, derivatives, and lifecycle-managed caches.
- Database atomically commits authoritative changes, events, and progress.

## Rules

1. Skip re-extraction only when both verified bytes and required derivative versions match, because an unchanged file can need different OCR or normalization. Enumerate stored items for version backfills; unchanged sources need not appear in deltas.
2. Compare the expected source version, byte identity, derivative target, lease, and stop state before accepting output, because two valid jobs can complete out of source order.
3. Commit every authoritative change with its event, and establish order through commit, because allocating a sequence alone does not establish publication order. See the sequence source.
4. Advance a checkpoint only through completed work; retry partial batches idempotently and acknowledge intentionally ignored events, because one skipped event can otherwise disappear permanently.
5. Retain feed history for the recovery window and rebuild from an authoritative snapshot when a cursor expires, because replay cannot recover an event no longer retained.
6. Track publication per item and engine generation, with a distinct identity for every chunk; queries admit only currently published versions, because delayed or replayed writes can recreate obsolete engine documents after cleanup.
7. Restore reruns safety inspection before publication, preserving quarantine across removal, because removing then restoring must not bypass release checks. Remove hides immediately; erase overrides retention grace. Interrupted purges remain durable work.
8. Apply lifecycle decisions to originals, derivatives, vectors, render caches, retained generations, quoted comments, and citations, because retained copies can leak erased text. Keep only minimal non-content audit evidence after purge.
9. Require retained originals for file previews or report previews unavailable, because a connector is not guaranteed to recover bytes and an upload has no external source. Quarantine secret-bearing originals; scrubbed text alone cannot protect previews.
10. Build replacement and rollback generations from a snapshot plus changes through a cutover barrier, including removals and quarantine, because a starting watermark misses concurrent work. Preserve removal decisions during backup recovery so old content cannot return.

## Conformance

1. Given unchanged bytes and changed processing versions, rebuild the affected bundle; a fully matching repeat does no extraction.
2. Given a slow older job, its output cannot replace the current version.
3. Given overlapping transactions and a partially failed engine batch, no feed event is skipped and replay changes no completed result.
4. Given multiple chunks and an obsolete write replayed after cleanup, only the complete currently published set contributes to results, totals, and facets.
5. Given quarantine, ordinary restore fails; given erase, all retained artifacts and quoted content become inaccessible, including after recovery.
6. Given missing originals or expired feed history, report unavailable previews or perform an explicit snapshot rebuild.

## Swap points

Replace stores, feed transport, engines, and grace periods while retaining conditional commits, tenant isolation, commit order, lifecycle coverage, and positive publication.

## Sources

- [Content digest](https://github.com/BLAKE3-team/BLAKE3).
- [Sequence allocation and transaction behavior](https://www.postgresql.org/docs/current/functions-sequence.html).

## Known gaps

Content retention does not establish legal hold. Preview availability depends on retained safe originals. Historical item observations do not imply historical searchable content.
