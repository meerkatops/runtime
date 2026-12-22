import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { shellPort } from "./index.js";
import { coreNextDir, startShellServer } from "./server.js";
export async function main() {
    const log = (line) => { process.stdout.write(`${new Date().toISOString()} ${line}\n`); };
    const shell = await startShellServer({ port: shellPort(), nextDir: coreNextDir(), log });
    const stop = () => { void shell.close().finally(() => process.exit(0)); };
    process.once("SIGTERM", stop);
    process.once("SIGINT", stop);
}
if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch((err) => {
        process.stderr.write(`${new Date().toISOString()} runtime shell did not start: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
        process.exit(1);
    });
}
//# sourceMappingURL=main.js.map