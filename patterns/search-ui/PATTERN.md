---
id: search-ui
title: The search screen's components and what each must do
version: 0.3.0
status: designed
license: Apache-2.0
visibility: public
uses: [design-clear-ui, index-search, query-builder, index-vectors, index-access, index-content, platform-api, platform-data-model]
provides: [SearchScreen]
requires: [OperationCatalog, SearchIndex, QueryBuilder, VectorIndex, ItemResolver, AnchorPlacer]
---

# Search screen

## Problem

Local filtering hides matches and misstates totals. Confusing tags with embedding triggers spending. Unsafe snippets execute content; cached previews expose material after revocation or lockdown.

## Use when / Do not use when

Use for people searching, organizing, commenting, and explicitly embedding indexed items. Do not use for automated clients alone.

## Environment

A browser with free MUI X Data Grid uses authorized catalog operations. A design system supplies presentation. Sessions and mutations require identity verification, revocation, and request-forgery protection.

## Solution

A tenant-scoped workspace saves scope, query, mode, filters, sort, and page choice. Its management uses service actions; opening rechecks access.

The scope menu uses server counts. Accept Burrow or plain words. Translation preview shows editable Burrow and its plain reading; execution and search mode remain separate choices. Offer supported modes only; vector and hybrid cover sent items.

Results use server paging, filtering, and sorting with honest count precision. Offer 25, 50, or 100 rows, one sort, and one filter as screen constraints, not service limits.

Preview uses safe common text, hit navigation, in-document search, and explicit unavailable positions. Tags organize; embedding requires an estimate and confirmation. Comments distinguish placed, moved, and removed passages.

## Ports

- SearchScreen provides the searchable workspace and authorized controls.
- OperationCatalog connects every control and live update to an authorized service action.
- SearchIndex supplies scoped hits, counts, capabilities, and continuation.
- QueryBuilder translates plain words into inspectable Burrow queries.
- VectorIndex estimates sends and supplies durable progress.
- ItemResolver authorizes each content, preview, and export action.
- AnchorPlacer resolves comment locations against current safe text.

## Rules

1. Obtain pages, ordering, filters, counts, and facets from the server, because a fetched page cannot describe the remaining corpus. Use the same validated query and scope for every displayed number.
2. Keep free MUI X Data Grid limits in the screen, because its MIT edition caps pages at 100 rows and supports one sort criterion and one filter at a time. Larger pages or multiple criteria need Pro or above; these restrictions do not define service capacity. See grid sources.
3. Re-resolve access when opening workspaces, paging, previewing, exporting, or receiving live updates, because saved state and subscriptions are not authority. Hide unauthorized controls and enforce permissions again on the server.
4. Connect every control to an actual service capability with permission and outcome handling, because an estimate, workspace action, search-mode choice, or progress stream cannot be implemented by a missing operation. Distinguish translation preview from search execution.
5. Encode names, comments, snippets, and highlights as untrusted text with safe emphasis, because engine output and source content can carry executable markup. Protect sessions and mutations; never expose tenant-scoped native queries or authorization details in browser diagnostics.
6. Quarantine secret-bearing originals or use verified redacted previews, because scrubbed search text does not sanitize page images. Hide unavailable preview and export actions when safe originals are absent.
7. Make lockdown stop displayed content and already-issued byte links, because hiding controls cannot revoke a storage capability. Delivery must pass current access and stop checks rather than rely on link expiry.
8. Display stale-continuation recovery and requery from the beginning, because grants, folders, publication, or generations can change between pages. Mark partial coverage, stopped work, lockdown, loading, empty results, and failures distinctly in words.
9. Keep source items read-only and tagging separate from embedding, because local edits diverge from the source and organization must not trigger spend. Show estimate, explicit send, progress, and repeat-send scope.
10. Preserve anchors honestly but remove erased quotations and citations, because an orphaned comment must not become a retained copy of purged content. Never guess highlight geometry.

## Conformance

1. Given matches beyond the fetched page, server filtering returns them with correct scoped totals.
2. Given changed grants or lockdown during preview and paging, visible content and issued byte links stop serving restricted material.
3. Given hostile names, comments, or snippets and a secret-bearing page, no script executes and no secret appears.
4. Given a saved workspace, estimate, send, or progress control, a permitted service action completes it and reports failure clearly.
5. Given tagging, no embedding runs; given confirmed send, progress describes its frozen selection.
6. Given unavailable originals or erased anchored text, the screen reports absence without exposing retained bytes or quotes.

## Swap points

Replace presentation components while retaining server-owned results, explicit sends, safe rendering, and current authorization.

## Sources

- [Grid pagination](https://mui.com/x/react-data-grid/pagination/); [sorting](https://mui.com/x/react-data-grid/sorting/).
- [Server filtering](https://mui.com/x/react-data-grid/filtering/server-side/); [filter limits](https://mui.com/x/react-data-grid/filtering/multi-filters/).

## Known gaps

The screen supports one sort and one filter at a time, with at most 100 visible rows per page. Exact highlights depend on available positions; preview depends on safe retained originals.
