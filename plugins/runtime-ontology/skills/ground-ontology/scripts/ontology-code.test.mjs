// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { blockAt, enclosingSymbol, findSymbol, placeOf } from "./ontology-code.mjs";

test("a pub(crate) or pub(super) struct's block runs to its closing brace", () => {
  for (const head of ["pub(crate) struct Record {", "pub(super) struct Record {", "pub(in crate::api) struct Record {"]) {
    assert.deepEqual(blockAt([head, "    id: u32,", "    started: String,", "}", "fn other() {}"], 1), { first: 1, last: 4 }, head);
  }
});

test("a function with parameters has the block of its body, in TypeScript and Rust", () => {
  assert.deepEqual(blockAt(["export function useThing(a: boolean, b: string) {", "  return { a, b };", "}"], 1), { first: 1, last: 3 });
  assert.deepEqual(blockAt(["pub fn load(id: u32) -> Result<(), Error> {", "    run(id)", "}"], 1), { first: 1, last: 3 });
  assert.deepEqual(blockAt(["export const useRoom = (id: string) =>", "{", "  return id;", "}"], 1), { first: 1, last: 4 });
});

test("a tuple struct ends at its semicolon and a plain struct is unchanged", () => {
  assert.deepEqual(blockAt(["pub struct Id(u32);", "pub struct Next {", "}"], 1), { first: 1, last: 1 });
  assert.deepEqual(blockAt(["struct Plain {", "  a: u8,", "}"], 1), { first: 1, last: 3 });
});

test("a place is path#symbol with the line only as a hint", () => {
  const lines = ["export function thing(a) {", "  return a;", "}"];
  assert.equal(placeOf("src/a.ts", lines, 2), "src/a.ts#thing (line 2)");
  assert.equal(placeOf("src/a.ts", ["const x = 1;".replace("const x", "a")], 1), "src/a.ts (line 1)");
  assert.equal(enclosingSymbol(["pub(crate) struct Record {", "  id: u32,", "}"], 2), "Record");
});

test("a SQL create statement is a definition whose block runs to its closing semicolon", () => {
  const lines = ["-- notes about the widgets table", "CREATE TABLE IF NOT EXISTS Public.Widgets (", "  id uuid primary key, -- a; comment", "  name text default ';'", ");", "select 1;"];
  assert.deepEqual(findSymbol(lines, "widgets", true), { line: 2, defines: true });
  assert.deepEqual(findSymbol(lines, "public.widgets", true), { line: 2, defines: true });
  assert.deepEqual(blockAt(lines, 2), { first: 2, last: 5 });
  assert.equal(enclosingSymbol(lines, 4), "public.widgets");
});

test("a SQL function's block runs past the semicolons in its dollar-quoted body", () => {
  const lines = ["create or replace function app.touch() returns trigger as $body$", "begin", "  new.updated = now();", "  return new;", "end;", "$body$ language plpgsql;", "create index widgets_name on app.widgets (name);"];
  assert.deepEqual(blockAt(lines, 1), { first: 1, last: 6 });
  assert.deepEqual(findSymbol(lines, "widgets_name", true), { line: 7, defines: true });
  for (const [statement, symbol] of [["create view reporting.open_widgets as select 1;", "open_widgets"], ["create materialized view stats as select 1;", "stats"], ["create type mood as enum ('ok');", "mood"], ['create policy "see own" on widgets using (true);', "see own"]]) {
    assert.deepEqual(findSymbol(["-- " + symbol, statement], symbol, true), { line: 2, defines: true }, statement);
  }
});
