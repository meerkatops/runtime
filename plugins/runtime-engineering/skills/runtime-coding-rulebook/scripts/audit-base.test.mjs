import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { auditFromBase } from "./audit-base.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
// A registry in its own process, since the checks are run with spawnSync; it calls every package "planted" bad.
const REGISTRY = `
const server = require("node:http").createServer((req, res) => {
  req.resume();
  req.on("end", () => {
    res.setHeader("content-type", "application/json");
    if (req.url.includes("advisories/bulk")) res.end(JSON.stringify({ planted: [{ id: 1, url: "https://example.invalid/1", title: "planted advisory", severity: "critical", vulnerable_versions: "*" }] }));
    else res.end(JSON.stringify({ name: "planted", "dist-tags": { latest: "1.0.0" }, versions: { "1.0.0": { name: "planted", version: "1.0.0" } } }));
  });
});
server.listen(0, "127.0.0.1", () => console.log(server.address().port));
`;
let server;
let url;
before(async () => {
  server = spawn("node", ["-e", REGISTRY], { stdio: ["ignore", "pipe", "inherit"] });
  url = `http://127.0.0.1:${await new Promise((done) => server.stdout.once("data", (d) => done(String(d).trim())))}/`;
});
after(() => server.kill());

/** A user with no npm or git settings of their own, so only the repo's and the flags decide. */
function env(path = []) {
  const home = mkdtempSync(join(tmpdir(), "audit-home-"));
  const kept = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_config_/i.test(name)));
  delete kept.NODE_TEST_CONTEXT; // or a nested `node --test` reports to this run and exits 0
  return { ...kept, HOME: home, npm_config_cache: join(home, "cache"), PATH: [...path, process.env.PATH].join(delimiter) };
}

function repo(base, change) {
  const dir = mkdtempSync(join(tmpdir(), "audit-base-"));
  const git = (...a) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { encoding: "utf8" });
  const write = (files) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
  };
  git("init", "-q", "-b", "main");
  write({ "README.md": "base\n", ...base });
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  write(change);
  return dir;
}

const manifest = (more) => `${JSON.stringify({ name: "w", version: "1.0.0", ...more })}\n`;
/** A project whose one dependency, a development one, is the package the registry calls bad. */
function project(at = "") {
  const dev = { devDependencies: { planted: "1.0.0" } };
  const lock = { name: "w", version: "1.0.0", lockfileVersion: 3, requires: true, packages: { "": { name: "w", version: "1.0.0", ...dev }, "node_modules/planted": { version: "1.0.0", resolved: "https://example.invalid/planted.tgz", integrity: "sha512-aaaa", dev: true } } };
  return { [`${at}package.json`]: manifest(dev), [`${at}package-lock.json`]: `${JSON.stringify(lock)}\n` };
}
/** The manifest edited, so the audit runs, with `npmrc` added by the change. */
const changed = (npmrc) => ({ "package.json": manifest({ description: "changed", devDependencies: { planted: "1.0.0" } }), ...(npmrc ? { ".npmrc": npmrc } : {}) });

const check = (dir, path) => spawnSync("node", [join(HERE, "shared-check.mjs"), "--base", "HEAD"], { cwd: dir, encoding: "utf8", env: env(path) });

for (const [what, npmrc] of [
  ["nothing", ""],
  ["offline", "offline=true\n"],
  ["another registry", "registry=http://127.0.0.1:1/\n"],
  ["no development dependencies", "omit[]=dev\n"],
]) {
  test(`npm audit asks the base commit's registry about every dependency when the change sets ${what}`, () => {
    const dir = repo({ ...project(), ".npmrc": `registry=${url}\n` }, changed(npmrc && `registry=${url}\n${npmrc}`));
    const r = check(dir);
    assert.match(r.stdout, /shared: audit FAILED/, r.stdout);
    assert.match(r.stdout, /planted/);
  });
}

test("a workspace is audited from its root, with the members' manifests", () => {
  const root = manifest({ workspaces: ["pkgs/a"] });
  const member = `${JSON.stringify({ name: "a", version: "1.0.0", dependencies: { planted: "1.0.0" } })}\n`;
  const lock = { name: "w", version: "1.0.0", lockfileVersion: 3, requires: true, packages: { "": { name: "w", version: "1.0.0", workspaces: ["pkgs/a"] }, "node_modules/a": { resolved: "pkgs/a", link: true }, "node_modules/planted": { version: "1.0.0" }, "pkgs/a": { name: "a", version: "1.0.0", dependencies: { planted: "1.0.0" } } } };
  const dir = repo({ ".npmrc": `registry=${url}\n`, "package.json": root, "package-lock.json": JSON.stringify(lock), "pkgs/a/package.json": "{}\n" }, { "pkgs/a/package.json": member, ".npmrc": "offline=true\n" });
  const r = check(dir);
  assert.match(r.stdout, /shared: audit FAILED/, r.stdout);
  assert.match(r.stdout, /planted/);
});

test("the gate's npm audit ignores the change's .npmrc and uses the base commit's", () => {
  const dir = repo({ ...project(), ".npmrc": `registry=${url}\n` }, changed("offline=true\n"));
  const checks = join(mkdtempSync(join(tmpdir(), "audit-gate-")), "checks.jsonl");
  spawnSync("node", [join(HERE, "gate.mjs"), "--base", "HEAD", "--checks", checks], { cwd: dir, encoding: "utf8", env: env() });
  const line = readFileSync(checks, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).find((l) => l.step.startsWith("npm audit"));
  assert.notEqual(line.exit_code, 0, line.output);
  assert.match(line.output, /planted/);
});

function fakeCargo(takesConfig = "global") {
  const bin = mkdtempSync(join(tmpdir(), "audit-cargo-"));
  const script = (name, body) => {
    writeFileSync(join(bin, name), `#!/usr/bin/env node\n${body}`);
    chmodSync(join(bin, name), 0o755);
  };
  script("cargo", "process.exit(0);\n");
  // It takes --config in one place only, as each real release does, and exits 2 on the other.
  script("cargo-deny", `const a = process.argv.slice(2); const takes = "${takesConfig}"; const i = a.indexOf("--config");
if (a.includes("--help")) { const here = a[0] === "check" ? "check" : "global"; console.log("Options:" + (here === takes ? "\\n      --config <CONFIG_PATH>" : "")); process.exit(0); }
if (i >= 0 && (i < a.indexOf("check") ? "global" : "check") !== takes) { console.log("error: unexpected argument '--config' found"); process.exit(2); }
console.log("ran " + a.join(" ")); if (i >= 0) console.log(require("node:fs").readFileSync(a[i + 1], "utf8"));
console.log("wrapper=[" + process.env.RUSTC_WRAPPER + "]"); process.exit(1);\n`);
  return bin;
}
const crate = { "Cargo.toml": "[workspace]\n", "Cargo.lock": "version = 4\n" };

for (const [what, change] of [
  ["edits", { "deny.toml": "# from-the-change\n" }],
  ["shadows", { ".cargo/deny.toml": "# from-the-change\n" }],
]) {
  test(`cargo-deny is run itself, with the base commit's deny.toml when the change ${what} it`, () => {
    const dir = repo({ ...crate, "deny.toml": "# from-the-base\n" }, { "Cargo.lock": "version = 4\n# changed\n", ".cargo/config.toml": "[alias]\ndeny = \"version\"\n", ...change });
    const r = check(dir, [fakeCargo()]);
    assert.match(r.stdout, /shared: audit FAILED/, r.stdout);
    assert.match(r.stdout, /ran --config \S+ check\n# from-the-base/);
    assert.match(r.stdout, /wrapper=\[\]/);
  });
}

for (const [what, args] of [["a plain run", []], ["a tree with its own", ["deny.toml"]]]) {
  test(`with a base that has no deny config, ${what} is judged on advisories with an empty one`, () => {
    const added = Object.fromEntries(args.map((name) => [name, "# from-the-change\n"]));
    const dir = repo(crate, { "Cargo.lock": "version = 4\n# changed\n", ...added });
    const r = check(dir, [fakeCargo()]);
    assert.match(r.stdout, /ran --config \S+ check advisories\n/, r.stdout);
    assert.doesNotMatch(r.stdout, /from-the-change/);
  });
}

test("a folder an ancestor's lockfile does not list is audited by itself, and fails with no lockfile", () => {
  const clean = { name: "w", version: "1.0.0", lockfileVersion: 3, requires: true, packages: { "": { name: "w", version: "1.0.0" } } };
  const loose = `${JSON.stringify({ name: "loose", version: "1.0.0", devDependencies: { planted: "1.0.0" } })}\n`;
  const dir = repo({ ".npmrc": `registry=${url}\n`, "package.json": manifest({}), "package-lock.json": JSON.stringify(clean), "sub/package.json": loose }, {});
  const checks = join(mkdtempSync(join(tmpdir(), "audit-gate-")), "checks.jsonl");
  spawnSync("node", [join(HERE, "gate.mjs"), "--dir", "sub", "--base", "HEAD", "--checks", checks], { cwd: dir, encoding: "utf8", env: env() });
  const line = readFileSync(checks, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).find((l) => l.step.startsWith("npm audit"));
  assert.notEqual(line.exit_code, 0, line.output);
  assert.match(line.output, /ENOLOCK|lockfile/);
});

test("a cargo-deny that takes --config after check gets it there", () => {
  const dir = repo({ ...crate, "deny.toml": "# from-the-base\n" }, { "Cargo.lock": "version = 4\n# changed\n" });
  assert.match(check(dir, [fakeCargo("check")]).stdout, /ran check --config \S+\n# from-the-base/);
});

test("a cargo-deny whose help names no --config fails the audit", () => {
  const dir = repo({ ...crate, "deny.toml": "# from-the-base\n" }, { "Cargo.lock": "version = 4\n# changed\n" });
  const r = check(dir, [fakeCargo("nowhere")]);
  assert.notEqual(r.status, 0, r.stdout);
  assert.match(r.stdout + r.stderr, /lists --config/);
  assert.doesNotMatch(r.stdout, /ran /);
});

const missing = spawnSync("cargo-deny", ["--version"]).error ? "cargo-deny is not installed" : false;
/** A deny.toml ignoring an advisory nothing here has: cargo-deny names the id when it reads the file. */
const ignoring = (id) => `[advisories]\nignore = ["${id}"]\n`;

test("the real cargo-deny runs with the base's config, or an empty one, never the change's", { skip: missing }, () => {
  const tiny = { "Cargo.toml": '[package]\nname = "tiny"\nversion = "0.1.0"\nedition = "2021"\nlicense = "MIT"\n', "src/lib.rs": "", "Cargo.lock": 'version = 4\n\n[[package]]\nname = "tiny"\nversion = "0.1.0"\n' };
  const audit = (dir, base) => auditFromBase({ dir, cmd: "cargo-deny", args: ["check", "advisories"] }, base, (cmd, args, opts) => spawnSync(cmd, args, { ...opts, encoding: "utf8" }));
  const added = { "deny.toml": ignoring("RUSTSEC-2020-0071") };

  const based = audit(repo({ ...tiny, "deny.toml": `${ignoring("RUSTSEC-2021-0124")}[licenses]\nallow = ["MIT"]\n` }, added), "HEAD");
  assert.equal(based.status, 0, based.stderr);
  assert.match(based.stderr, /RUSTSEC-2021-0124/);
  assert.doesNotMatch(based.stderr, /RUSTSEC-2020-0071/);

  for (const change of [{}, added]) {
    const bare = audit(repo(tiny, change), "HEAD");
    assert.equal(bare.status, 0, bare.stderr);
    assert.doesNotMatch(bare.stderr, /RUSTSEC-2020-0071/);
  }

  const unbased = audit(repo(tiny, added), null);
  assert.equal(unbased.status, 0, unbased.stderr);
  assert.doesNotMatch(unbased.stderr, /RUSTSEC-2020-0071/);
});

/** The gate's checks-file lines by the command each ran, for a repo with one commit and no origin/HEAD. */
function gateLines(files, path = []) {
  const dir = repo(files, {});
  const checks = join(mkdtempSync(join(tmpdir(), "audit-gate-")), "checks.jsonl");
  spawnSync("node", [join(HERE, "gate.mjs"), "--checks", checks], { cwd: dir, encoding: "utf8", env: env(path) });
  return readFileSync(checks, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

test("with no base known, the gate's cargo-deny reads no deny.toml of the change's and says so", () => {
  const line = gateLines({ ...crate, "deny.toml": "# from-the-change\n" }, [fakeCargo()]).find((l) => l.step.startsWith("cargo-deny"));
  assert.match(line.output, /ran --config \S+ check advisories/);
  assert.doesNotMatch(line.output, /from-the-change/);
  assert.match(line.output, /no base commit known/);
});

test("the gate runs the tests in the repo, so a failing one fails", () => {
  const failing = 'require("node:test")("broken", () => { throw new Error("planted failure"); });\n';
  const line = gateLines({ "package.json": manifest({ scripts: { test: "node --test" } }), "a.test.js": failing }).find((l) => l.step.startsWith("npm test"));
  assert.notEqual(line.exit_code, 0, line.output);
  assert.match(line.output, /planted failure/);
});

test("the gate's npm test sees the source files", () => {
  const line = gateLines({ "package.json": manifest({ scripts: { test: "node check.js" } }), "check.js": 'console.log("saw the source");\n' }).find((l) => l.step.startsWith("npm test"));
  assert.equal(line.exit_code, 0, line.output);
  assert.match(line.output, /saw the source/);
});
