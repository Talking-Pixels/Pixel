// A picture of every screen, for review: signs in to the stand-in Platform (scripts/pictures.mjs starts it),
// opens each screen by its address and saves what the window shows. Only ever runs with --pictures.
import type { BrowserWindow } from "electron";
import fs from "node:fs";
import path from "node:path";
import type { Session } from "./session.ts";

export const SHOTS: { file: string; hash: string }[] = [
  { file: "00-sign-in.png", hash: "" },
  { file: "01-personality.png", hash: "#personality" },
  { file: "02-greetings.png", hash: "#personality/greetings" },
  { file: "03-wording.png", hash: "#personality/wording" },
  { file: "04-answers.png", hash: "#personality/answers" },
  { file: "05-teaching-approval.png", hash: "#teaching" },
  { file: "06-teaching-lessons.png", hash: "#teaching/lessons" },
  { file: "07-teaching-sources.png", hash: "#teaching/sources" },
  { file: "08-test-bench.png", hash: "#teaching/bench?sample=1" },
  { file: "09-support-desk.png", hash: "#support" },
  { file: "10-watching.png", hash: "#watching" },
  { file: "11-settings.png", hash: "#settings" },
  { file: "12-pin.png", hash: "#personality?pin=1" },
];

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function takePictures(o: { win: BrowserWindow; account: Session; out: string; home: string }) {
  fs.mkdirSync(o.out, { recursive: true });
  const shoot = async (file: string) => {
    await wait(900);
    const picture = await o.win.webContents.capturePage();
    fs.writeFileSync(path.join(o.out, file), picture.toPNG());
  };
  await wait(1200);
  await shoot(SHOTS[0].file);
  await o.account.signIn();
  for (const shot of SHOTS.slice(1)) {
    await o.win.loadURL(o.home + shot.hash);
    await shoot(shot.file);
  }
}
