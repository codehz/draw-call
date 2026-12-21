import { rm } from "node:fs/promises";
import { join } from "node:path";

import type { BunPlugin } from "bun";

import browserCompat from "../preload";

const root = join(import.meta.dir, "..");
const distDir = join(root, "dist");

type TargetConfig = {
  name: "browser" | "node";
  target: "browser" | "node";
  plugins?: BunPlugin[];
  external?: string[];
};

async function buildTarget({ name, target, plugins = [], external = [] }: TargetConfig) {
  const outdir = join(distDir, name);
  const formats = [
    { format: "esm", entry: name === "browser" ? "index.js" : "index.mjs" },
    { format: "cjs", entry: "index.cjs" },
  ] as const;

  for (const { format, entry } of formats) {
    const result = await Bun.build({
      entrypoints: [join(root, "src/index.ts")],
      outdir,
      target,
      format,
      naming: { entry },
      dts: true,
      plugins,
      external,
      throw: false,
    });

    for (const output of result.outputs) {
      if (output.kind === "aot-source" && name !== "node") {
        await rm(output.path, { force: true });
      }
    }

    if (!result.success) {
      for (const log of result.logs) {
        console.error(`[${name}/${format}] ${log.level}: ${log.message}`);
      }
      process.exit(1);
    }

    console.log(`[${name}/${format}] ${entry} -> ${outdir}`);
  }
}

console.log("Starting build process...");

await rm(distDir, { recursive: true, force: true });

console.log("\n[1/2] Building for browser environment...");
await buildTarget({ name: "browser", target: "browser", plugins: [browserCompat] });

console.log("\n[2/2] Building for Node.js/Bun environment...");
await buildTarget({ name: "node", target: "node", external: ["@napi-rs/canvas"] });

console.log("\nBuild completed!");
console.log("\nBuild outputs:");
console.log("  - dist/browser/ (for browser environments)");
console.log("  - dist/node/ (for Node.js/Bun environments)");
