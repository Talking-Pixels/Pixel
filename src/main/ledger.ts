// The Studio Ledger, read on this PC for Master Pixel Helper (D45): who is working on what (board.md), the questions
// waiting for you (questions.md, "Open" only) and the newest decisions (decisions/index.md). Read only: this program
// never writes to the ledger. The ledger lives on your PC, not on the server, which is why the program reads it.
import fs from "node:fs/promises";
import path from "node:path";
import type { Ledger } from "../shared/api.ts";

export const LEDGER_DEFAULT = "C:\\Talking Pixels\\Studio Ledger";

/** The cells of each table row in `text`, after its header and divider rows. */
export function tableRows(text: string): string[][] {
  const rows: string[][] = [];
  let inTable = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) { inTable = false; continue; }
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
    if (cells.every((cell) => /^:?-{3,}:?$/.test(cell))) { inTable = true; continue; }
    if (inTable) rows.push(cells);
  }
  return rows;
}

/** Plain words from a ledger cell: no bold, no code marks, no links. */
export function plain(cell: string) {
  return cell.replace(/\*\*/g, "").replace(/`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim();
}

/** The part of a file between `## heading` and the next `## `. */
function section(text: string, heading: string) {
  const start = text.indexOf(`## ${heading}`);
  if (start < 0) return "";
  const next = text.indexOf("\n## ", start + 3);
  return text.slice(start, next < 0 ? undefined : next);
}

export function parseLedger(board: string, questions: string, decisions: string): Omit<Ledger, "folder" | "readAt"> {
  const work = tableRows(board).filter((cells) => cells.length >= 4).map((cells) => ({ chat: plain(cells[0]), product: plain(cells[1]), status: plain(cells[3]) }));
  const open = tableRows(section(questions, "Open")).filter((cells) => /^\d+$/.test(cells[0] ?? "")).map((cells) => ({ number: Number(cells[0]), question: plain(cells[1] ?? "").slice(0, 300), date: plain(cells[3] ?? "") }));
  const decided = tableRows(decisions).filter((cells) => /^D\d+$/.test(cells[0] ?? ""));
  const newest = decided.slice(-5).reverse().map((cells) => {
    const bold = /\*\*(.+?)\*\*/.exec(cells[3] ?? "");
    return { id: cells[0], date: plain(cells[2] ?? ""), title: plain(bold ? bold[1] : cells[3] ?? "").slice(0, 200) };
  });
  return {
    work,
    waitingOnYou: work.filter((row) => /waiting/i.test(row.status)).length,
    questions: open,
    decisions: { count: decided.length, newest },
  };
}

/** Read it now. A missing folder or file is said plainly, never treated as "nothing open". */
export async function readLedger(folder = process.env.TALKING_PIXELS_LEDGER || LEDGER_DEFAULT): Promise<Ledger | { missing: string }> {
  try {
    const [board, questions, decisions] = await Promise.all(
      ["board.md", "questions.md", path.join("decisions", "index.md")].map((file) => fs.readFile(path.join(folder, file), "utf8")),
    );
    return { folder, readAt: new Date().toISOString(), ...parseLedger(board, questions, decisions) };
  } catch {
    return { missing: folder };
  }
}

/** A short digest for Master Pixel Helper's answers: what's open, in a few lines. */
export function ledgerDigest(ledger: Ledger) {
  return [
    ...ledger.work.map((row) => `Work: ${row.chat} (${row.product}): ${row.status}`),
    ...ledger.questions.map((q) => `Question ${q.number} for you: ${q.question}`),
    ...ledger.decisions.newest.map((d) => `Decision ${d.id} (${d.date}): ${d.title}`),
  ].join("\n").slice(0, 6000);
}
