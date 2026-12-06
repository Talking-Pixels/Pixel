# Pixel

Pixel is Pixel Helper's own program: the place where you shape and teach Pixel Helper, the game dev assistant inside
every Talking Pixels tool and the website. People meet it as "Pixel" (or the name they give it). In your words, it is
there "to be a users personal and customizable game dev assistant". It is also home to Lumi, your own
assistant for running Talking Pixels.

Only you and the staff you allow can use it; Lumi is yours alone. Everyone else meets Pixel as the small
helper panel in each tool. Everything Pixel Helper knows (its manuals, lessons, AI key and spending) stays on the
Platform server; this program only reads and changes it.

## What it does

- **Lumi** (only you, D45; first called Master Pixel Helper). **Chat** (6 Dec) keeps your conversations: Lumi remembers the rest of a chat, you can start a new one, read past ones or delete them, and a job it raises waits under Waiting on you for your PIN. **Today** shows the site in plain words from its own numbers (up or
  down, version, email, backups, sign-ups, errors, Forums, support questions, reports, Pixel Helper's use and spending)
  and the Studio Ledger read on this PC (work going on, questions for you, newest decisions; read only). You can ask it
  anything or have it write today's summary; those answers come from Talking Pixels AI on its own monthly budget.
  **Waiting on you** lists each thing it found, one issue at a time. It can suggest what to do; you approve, change or
  dismiss that one issue, and your OK never covers the next one. It never answers or acts toward anyone on its own, and
  there is no setting that makes it. Actions whose admin routes aren't built yet are shown but can't be approved.
  **Notes and budget**: what it remembers (read, edit, wipe) and its budget and this month's spend, shown only: you change the budget in your own copy of Talking Pixels Studio, under Owner, then Tool spending, beside every other money limit.
- **Personality**: the defaults everyone starts from: name, face, colour, greetings (first time, returning, per tool,
  seasonal with dates, with `{name}`, `{helper}`, `{tool}` and `{timeofday}` filled in), tone and which tones people may
  pick, answer length, how often Guide suggests things, house wording and words to avoid, topics it won't help with
  (and its polite reply), pinned answers that always win, and whether "Send to a person" is offered.
- **Teaching**: the approval line (nothing learned is used until you approve it), every lesson with its source and an
  Undo, which sources it may learn from, and a test bench that shows a Guide answer and an On answer side by side.
- **Support desk**: questions people chose to send to a person. A reply can also become a lesson, which then waits in
  the approval line.
- **Watching**: questions asked, Guide answers against AI answers, and spending. Read only: the main switch and
  budgets stay in Talking Pixels Studio, under Owner, then Tool spending (yours only).
- **Settings**: your sign-in and PIN, and (for you only) which staff may use the program.

Every change asks for your sign-in PIN. The program keeps it for five minutes, in memory only; **Lock** forgets it at
once. The test bench, asking Lumi and having it suggest something change nothing, so they need no PIN.

## How it connects

It signs in through your browser with its own client (`talking-pixels-pixel`) and its own permission
(`helper_desk`). The Platform gives that permission only to you and allowed staff, checks again every time the sign-in
is renewed, and never gives it to a device code. The routes it uses are under `/api/helper-desk/` and are listed in
the Studio Ledger's `contracts.md`.

## Working on it

```
npm install
npm run typecheck
npm test
npm start
```

`npm run pictures` builds it and takes a picture of every screen against a stand-in Platform (`test/fake-platform.mjs`),
saved in `pictures/`. Tests and pictures read a sample Studio Ledger (`test/sample-ledger`); the program itself reads
`C:\Talking Pixels\Studio Ledger`, or the folder in `TALKING_PIXELS_LEDGER`. `TALKING_PIXELS_PLATFORM` points it at another Platform (only a local one in a packaged build).

Credits and licences: `CREDITS.md`.
