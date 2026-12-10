// Writes yoga-layout's WebAssembly binary (shipped inline as base64 inside
// yoga-layout's JS) to .open-next/cf-extra/yoga.wasm, so the Worker entry can
// import it as a precompiled module. Workers forbid compiling Wasm from bytes
// at runtime, which is what @react-pdf/renderer's layout engine does.
// Run after `opennextjs-cloudflare build` (it recreates .open-next).
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Resolve via @react-pdf/renderer -> @react-pdf/layout so we get the exact
// yoga-layout copy the PDF renderer uses (pnpm doesn't hoist these).
const requireFromRoot = createRequire(join(root, "package.json"));
const requireFromRenderer = createRequire(requireFromRoot.resolve("@react-pdf/renderer"));
const requireFromLayout = createRequire(requireFromRenderer.resolve("@react-pdf/layout"));
const yogaLoad = requireFromLayout.resolve("yoga-layout/load");
const glue = readFileSync(join(dirname(yogaLoad), "../binaries/yoga-wasm-base64-esm.js"), "utf8");

const match = glue.match(/data:application\/octet-stream;base64,([A-Za-z0-9+/=]{100,})/);
if (!match) throw new Error("yoga-layout: inline wasm not found; check the yoga-layout version");
const bytes = Buffer.from(match[1], "base64");
if (bytes.subarray(0, 4).toString("hex") !== "0061736d") throw new Error("yoga-layout: not a wasm binary");

const out = join(root, ".open-next/cf-extra/yoga.wasm");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, bytes);
writeFileSync(join(dirname(out), "yoga-meta.json"), JSON.stringify({ byteLength: bytes.length }));
console.log(`yoga.wasm written (${bytes.length} bytes)`);
