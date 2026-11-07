---
id: index-query-syntax
title: "Burrow: one search syntax for any engine"
version: 0.3.0
status: designed
license: Apache-2.0
visibility: public
uses: [index-file-type, index-content, index-vectors]
provides: [BurrowParser, BurrowGrammar]
requires: [SearchEngine, WordFormList, SearchEngine]
---

# Burrow syntax

## Problem

Search engines interpret punctuation, proximity, and analysis differently. Sending a person's text directly to an engine changes meaning during an adapter swap and can turn a typo into a different search.

## Use when / Do not use when

Use when precise search meaning must survive engine changes and support both people and agents. Do not use when a relevance-only box supplies all required behavior.

## Environment

One parser, an engine capability registry, structured content with positional boundaries, and licensed word-form resources.

## Solution

Burrow expresses terms, phrases, Boolean combinations, expansion, proximity, content zones, metadata restrictions, regular expressions, and topics. Parse it once into engine-neutral meaning; adapters compile that meaning rather than reading the original text.

Ordinary words use linguistic analysis. Quoted phrases and punctuation-bearing expressions preserve literal terms, order, and punctuation after case normalization. A section symbol and its following number remain one expression even when separated by whitespace.

Negation binds tightest, followed by proximity, conjunction, and disjunction. Parentheses override precedence; adjacent unconnected expressions form a ranked disjunction. Aliases and capitalization variants preserve the same ordered or unordered meaning.

## Ports

- BurrowParser validates searches and produces engine-neutral meaning with restrictions.
- BurrowGrammar describes the supported language for a selected engine.
- SearchEngine declares supported constructs, content zones, and work limits.
- WordFormList supplies licensed tense and number expansions.
- SearchEngine compiles supported meaning without weakening it.

## Rules

1. Share one parser across typed search, translation, and agents, because separate parsers drift. Refuse malformed input with its location and a useful explanation rather than guessing.
2. Define phrase analysis, escaping, precedence, aliases, and punctuation consistently, because an example cannot have two valid interpretations. Treat escaped operators as literal text and retain punctuation needed to distinguish amounts, section references, and hyphenated terms.
3. Preserve separate linguistic and literal representations, because ordinary analysis can discard punctuation or stem exact language. [Multiple representations](https://docs.opensearch.org/latest/mappings/mapping-parameters/fields/), [custom analysis](https://learn.microsoft.com/en-us/azure/search/index-add-custom-analyzers).
4. Limit root expansion to documented tense and number forms from a licensed, versioned resource, because uncontrolled expansion changes legal meaning and unverified licensing prevents redistribution. Wildcards and regular expressions do not receive stemming.
5. Make zone and metadata restrictions explicit capabilities and reject unknown restrictions, because treating an unsupported restriction as ordinary text silently widens or changes a search. Preserve content distinctions such as footnotes, slides, and sheets when supported.
6. Match regular expressions against complete literal terms and bound their expansion, because engine expressions operate on indexed terms rather than arbitrary document substrings and can consume excessive resources. [Term matching](https://docs.opensearch.org/latest/query-dsl/term/regexp/), [engine semantics](https://learn.microsoft.com/en-us/azure/search/query-lucene-syntax).
7. Use native proximity only when its meaning agrees with Burrow, because available ordering and distance behavior differ. [Ordered proximity](https://docs.opensearch.org/latest/query-dsl/span/span-near/), [unordered proximity](https://learn.microsoft.com/en-us/azure/search/query-lucene-syntax).
8. For sentence, paragraph, or ordered checks above the engine, retrieve a genuine candidate superset before testing exact boundaries, because a short word-distance approximation or ranked cutoff can discard valid matches. Refuse precision-preserving work beyond the bound; never label partial matches exact.
9. Restrict topics to content explicitly sent for embedding and disclose that coverage, because semantic retrieval cannot search unembedded material. Grammar must omit unavailable capabilities and execution must reject them too.
10. Require shared parse expectations and a redistributable corpus with expected hits across adapters, because equal parse trees alone do not establish equal results. Each adapter inherits the shared cases and adds its own boundary cases.

## Conformance

1. Given ambiguous precedence, case variants, escaped operators, or a spaced section reference, then parser expectations and search meaning agree.
2. Given an exact phrase or punctuation-bearing expression, then linguistic variants do not silently substitute.
3. Given terms in adjacent sentences or a long shared paragraph, then exact boundary behavior agrees across engines without losing distant valid candidates.
4. Given unavailable capabilities or exceeded precision bounds, then execution refuses without silently weakening the query.
5. Given each supported construct, then parsing, compilation, and expected hits agree across the shared corpus.

## Swap points

Replace compilers, word-form resources, and work limits while preserving supported Burrow meaning and shared conformance.

## Sources

The engine pages linked in Rules document analysis, proximity, and expression traps. The [parse examples](conformance/syntax-examples.json) supply examples, not authority over these rules.

## Known gaps

The parse examples alone do not establish cross-engine result equivalence. Fuzzy matching and binary exclusion wording are outside this language; word-form resources require redistribution permission.
