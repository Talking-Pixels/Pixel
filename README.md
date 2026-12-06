# Pixel Helper

Pixel Helper's own program: the place where you shape and teach Pixel Helper, the game dev assistant inside
every Talking Pixels tool and the website. In your words, it is there "to be a users personal and customizable game dev assistant".

Only you and the staff you allow can use it. Everyone else meets Pixel Helper as the small helper panel in each
tool. Everything Pixel Helper knows (its manuals, lessons, AI key and spending) stays on the Platform server;
this program only reads and changes it.

## What it does

- **Personality**: the defaults everyone starts from: name, face, colour, greetings (first time, returning, per tool,
  seasonal with dates, with `{name}`, `{helper}`, `{tool}` and `{timeofday}` filled in), tone and which tones people may
  pick, answer length, how often Guide suggests things, house wording and words to avoid, topics it won't help with
  (and its polite reply), pinned answers that always win, and whether "Send to a person" is offered.
- **Teaching**: the approval line (nothing learned is used until you approve it), every lesson with its source and an
  Undo, which sources it may learn from, and a test bench that shows a Guide answer and an On answer side by side.
- **Support desk**: questions people chose to send to a person. A reply can also become a lesson, which then waits in
  the approval line.
- **Watching**: questions asked, Guide answers against AI answers, and spending. Read only: the master switch and
  budgets stay in Talking Pixels Studio's admin area.
- **Settings**: your sign-in and PIN, and (for you only) which staff may use the program.

Every change asks for your sign-in PIN. The program keeps it for five minutes, in memory only; **Lock** forgets it at
once. The test bench changes nothing, so it needs no PIN.

## How it connects

It signs in through your browser with its own client (`talking-pixels-helper-desk`) and its own permission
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
saved in `pictures/`. `TALKING_PIXELS_PLATFORM` points it at another Platform (only a local one in a packaged build).

Credits and licences: `CREDITS.md`.
