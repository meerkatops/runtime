// The piece's start: find core, register the resolve hook, check it is the one installed core, then run.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { useCore } from "../scripts/use-core.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

try {
  const coreRoot = await useCore();
  const { locateCore } = await import("@meerkatops/runtime-core/shell");
  await locateCore({ expected: coreRoot });
  const { startPiece } = await import("./piece.mjs");
  const piece = await startPiece(root);
  process.stdout.write(`hello is live at ${piece.api}\n`);
  const stop = () => { piece.stop().finally(() => process.exit(0)); };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
} catch (err) {
  process.stderr.write(err?.code === undefined ? `hello did not start: ${String(err?.stack ?? err)}\n` : `${err.code}: ${err.detail} ${err.remedy}\n`);
  process.exit(1);
}
