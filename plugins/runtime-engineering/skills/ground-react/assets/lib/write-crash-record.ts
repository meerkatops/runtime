import type { CrashRecord } from "./crash-record";

/** Server only. A record holds only strings, so nothing here can throw. */
export function writeCrashRecord(record: CrashRecord): void {
  console.error(JSON.stringify(record));
}

export function readAppVersion(): string | null {
  return process.env["APP_VERSION"] ?? null;
}
