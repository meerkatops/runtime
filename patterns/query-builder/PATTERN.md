---
id: query-builder
title: "Query builder: plain words in, a Burrow query out, shown before it runs"
version: 0.2.0
status: designed
license: Apache-2.0
visibility: public
uses: [index-query-syntax, index-search, index-access, platform-errors]
provides: [QueryBuilder]
requires: [BuilderModel, BurrowParser, BurrowGrammar, SearchEngine, KeyStore]
---

# Query builder

## Problem

A plain-language search box can execute whatever a model invents, hide its interpretation, and leak private access information into prompts. Logging prompts creates another copy of sensitive search intent.

## Use when / Do not use when

Use when people want help expressing searches in Burrow and the tenant authorizes model processing of search text. Do not use when that authorization or an acceptable model endpoint is absent; typed Burrow remains available.

## Environment

The shared Burrow parser and grammar, an engine capability registry, a tenant-approved model endpoint, and protected tenant-specific fingerprinting keys.

## Solution

Translation produces a candidate query; it does not execute one. Supply the model with the person's words, selected translation mode, and only the grammar supported by the active engine.

Parse the candidate through the shared parser. Generate its plain reading from the parsed meaning, rather than asking the model to explain itself. Show the editable Burrow query and an optional engine translation before access scope is added.

Preview translates without searching. Run executes the accepted query. A combined control may translate and run, but must use the same validated query and expose its interpretation. Agent translation and search remain separate calls.

## Ports

- QueryBuilder translates intent and produces a validated query with a plain reading.
- BuilderModel proposes Burrow using the supplied supported grammar.
- BurrowParser validates both generated and edited queries.
- BurrowGrammar describes the active engine's supported language.
- SearchEngine produces a safe explanation of the unscoped engine translation.
- KeyStore protects tenant-specific input fingerprints.

## Rules

1. Parse every candidate and edit before execution, because model fluency does not establish valid or supported search meaning. A malformed candidate gets one corrective retry, then a clear refusal without searching.
2. Derive offered modes from engine capabilities, because a model must not be invited to generate unavailable behavior. Translation mode and search retrieval mode are separate choices.
3. Generate the plain reading from the parsed meaning, because a model's explanation can disagree with its query. Recompute that reading after every edit.
4. Keep translation and execution distinct, because preview must have no search side effect and agents need the same opportunity to inspect a query as people.
5. Send only the entered text, translation mode, supported grammar, and sanitized parser feedback to the model, because grants, tenant identities, folder structure, engine locations, and item content reveal unrelated information.
6. Authorize model egress per tenant, including endpoint and retention terms, because a deployment-wide model setting cannot grant permission to disclose another tenant's search text. Treat credentials and model output as untrusted data.
7. Build any displayed engine translation before access scope is applied and mark the scope as omitted, because a diagnostic view must not expose grants or private resource structure. Never display or log the scoped request.
8. Keep a private tenant-scoped audit of who requested translation, when, its mode and outcome, and a keyed fingerprint of the input, because accountability does not require storing prompts. The record legitimately retains internal tenant association; that context never enters model input or public explanations.
9. Keep prompts and generated output out of logs and audit text, because rejected output can be as sensitive as accepted output. Protect and rotate fingerprint keys; identical input must not be correlatable across tenants.
10. Encode all generated text safely for display and reauthorize the eventual search, because model output is not trusted markup and translation approval does not freeze access.

## Conformance

1. Given two invalid model answers, then translation refuses and performs no search.
2. Given preview, then no search runs; given an edited accepted query, then its new parsed meaning is what runs.
3. Given private grants and folder names, then model input and displayed translation contain none of that context while internal audit remains correctly tenant-scoped.
4. Given identical input in different tenants, then fingerprints differ and neither log contains the input or output.
5. Given an unsupported mode or unapproved endpoint, then translation is unavailable while supported typed searches remain usable.
6. Given a grant revoked after preview, then execution uses current access.

## Swap points

Replace model, prompt, hosting, and fingerprint algorithm while preserving one parser, bounded correction, explicit egress authorization, and separate execution.

## Sources

- [Keyed message authentication](https://www.rfc-editor.org/rfc/rfc2104).

## Known gaps

Validation establishes syntax and safety boundaries, not whether a translation best expresses the person's intent. A fingerprint supports repetition counts, not recovery of the original search.
