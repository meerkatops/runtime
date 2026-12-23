// The server's start: claim the folder, find core, register the resolve hook, check it is the one
// installed core, then run.
import { fileURLToPath } from "node:url";

import { useCore } from "../scripts/use-core.mjs";
import { config } from "./config.mjs";
import { claim } from "./single.mjs";

let release;
try {
  const settings = config();
  release = await claim(settings.home, fileURLToPath(import.meta.url));
  if (release === undefined) {
    process.stdout.write("Rowhouse's console server is already running.\n");
  } else {
    const coreRoot = await useCore();
    const { locateCore } = await import("@meerkatops/runtime-core/shell");
    await locateCore({ expected: coreRoot });
    const { startPiece } = await import("./piece.mjs");
    const piece = await startPiece(settings);
    process.stdout.write(`Rowhouse's console api is live at ${piece.api}\n`);
    let stopping;
    // Kept listening: several starting at once each ask, and an unheard second signal would kill mid-stop.
    const stop = () => { stopping ??= piece.stop().finally(() => { release?.(); process.exit(0); }); };
    process.on("SIGTERM", stop);
    process.on("SIGINT", stop);
  }
} catch (err) {
  release?.();
  process.stderr.write(err?.detail === undefined ? `Rowhouse's console did not start: ${String(err?.stack ?? err)}\n` : `${err.code}: ${err.detail} ${err.remedy}\n`);
  process.exit(1);
}
