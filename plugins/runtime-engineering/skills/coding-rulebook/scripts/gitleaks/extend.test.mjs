import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CONFIG = join(dirname(fileURLToPath(import.meta.url)), "extend.toml");

// Fakes are built here, never written whole in the source, so this file is not itself a secret to scan.
const pick = (alphabet, n, seed) => Array.from({ length: n }, (_, i) => alphabet[(i * 7 + seed * 13) % alphabet.length]).join("");
const word = (n, seed = 1) => pick("aB3dE5fG7hJ9kLmN2pQ4rS6tU8vWxYz0", n, seed);
const hex = (n, seed = 1) => pick("0123456789abcdef", n, seed);
const join2 = (...parts) => parts.join("");

const CASES = [
  ["mo-openai-key", "a.ts", `const k = "${join2("sk", "-", word(48))}";`],
  ["mo-openai-key", "b.ts", `const k = "${join2("sk", "-proj-", word(48, 2))}";`],
  ["mo-openai-key", "c.ts", `const k = "${join2("sk", "-svcacct-", word(48, 3))}";`],
  ["mo-openai-key", "d.ts", `const k = "${join2("sk", "-admin-", word(48, 4))}";`],
  ["mo-anthropic-key", "e.ts", `const k = "${join2("sk", "-ant-", "api03-", word(90, 5))}";`],
  ["mo-anthropic-key", "f.ts", `const k = "${join2("sk", "-ant-", "admin01-", word(90, 6))}";`],
  ["mo-google-api-key", "g.py", `key = "${join2("AI", "za", word(35, 7))}"`],
  ["mo-google-oauth-client-secret", "h.json", `{"client_secret": "${join2("GOC", "SPX-", word(28, 8))}"}`],
  ["mo-google-refresh-token", "i.json", `{"refresh_token": "${join2("1/", "/0", word(60, 9))}"}`],
  ["mo-google-access-token", "j.txt", `token ${join2("ya", "29.", word(80, 10))}`],
  ["mo-gcp-service-account-key", "sa.json", `{"private_key": "${join2("-----", "BEGIN PRIVATE KEY-----\\n", word(64, 11))}"}`],
  ["mo-gcp-service-account-key", "sa2.json", `{"private_key_id": "${hex(40, 12)}"}`],
  ["mo-gcloud-credential-file", "application_default_credentials.json", "{}"],
  ["mo-gcloud-credential-file", "gcloud/credentials.db", "x"],
  ["mo-gcloud-credential-file", "gcloud/legacy_credentials/someone/adc.json", "{}"],
  ["mo-terraform-state", "infra/terraform.tfstate", "{}"],
  ["mo-terraform-state", "infra/terraform.tfstate.backup", "{}"],
  ["mo-terraform-credentials-file", "credentials.tfrc.json", "{}"],
  ["mo-terraform-token", "ci.sh", `export ${join2("TF_", "TOKEN_app_terraform_io")}=${word(40, 13)}`],
  ["mo-tfvars-secret", "infra/terraform.tfvars", `db_password = "${word(20, 14)}"`],
  ["mo-dotenv-value", ".env", `API_BASE=${word(20, 15)}`],
  ["mo-dotenv-value", ".env.production", `DATABASE_URL=${word(20, 16)}`],
  ["mo-workos-key", "k.ts", `const k = "${join2("sk", "_live_", word(40, 17))}";`],
  ["mo-workos-key", "l.ts", `const k = "${join2("sk", "_test_", word(40, 18))}";`],
  ["mo-twilio-api-key", "m.ts", `client(${join2('"S', 'K')}${hex(32, 19)}", "${word(32, 20)}")`],
  ["mo-twilio-api-key", "n.ts", `client(${join2('"A', 'C')}${hex(32, 21)}", "${word(32, 22)}")`],
  ["mo-twilio-auth-token", "o.env.ts", `const TWILIO_AUTH_TOKEN = "${hex(32, 23)}";`],
  ["mo-exchange-refresh-token", "hub.json", `{"refresh_token": "${word(40, 24)}"}`],
  ["mo-exchange-auth-file", ".runtime/hub/laptop/auth.json", "{}"],
  ["mo-exchange-machine-key", "keys/machine.key", "x"],
  ["mo-exchange-api-token-file", "secrets/api-token", "x"],
  ["mo-exchange-api-token", "q.sh", `api-token: ${hex(64, 25)}`],
  ["mo-jwt", "r.ts", `const t = "${join2("ey", "J", word(20, 26))}.${join2("ey", "J", word(30, 27))}.${word(43, 28)}";`],
  ["mo-bearer-header", "s.http", `${join2("Author", "ization")}: Bearer ${word(40, 29)}`],
  ["mo-session-transcript", ".claude/projects/repo/session.jsonl", "{}"],
  ["mo-session-transcript", ".codex/sessions/2026/11/22/x.jsonl", "{}"],
  ["mo-session-transcript", "logs/rollout-2026-11-22.jsonl", "{}"],
  ["mo-session-transcript-content", "notes/renamed.jsonl", '{"parentUuid":null,"sessionId":"abc","type":"user"}'],
  ["mo-session-transcript-content", "backup/x.jsonl", '{"type":"session_meta","payload":{}}'],
  ["mo-dotenv-value", ".env.local.backup", `TOKEN=${word(20, 34)}`],
  ["mo-exchange-refresh-token", "hub2.json", `{"refresh_token": "${word(12, 35)}.${word(12, 36)}-${word(8, 37)}/${word(6, 38)}="}`],
];

const CLEAN = [
  ["evidence.json", `{"machine_key": "${word(43, 30)}", "client": "${join2("client_", "01", "ABCDEFGHJKMNPQRSTVWXYZ012")}"}`],
  ["src/hash.ts", `export const SHA = "${hex(64, 31)}";`],
  [".env.example", "API_BASE=\nDATABASE_URL=\n"],
  ["src/flow.ts", "export const flow_gpm = 250;\nconst task_runner = 'desk-lamp';\n"],
  ["infra/variables.tfvars", 'region = "us-central1"\n'],
  ["web/src/crash.test.ts", "expect(redact('Authorization: Bearer abc.def')).toBe('Authorization: [redacted]');"],
];

/** Each finding's rule id and file, from one gitleaks run over a folder holding the given files. */
function scan(files) {
  const root = mkdtempSync(join(tmpdir(), "gitleaks-extend-"));
  const tree = join(root, "tree");
  for (const [path, text] of files) {
    mkdirSync(dirname(join(tree, path)), { recursive: true });
    writeFileSync(join(tree, path), `${text}\n`);
  }
  const report = join(root, "report.json");
  const r = spawnSync("gitleaks", ["dir", tree, "--config", CONFIG, "--redact", "--no-banner", "--exit-code", "0",
    "--report-format", "json", "--report-path", report], { encoding: "utf8" });
  assert.equal(r.error, undefined, "gitleaks must be installed: a missing scanner fails, never skips");
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(readFileSync(report, "utf8")).map((f) => ({ rule: f.RuleID, file: f.File.slice(tree.length + 1), secret: f.Secret }));
}

test("every pattern fires on a fake of its shape", () => {
  const found = scan(CASES.map(([, path, text]) => [path, text]));
  for (const [rule, path] of CASES) {
    assert.ok(found.some((f) => f.rule === rule && f.file === path), `${rule} missed ${path}`);
  }
});

test("output is redacted", () => {
  const found = scan([CASES[0].slice(1)]);
  assert.ok(found.length > 0);
  for (const f of found) assert.doesNotMatch(f.secret, /[A-Za-z0-9]{20,}/);
});

test("placeholders and ordinary code raise none of our rules", () => {
  const ours = scan(CLEAN).filter((f) => f.rule.startsWith("mo-"));
  assert.deepEqual(ours, []);
});

test("the public half of a machine key and a client id raise nothing at all", () => {
  assert.deepEqual(scan([CLEAN[0]]), []);
});

test("a secret on the same line as a public identifier is still found", () => {
  const line = `{"machine_key": "${word(43, 32)}", "key": "${join2("sk", "-ant-", "api03-", word(90, 33))}"}`;
  assert.ok(scan([["evidence2.json", line]]).some((f) => f.rule === "mo-anthropic-key"));
});
