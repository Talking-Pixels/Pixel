// A picture of every screen: starts the stand-in Platform (test/fake-platform.mjs), runs the built program
// against it with --pictures, and leaves the pictures in pictures/. Sample data only; no real account.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import electron from "electron";
import { startFakePlatform } from "../test/fake-platform.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "pictures"));
const platform = await startFakePlatform();
const data = path.join(root, "build", "picture-data");
const run = spawn(electron, [root, `--pictures=${out}`, `--data-dir=${data}`, `--ledger=${path.join(root, "test", "sample-ledger")}`], { stdio: "inherit", env: { ...process.env, TALKING_PIXELS_PLATFORM: platform.origin } });
const code = await new Promise((done) => run.on("exit", done));
await platform.close();
console.log(`pictures: ${out} (${platform.state.requests.length} requests to the stand-in)`);
process.exit(code ?? 1);
