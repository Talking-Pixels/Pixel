// What the program and the Platform say to each other, under /api/helper-desk (Platform: docs/pixel-helper-desk.md).
// The Platform's own copy of these shapes is lib/helper/desk.ts; keep the two the same.
//
// Every route answers only to this program's own sign-in (client talking-pixels-pixel, permission
// helper_desk), from an owner account or a staff account you allowed. The role and the allow list are read again
// on every call. Every change carries the PIN.

export const TONES = ["friendly", "brief", "playful", "formal"] as const;
export type Tone = (typeof TONES)[number];
export const FACES = ["bot", "ghost", "cat", "cube", "star", "blob"] as const;
export type Face = (typeof FACES)[number];
export const COLOURS = ["blue", "magenta", "gold", "mint", "violet", "coral"] as const;
export type Colour = (typeof COLOURS)[number];

/** Where Pixel Helper shows up. "website" is the site, "desktop" is Talking Pixels Studio. */
export const TOOLS = ["website", "desktop", "realmbuilder", "2dforge", "realmhost", "realmguard", "codevault", "pixeltone"] as const;
export type ToolId = (typeof TOOLS)[number];

export type Seasonal = { id: string; label: string; /** MM-DD, inclusive */ from: string; to: string; text: string };
export type AvoidWord = { word: string; instead: string };
export type RefusedTopic = { id: string; topic: string; /** words that mark a question as this topic */ words: string[]; reply: string };

/** Your defaults for everyone's helper. Each person's own choices sit on top of these. */
export type HelperDefaults = {
  /** The default nickname. Empty means "Pixel". */
  name: string;
  face: Face;
  colour: Colour;
  greetings: {
    firstTime: string;
    returning: string;
    perTool: Partial<Record<ToolId, string>>;
    seasonal: Seasonal[];
  };
  tone: Tone;
  tonesOffered: Tone[];
  answerLength: "short" | "medium" | "long";
  /** How often Guide offers tips without being asked. */
  suggest: "often" | "sometimes" | "asked";
  /** No tips while someone is in the middle of building. */
  quietWhileBuilding: boolean;
  /** Names always written this way. */
  houseWords: string[];
  avoidWords: AvoidWord[];
  refusedTopics: RefusedTopic[];
  /** People may send a question to a person. */
  sendToPerson: boolean;
  /** What Pixel Helper may learn from. Nothing learned is used until it is approved. */
  sources: { manuals: boolean; ownAnswers: boolean; staffReplies: boolean; forum: boolean };
};

export type LessonSource = "manual" | "own" | "staff_reply" | "forum";
export type LessonStatus = "waiting" | "approved" | "turned_down";

export type Lesson = {
  id: string;
  tool: ToolId | "all";
  question: string;
  answer: string;
  /** Extra words that should find this lesson. */
  words: string[];
  source: LessonSource;
  /** Where it came from, in a few words (a support question, a forum thread). */
  sourceNote: string;
  status: LessonStatus;
  /** A pinned answer always wins for its question. */
  pinned: boolean;
  createdBy: string | null;
  createdAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  /** Each decision, newest first: what happened, who, when. */
  history: { what: "added" | "approved" | "turned_down" | "undone" | "edited" | "pinned" | "unpinned"; by: string | null; at: string }[];
};

export type LessonAction = "approve" | "turn_down" | "undo" | "pin" | "unpin";

export type SupportRequest = {
  id: string;
  asker: { id: string | null; name: string };
  tool: ToolId;
  question: string;
  askedAt: string;
  status: "open" | "answered" | "closed";
  reply: string | null;
  repliedBy: string | null;
  repliedAt: string | null;
  lessonId: string | null;
};

export type BenchAnswer =
  | { kind: "guide"; text: string; from: string }
  | { kind: "ai"; text: string; estimatedCostDollars: number }
  | { kind: "none"; why: string };

export type Watch = {
  master: { mode: "off" | "guide" | "on"; onFor: "owner" | "staff" | "testers" | "everyone"; dailyQuestions: number; dailyCapDollars: number; monthlyCapDollars: number };
  paidReady: boolean;
  today: Totals;
  month: Totals;
  caps: { dailyReached: boolean; monthlyReached: boolean };
  recent: { id: string; at: string; tool: string; question: string; answeredBy: "guide" | "model" | "none"; asker: string | null }[];
  waiting: { lessons: number; support: number };
};
export type Totals = { questions: number; paidAnswers: number; guideAnswers: number; unanswered: number; estimatedSpendDollars: number };

export type Me = {
  id: string;
  name: string;
  role: "owner" | "staff";
  /** Only the owner chooses which staff may use this program. */
  owner: boolean;
  pinSet: boolean;
};

export type DeskPerson = { id: string; username: string; name: string | null; role: string };

/** A failure the program can show: the Platform's own plain message when it gave one. */
export type ApiError = { error: string; message?: string; status: number };
export type ApiResult<T> = { ok: true; data: T } | { ok: false; problem: ApiError };

// ── Master Pixel Helper (D45): your own assistant for running Talking Pixels. Owner only. ─────────────────────────
/** The site's facts, as the Platform gathers them (Platform lib/helper/master.ts MasterFacts). */
export type MasterFacts = {
  site: { up: boolean; db: "up" | "down"; email: "up" | "off"; version: string; commit: string | null; backups: "ok" | "late" | "none" | "outside" | "unreadable" };
  signUps: { today: number; week: number };
  errors: { today: number; week: number; top: { source: string; count: number }[] };
  support: { open: number; oldestHours: number | null };
  reports: { open: number };
  forums: { topicsToday: number; repliesToday: number; unansweredQuestions: number };
  helper: { mode: string; questionsToday: number; aiAnswersToday: number; spendTodayDollars: number; spendMonthDollars: number; monthlyCapDollars: number };
  master: { spendMonthDollars: number; monthlyCapDollars: number };
  waiting: { issues: number; lessons: number };
};
export type MasterSummary = { facts: MasterFacts; lines: string[]; at: string };

export type MasterAction = { id: string; label: string; ready: boolean; toSomeone: boolean };
export type MasterIssue = {
  id: string;
  /** "support" (a question sent to a person), "report", "site", or "chat" (a job Lumi raised in a chat: words only). */
  source: "support" | "report" | "site" | "chat";
  title: string;
  detail: string;
  status: "waiting" | "done" | "failed" | "dismissed";
  result: string | null;
  suggestion: { action: string; text: string } | null;
  actions: MasterAction[];
  history: { what: string; at: string; note?: string }[];
  createdAt: string;
  decidedAt: string | null;
};
export type MasterNote = { id: string; note: string; updatedAt: string };
/** Lumi's chats (6 Dec). `issueId` is a job the answer raised, waiting in the inbox for your PIN. */
export type MasterChatRow = { id: string; title: string; updatedAt: string };
export type MasterTurn = { id: string; who: "you" | "lumi"; text: string; spentDollars?: number; issueId: string | null; at: string };
export type MasterChatReply = { chat: { id: string; title?: string }; said: MasterTurn[]; answer: string; spentDollars: number; issueId: string | null };
/** Read only here: the budget is changed in Talking Pixels Studio, Owner > Tool spending (D45, D46). */
export type MasterSettings = { settings: { monthlyCapDollars: number }; spentMonthDollars: number; ready: boolean; changeIn?: "talking-pixels-studio" };

/** The Studio Ledger as the program read it on this PC (src/main/ledger.ts). Read only. */
export type Ledger = {
  folder: string;
  readAt: string;
  work: { chat: string; product: string; status: string }[];
  waitingOnYou: number;
  questions: { number: number; question: string; date: string }[];
  decisions: { count: number; newest: { id: string; date: string; title: string }[] };
};
export type LedgerRead = { ledger: Ledger; digest: string } | { missing: string };
