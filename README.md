# GATE Aptitude Practice

A static website for the GATE General Aptitude section (10 questions, 15 marks).

- **Today:** a day-by-day plan that counts down to your exam date and rebalances if you miss a day
- **Topics:** 21 topics with explained formulas, examples, diagrams and 10-question sets, most with freshly generated numbers
- **Practice:** Previous and Next, a numbered strip to jump between questions, and sets that resume where you left off
- **Mock:** 10 questions in 18 minutes with GATE negative marking
- **Mistakes:** wrong answers return after 1, 3 and 7 days
- **Progress:** accuracy by topic, saved to `progress.json` on the `progress` branch so every device sees it

Each browser keeps its own copy and merges it with `progress.json` through the GitHub API. That file is public, like the repo. Saving needs a fine-grained token (this repo only, Contents: Read and write), which is kept in the browser and must never be committed.

## Publish with GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.

## Develop

Open `index.html` in a browser; there is no build step. Run `node test/test.js` after changing questions `node test/notes.js` after changing notes, and `node test/state.js` after changing how progress is saved. Add new questions at the end of a topic's list in `js/bank.js`, because saved mistakes refer to them by position.
