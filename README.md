# GATE Aptitude Practice

A static website for the GATE General Aptitude section (10 questions, 15 marks).

- **Today:** a day-by-day plan that counts down to your exam date and rebalances if you miss a day
- **Topics:** 21 topics with explained formulas, examples, diagrams and 10-question sets, most with freshly generated numbers
- **Previous year questions:** 268 real aptitude questions from 27 GATE CS papers (2010 to 2026), by year or by topic, each labelled with its year, set and question number
- **Practice:** Previous and Next, a numbered strip to jump between questions, and sets that resume where you left off
- **Mock:** 10 questions in 18 minutes with GATE negative marking
- **Calculator:** an on-screen scientific calculator with the same kind of layout as the one in the exam, on every page (`js/calc.js`). It is a copy made for practice, not the official one
- **Mistakes:** wrong answers return after 1, 3 and 7 days
- **Progress:** accuracy by topic, saved to `progress.json` on the `progress` branch so every device sees it

Each browser keeps its own copy and merges it with `progress.json` through the GitHub API. That file is public, like the repo. Saving needs a fine-grained token (this repo only, Contents: Read and write), which is kept in the browser and must never be committed.

## Publish with GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.

## Develop

Open `index.html` in a browser; there is no build step. Run `node test/test.js` after changing questions, `node test/pyq.js` after changing previous year questions, `node test/notes.js` after changing notes, `node test/calc.js` after changing the calculator, and `node test/state.js` after changing how progress is saved. Add new questions at the end of a topic's list in `js/bank.js`, because saved mistakes refer to them by position.

## Previous year questions

The questions in `js/pyq.js` and the figures in `img/pyq` come from the GATE papers set by the organising IITs and IISc, and remain theirs. The explanations were written for this site. Answers for 2012, 2014, 2015, 2017 Set 2, 2018, 2020 and 2021 follow the official keys. For the other papers no official key was at hand, so each answer was worked out and compared with a public archive. Two questions are left out: 2012 Q.60 (marks to all) and 2021 Set 1 Q.9 (two answers accepted). Eight typed-answer questions from 2014 and 2015 were given four options.
