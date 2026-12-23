# GATE Aptitude Practice

A static website for the GATE General Aptitude section (10 questions, 15 marks).

- **Today:** a day-by-day plan that counts down to your exam date and rebalances if you miss a day
- **Topics:** 21 topics with short notes and 10-question sets, most with freshly generated numbers
- **Mock:** 10 questions in 18 minutes with GATE negative marking
- **Mistakes:** wrong answers return after 1, 3 and 7 days
- **Progress:** accuracy by topic, plus a share link that adds your progress to another device

Progress is stored in your browser. There is no server, account or tracking.

## Publish with GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.

## Develop

Open `index.html` in a browser; there is no build step. Run `node test/test.js` after changing questions and `node test/state.js` after changing how progress is saved. Add new questions at the end of a topic's list in `js/bank.js`, because saved mistakes refer to them by position.
