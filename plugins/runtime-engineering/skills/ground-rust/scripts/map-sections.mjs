// A MAP.md section read across the repo's MAP.md and each crate's crates/<crate>/MAP.md, so a crate lists its own
// unsafe use and differences in its own file and changes to different crates edit different files. Paths in a
// crate's MAP.md are written from the repo root, as in the root MAP.md.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function sectionOf(file, title) {
  if (!existsSync(file)) return "";
  const lines = readFileSync(file, "utf8").split("\n");
  const start = lines.findIndex((l) => new RegExp(`^##+\\s+${title}\\s*$`, "i").test(l.trim()));
  if (start < 0) return "";
  const level = lines[start].trim().match(/^#+/)[0].length;
  const end = lines.findIndex((l, n) => n > start && /^#+\s/.test(l) && l.match(/^#+/)[0].length <= level);
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n");
}

/** A crate's own file never excuses another's, so callers hold each text to its origin. The root's crate is null. */
export function headingSections(repo, title) {
  const dir = join(repo, "crates");
  const crates = existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [];
  const files = [[null, join(repo, "MAP.md")], ...crates.map((c) => [c, join(dir, c, "MAP.md")])];
  return files.map(([crate, file]) => ({ crate, text: sectionOf(file, title) })).filter((s) => s.text !== "");
}
