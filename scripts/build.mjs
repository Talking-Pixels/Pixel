// Builds the program into build/: the inside (main.cjs), the door (preload.cjs) and the screens (renderer/).
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { css } from "./build-style.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const at = (...parts) => path.join(root, ...parts);
const product = JSON.parse(fs.readFileSync(at("package.json"), "utf8")).productName;
const named = { "process.env.NODE_ENV": '"production"', __PRODUCT_NAME__: JSON.stringify(product) };

fs.rmSync(at("build"), { recursive: true, force: true });
fs.mkdirSync(at("build/renderer"), { recursive: true });
fs.writeFileSync(at("src/renderer/style.generated.css"), css());

const shared = { bundle: true, logLevel: "warning", legalComments: "none", sourcemap: false, absWorkingDir: root };
await build({ ...shared, entryPoints: ["src/main/main.ts"], outfile: "build/main.cjs", platform: "node", format: "cjs", target: "node22", external: ["electron"], define: named, minifySyntax: true });
await build({ ...shared, entryPoints: ["src/preload/preload.ts"], outfile: "build/preload.cjs", platform: "node", format: "cjs", target: "node22", external: ["electron"] });
await build({ ...shared, entryPoints: ["src/renderer/app.tsx", "src/renderer/app.css"], outdir: "build/renderer", platform: "browser", format: "iife", target: "chrome130", jsx: "automatic", minify: true, define: named, external: ["fonts/*"] });
fs.writeFileSync(at("build/renderer/index.html"), fs.readFileSync(at("src/renderer/index.html"), "utf8").replaceAll("%PRODUCT_NAME%", product));
fs.cpSync(at("assets/fonts"), at("build/renderer/fonts"), { recursive: true });
console.log("build: done");
