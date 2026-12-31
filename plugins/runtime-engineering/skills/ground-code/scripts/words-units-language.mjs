#!/usr/bin/env node
// The check on a diff's added lines: US spelling, a unit in every measure's name and no metric unit in your own names.
//
//   node words-units-language.mjs <repo> --base <ref> [--language <language.html>]
//   node words-units-language.mjs <repo> --stdin     the diff to check on stdin, as a hook passes one file's
//
//   0 passed · 1 refused · 2 could not look
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_FILE = fileURLToPath(new URL('./words-units-language.json', import.meta.url));
export const DATA = JSON.parse(readFileSync(DATA_FILE, 'utf8'));

// A line that quotes an outside source keeps its spelling and units: a Markdown quote, or a line marked
// `outside: <source>` in a comment.
const OUTSIDE = /^\s*>|\boutside:\s*\S/;
const URL_TEXT = /\bhttps?:\/\/\S+/g;
const NUMERIC = /(["']?)([A-Za-z_$][\w$]*)\1\s*(?::\s*(?:number|bigint|int|float|f32|f64|i32|i64|u32|u64)\b|[:=]\s*-?\.?\d)/g;
const SNAKE_NAME = /\b[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+\b/g;

/** The lowercase words of a name or a line of text: camelCase, snake_case and kebab-case split apart. */
const wordsOf = (text) => (text.replace(/([a-z0-9])([A-Z])/g, '$1 $2').match(/[A-Za-z]+/g) ?? []).map((w) => w.toLowerCase());

const BRITISH = new Map();
for (const [word, us] of Object.entries(DATA.spellings)) {
  for (const ending of DATA.endings) if (!DATA.us_words.includes(word + ending)) BRITISH.set(word + ending, us + ending);
}
const IMPERIAL = new Set(DATA.imperial);
const METRIC = new Set(DATA.metric);
const MEASURES = new Map(Object.entries(DATA.measures));
const NOT_MEASURES = new Set(DATA.not_measures);
// Standard DOM and platform names, exempt whole and case-sensitive: a look-alike is still judged.
const PLATFORM_NAMES = new Set(DATA.platform_names);
const LANGUAGE_OF = new Map(Object.entries(DATA.languages).flatMap(([lang, exts]) => exts.map((e) => [`.${e}`, lang])));

function spellingFindings(text) {
  const seen = new Set();
  return wordsOf(text.replace(URL_TEXT, '')).flatMap((w) => {
    if (!BRITISH.has(w) || seen.has(w)) return [];
    seen.add(w);
    return [{ rule: 'spelling', says: `${w} is not US English; write ${BRITISH.get(w)}` }];
  });
}

// A measure is unit-less when a measure word in its name has no unit word after it; a metric unit counts as a
// unit here, since the metric rule names it.
function unitlessFindings(text) {
  const out = [];
  for (const [, , name] of text.matchAll(NUMERIC)) {
    if (PLATFORM_NAMES.has(name)) continue;
    const words = wordsOf(name);
    const at = words.findIndex((w) => MEASURES.has(w));
    if (at === -1) continue;
    const after = words.slice(at + 1);
    if (after.some((w) => IMPERIAL.has(w) || METRIC.has(w) || NOT_MEASURES.has(w))) continue;
    out.push({ rule: 'unit', says: `${name} is a ${words[at]} with no unit in its name; add one, as in ${words[at]}_${MEASURES.get(words[at])}` });
  }
  return out;
}

function metricFindings(text) {
  const out = [];
  for (const [name] of text.matchAll(SNAKE_NAME)) {
    const unit = name.slice(name.lastIndexOf('_') + 1);
    if (METRIC.has(unit)) out.push({ rule: 'metric', says: `${name} carries the metric unit ${unit}; store US customary units, or mark the line outside: <source> when it keeps an outside source's unit` });
  }
  return out;
}

/** The findings on one added line. */
export function lineFindings(text, { css = false } = {}) {
  if (OUTSIDE.test(text)) return [];
  return [...spellingFindings(text), ...(css ? [] : unitlessFindings(text)), ...metricFindings(text)];
}

// A stylesheet's property names (width, height, font-size) are the language's own and can carry no unit; its
// values carry theirs, so the unit-name rule does not apply there.
const STYLESHEET = /\.(?:css|scss|sass|less)$/;

/** The languages language.html gives its components: its component table's language column. */
export function languagesOf(html) {
  for (const [table] of html.matchAll(/<table[\s\S]*?<\/table>/g)) {
    const rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)].map(([row]) => [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell]) => cell.replace(/<[^>]*>/g, '').trim()));
    const column = rows[0]?.findIndex((h) => h.toLowerCase() === 'language') ?? -1;
    if (rows[0]?.[0]?.toLowerCase() !== 'component' || column === -1) continue;
    const named = Object.keys(DATA.languages);
    return new Set(rows.slice(1).flatMap((r) => named.filter((lang) => new RegExp(`(^|[^\\w#])${lang.replace('#', '\\#')}($|[^\\w#])`, 'i').test(r[column] ?? ''))));
  }
  return null;
}

/** The finding for a file whose language language.html gives no component, or null; a file in no known language is
 *  not code, so it passes. */
function languageFinding(file, languages) {
  const lang = LANGUAGE_OF.get(extname(file).toLowerCase());
  if (lang === undefined || languages.has(lang)) return null;
  return { rule: 'language', says: `${file} is ${lang}, and language.html gives its components ${[...languages].join(', ') || 'no language'}` };
}

/** Each file's added lines in `git diff <base>`, as { file, lines: [{ line, text }] }. */
function addedLines(diff) {
  const files = [];
  let current = null, next = 0, previous = '';
  for (const raw of diff.split('\n')) {
    const header = previous.startsWith('--- ') && raw.startsWith('+++ ');
    previous = raw;
    if (header) {
      current = raw === '+++ /dev/null' ? null : { file: raw.slice(6), lines: [] };
      if (current !== null) files.push(current);
    } else if (raw.startsWith('@@')) {
      next = Number(/\+(\d+)/.exec(raw)?.[1] ?? 0);
    } else if (current !== null && raw.startsWith('+')) {
      current.lines.push({ line: next, text: raw.slice(1) });
      next += 1;
    }
  }
  return files;
}

/** Every finding on a diff, each { file, line, rule, says }. The check's own word list is quoted data, so it is
 *  skipped. */
export function checkDiff(repo, diff, languages) {
  const out = [];
  for (const { file, lines } of addedLines(diff)) {
    if (resolve(repo, file) === DATA_FILE) continue;
    const wrong = languages === null ? null : languageFinding(file, languages);
    if (wrong !== null) out.push({ file, line: lines[0]?.line ?? 1, ...wrong });
    const css = STYLESHEET.test(file);
    for (const { line, text } of lines) for (const f of lineFindings(text, { css })) out.push({ file, line, ...f });
  }
  return out;
}

function parseArgs(argv) {
  const o = { repo: null, base: null, language: null, stdin: false, error: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--base' || a === '--language') {
      const v = argv[i += 1];
      if (v === undefined) return { ...o, error: `${a} needs a value` };
      o[a.slice(2)] = v;
    } else if (a === '--stdin') o.stdin = true;
    else if (a.startsWith('--') || o.repo !== null) return { ...o, error: `unexpected ${a}` };
    else o.repo = a;
  }
  if (o.repo === null || (o.base === null) === !o.stdin) return { ...o, error: 'pass <repo> and one of --base <ref> or --stdin' };
  return o;
}

function main(argv) {
  const o = parseArgs(argv);
  if (o.error !== null) {
    console.log(`${o.error}\nusage: node words-units-language.mjs <repo> (--base <ref> | --stdin) [--language <language.html>]`);
    return 2;
  }
  let diff, languages = null;
  try {
    diff = o.stdin ? readFileSync(0, 'utf8') : execFileSync('git', ['-C', o.repo, 'diff', '--unified=0', '--no-color', '--find-renames', '--no-ext-diff', o.base, '--'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    if (o.language !== null) {
      if (!existsSync(o.language)) throw new Error(`${o.language} does not exist`);
      languages = languagesOf(readFileSync(o.language, 'utf8'));
      if (languages === null) throw new Error(`${o.language} has no component table with a language column`);
    }
  } catch (e) {
    console.log(`COULD-NOT-LOOK · ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
  const findings = checkDiff(o.repo, diff, languages);
  for (const f of findings) console.log(`${f.file}:${String(f.line)}: ${f.rule} · ${f.says}`);
  if (languages === null) console.log('language: not checked, pass --language <language.html>');
  console.log(findings.length === 0 ? 'PASS · words, units and language' : `REFUSED · ${String(findings.length)} finding(s)`);
  return findings.length === 0 ? 0 : 1;
}

if ((() => { try { return realpathSync(process.argv[1] ?? "") === fileURLToPath(import.meta.url); } catch { return false; } })()) process.exitCode = main(process.argv.slice(2));
