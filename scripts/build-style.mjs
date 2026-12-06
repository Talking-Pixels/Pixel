// Writes the shared Talking Pixels style into the form the screens read: src/renderer/style.generated.css.
//
//   node scripts/build-style.mjs           write it
//   node scripts/build-style.mjs --check   change nothing; fail if it is out of date
//
// style/talking-pixels.style.json, style/style.mjs and style/platform-names.json are copies of the
// Platform's own (its style/ folder). Never edit them here: change the Platform's, then copy them over.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { check, declarations, levelDeclarations, rule } from "../style/style.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const OUT = path.join(root, "src/renderer/style.generated.css");

export function css() {
  const style = json("style/talking-pixels.style.json"), names = json("style/platform-names.json");
  const problems = check(style);
  if (problems.length) throw new Error("style/talking-pixels.style.json has problems:\n- " + problems.join("\n- "));
  const options = { prefix: names.prefix, aliases: names.aliases };
  return [
    `/* Made by scripts/build-style.mjs from style/talking-pixels.style.json (${style.name} ${style.version}). Do not edit. */`,
    rule(":root", [...declarations(style, "light", options), ...levelDeclarations(style, style.levels.default, options)], ["color-scheme: light;"]),
    rule('[data-theme="dark"]', declarations(style, "dark", { ...options, changesOnly: true }), ["color-scheme: dark;"]),
    ...style.levels.values.map((level) => rule(`[${style.levels.attribute}="${level}"]`, levelDeclarations(style, level, options))),
    "",
  ].join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const made = css();
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== made) { console.error("src/renderer/style.generated.css is out of date. Run: npm run build:style"); process.exit(1); }
    console.log("style: up to date");
  } else {
    fs.writeFileSync(OUT, made);
    console.log(`style: wrote ${path.relative(root, OUT)} (${made.length} characters)`);
  }
}
