// The Midnight Ledger — entrypoint.
// Copies app/ and screenshots/ into the output directory and writes
// dossier.json with the kit's buildDossier. Node 22, standard library only.
// Deterministic: no timestamps, no network, no randomness.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const MAX_SCREENSHOT_BYTES = 262144;
const MIN_SCREENSHOTS = 3;
const MAX_SCREENSHOTS = 4;

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

function fail(message: string): never {
  throw new Error("main.ts: " + message);
}

function main(): void {
  const appDir = join(repoRoot, "app");
  const shotsDir = join(repoRoot, "screenshots");
  const indexHtml = join(appDir, "index.html");

  if (!existsSync(indexHtml) || !statSync(indexHtml).isFile()) {
    fail("app/index.html is missing (looked for " + indexHtml + ")");
  }
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    fail("screenshots/ is missing");
  }

  const shotNames = readdirSync(shotsDir)
    .filter((name) => !name.startsWith("."))
    .filter((name) => statSync(join(shotsDir, name)).isFile())
    .sort();
  if (shotNames.length < MIN_SCREENSHOTS || shotNames.length > MAX_SCREENSHOTS) {
    fail("screenshot count is " + shotNames.length + ", expected " + MIN_SCREENSHOTS + "-" + MAX_SCREENSHOTS);
  }
  for (const name of shotNames) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > MAX_SCREENSHOT_BYTES) {
      fail("screenshot " + name + " is " + size + " bytes, over the " + MAX_SCREENSHOT_BYTES + " byte cap");
    }
  }

  mkdirSync(outDir, { recursive: true });
  const outApp = join(outDir, "app");
  const outShots = join(outDir, "screenshots");
  rmSync(outApp, { recursive: true, force: true });
  rmSync(outShots, { recursive: true, force: true });
  cpSync(appDir, outApp, { recursive: true });
  cpSync(shotsDir, outShots, { recursive: true });

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
    app_path_max_bytes: 1000
  });
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log("wrote dossier.json (" + dossier.length + " bytes) with " + shotNames.length + " screenshots");
}

main();
