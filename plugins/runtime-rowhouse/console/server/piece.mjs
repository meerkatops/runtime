// The piece: the api on a free loopback port, the shell made sure of, and the page registered with it.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";

import { ensureShell, registerPlugin, SHELL_TOKEN_HEADER, shellOrigins, shellTokenMatches } from "@meerkatops/runtime-core/shell";

import { apiHandler } from "./api.mjs";

/**
 * @param {{ root: string, program: string }} settings
 * @returns {Promise<{ api: string, stop: () => Promise<void> }>}
 */
export async function startPiece({ root, program }) {
  let port = 0;
  const server = createServer(apiHandler({ program, port: () => port, tokenHeader: SHELL_TOKEN_HEADER, tokenMatches: shellTokenMatches, origins: shellOrigins() }));
  await new Promise((done, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", () => done(undefined));
  });
  port = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
  const api = `http://127.0.0.1:${String(port)}`;
  const manifest = JSON.parse(readFileSync(join(root, "console", "shell-manifest.json"), "utf8"));
  await ensureShell();
  const registration = await registerPlugin(manifest, { root, api });
  return {
    api,
    stop: async () => {
      await registration.stop();
      await new Promise((done) => { server.close(done); });
    },
  };
}
