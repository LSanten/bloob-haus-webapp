---
paths:
  - "lib/visualizers/**"
---
# Drawing code: this is its one home, and other apps draw from it

- **The shape trinity first,** all three (`CLAUDE.md` → "Read these first").
- **Another app uses these files as they are** (decided 2026-11-16). The letters and lockers app ("the post office", part
  of `LSanten/bloob-haus-cloud`, a private repo) copies a shape's pure files in on every deploy; `lib/visualizers/letter/`
  (`renderer.js`, `paper.js`, `styles.css`) was the first. Keep those files free of imports from this repo and typed with
  JSDoc, and put anything only this repo needs in the shape's `index.js`. Details:
  `docs/architecture/visualizers.md` → "One home for drawing code".
- **On the team?** After changing a file the letters app copies, run `scripts/sync-drawing-code.sh --ref <branch>` in
  `../bloob-haus-cloud` and look at it there. If that repo isn't on this computer, say in one line that the change wasn't
  seen in the letters app, and note it in the pull request.
- **Learned something a visualizer workbench should do?** One line in `docs/workbench-insights.md`.
