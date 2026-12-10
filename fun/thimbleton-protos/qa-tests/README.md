# Thimbleton QA

Two halves: QA mode in the browser (qa.js, next door) and these node tests that drive the same game without a screen.

## In the browser (iPad or desktop)

Add `?qa` to the page address, then any of:

- `&scenario=bedtime` start in a set state: start, bedtime, cramped, look-in, leaves, dry, build, empty-store, crowded, two-inside
- `&seed=7` same seed, same game every time
- `&bots=2` two scripted players join and the game starts
- `&paused=1`, `&speed=4`, `&boxes=1` (hit boxes and mouse paths)

Example: `life3d.html?qa&scenario=bedtime&boxes=1`

A page can also set `globalThis.QA_FORCE = true` before importing qa.js (the published QA copy does). Options then come from sessionStorage, and picking a scenario in the panel reloads the page into it.

The 🐞 button bottom-left opens the panel: pick a scenario, pause, step one frame or a second, 1×/4×/16×, hit boxes, jump to night or day, change the weather, add materials or a mouse, turn player 2 into a button masher, and copy the game state to paste into a bug report.

From the console (or Playwright) `window.QA` does the same: `QA.fast(60)`, `QA.hour(21)`, `QA.press(0,'a')`, `QA.persona(1,'masher')`, `QA.state()`. Problems it spots as it runs (a mouse inside furniture, the store going below zero, things held by nobody) collect in `QA.state().problems` and log as `QA ...` warnings.

## In node

```
npm install          # once, just linkedom
PAGE=/fun/thimbleton-protos/life3d.html LIFE=life3d.html node --import ./register.mjs ptest-qa.mjs
```

- `ptest-life`, `ptest-home`, `ptest-split`, `ptest-budget`, `ptest-qa`: pass/fail checks (use life.html for the greybox; ptest-home is 3D only)
- `persona.mjs <masher|wanderer|idle> <seed> <days> [scenario]`: plays whole days with two bots and prints one line of JSON with food, moods, problems and how often mice ended up inside furniture
