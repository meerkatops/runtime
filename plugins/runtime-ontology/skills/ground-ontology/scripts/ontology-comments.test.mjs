// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { blankComments, commentKind } from "./ontology-comments.mjs";

/** @param {string} text @returns {string} the text with every non-newline character a space */
const spaces = (text) => text.replace(/[^\n]/g, " ");

test("a line, block and JSX comment are blanked to spaces, keeping every newline and length", () => {
  const source = 'a // one\nb /* two\nthree */ c {/* four */} d\n';
  const out = blankComments(source, "c");
  assert.equal(out.length, source.length);
  assert.equal(out, `a ${spaces("// one")}\nb ${spaces("/* two\nthree */")} c {${spaces("/* four */")}} d\n`);
});

test("a quote, a template and a nested template hide a comment marker, and a marker after them is a comment", () => {
  for (const source of ['"//" x', "'/*' x", "`//` x", "`a ${b ? `//` : '/*'} c` x", '"a\\"//" x']) assert.equal(blankComments(source, "c"), source, source);
  assert.equal(blankComments('"s" // gone', "c"), `"s" ${spaces("// gone")}`);
  assert.equal(blankComments("`t` /* gone */ x", "c"), `\`t\` ${spaces("/* gone */")} x`);
});

test("a comment inside a template's ${} is blanked, and an unterminated string ends at its line", () => {
  assert.equal(blankComments("`a ${b /* c */} d`", "c"), `\`a \${b ${spaces("/* c */")}} d\``);
  assert.equal(blankComments("'open\n// gone", "c"), `'open\n${spaces("// gone")}`);
});

test("an unterminated block comment blanks to the end, and nesting deeper than the bound stops the pass without recursion", () => {
  assert.equal(blankComments("x /* open\nmore", "c"), `x ${spaces("/* open\nmore")}`);
  const deep = "`${".repeat(5000);
  assert.equal(blankComments(deep, "c").length, deep.length);
});

test("a very long line is blanked in linear time", () => {
  const long = `${"a/".repeat(500_000)}// tail`;
  const start = Date.now();
  assert.equal(blankComments(long, "c").length, long.length);
  assert.ok(Date.now() - start < 2000, "linear");
});

test("python # comments are blanked outside strings, triple-quoted ones included; html and web files blank <!-- --> too", () => {
  assert.equal(blankComments('x = "#" # gone\ny = """a # b\n# c""" # gone2\n', "py"), `x = "#" ${spaces("# gone")}\ny = """a # b\n# c""" ${spaces("# gone2")}\n`);
  assert.equal(blankComments("<p>a</p><!-- <b x=1> -->\n<i/>", "html"), `<p>a</p>${spaces("<!-- <b x=1> -->")}\n<i/>`);
  assert.equal(blankComments("<!-- a -->\n<script>// b\nlet c;</script>", "web"), `${spaces("<!-- a -->")}\n<script>${spaces("// b")}\nlet c;</script>`);
});

test("the comment syntax follows the extension, and an unknown extension is left as it is", () => {
  assert.deepEqual(["a.tsx", "a.rs", "a.py", "a.html", "a.vue", "a.md"].map(commentKind), ["c", "c", "py", "html", "web", null]);
  assert.equal(blankComments("// kept", null), "// kept");
});
