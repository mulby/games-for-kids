# Games for Kids

Story-driven learning games that run in a browser (built for an iPad).

Open `index.html` (The Wonder Shelf) to pick a game. Every collectible card a game awards is also saved to
`localStorage["gfk-collection"]`, and the shelf shows them all in one card binder (works when the games share one origin, e.g. GitHub Pages).

## Math
| Folder | Game | Skills |
| --- | --- | --- |
| `math/moonlit-map/` | **The Moonlit Map**: gentle adaptive skills check across six lands, with a grown-ups summary. Start here. | All, kindergarten to 3rd grade |
| `math/fairy-lantern-festival/` | **Fairy Lantern Festival**: fill lanterns with fireflies on ten-frames; decorate Teapot Cottage | Counting, making ten, teen numbers, tens and ones |
| `math/gemling-grids/` | **Gemling Grids**: kid sudoku/KenKen with crystal creatures and Nib the mole | Logic, addition, missing addends |
| `math/egypt-puzzles/` | **Miu's Magic Pyramids**: addition pyramids with Miu the temple cat | Addition, missing addends |
| `math/pirate-voyage/` | **The Shining Sea**: sail the islands of the Greek gods | Number partners, add/subtract within 20, tens and ones, equal sides |
| `math/toadstool-shop/` | **The Toadstool Shop**: run a shop in a toadstool; buy stock, serve customers, count the till, save up to decorate the shop and her own house (drag things around, pick wallpaper) | Money, adding, making change, equal groups, tens and ones |

Each game is one self-contained `index.html` that saves progress in localStorage and has a press-and-hold "Grown-ups" view.

## Skills chart (for grown-ups)
Every math problem in every game is filed under its **Common Core** standard (kindergarten to 3rd grade, codes like
`2.NBT.B.5`), so a grown-up can see how far she has come. Open **Grown-ups: math skills chart** at the bottom of the shelf.
- `shared/skills.js` (GFKSkills) holds the skill list, picks a standard from a problem's numbers (`GFKSkills.add([8, 5])`),
  and logs each try: right first time with no help or not, and how long it took. Saved in `localStorage["gfk-skills"]`
  (last 30 tries per skill), which the shelf syncs like any save and merges try by try across devices.
- A skill is **mastered** at 8 of the last 10 tries right first time on 2+ different days; **right, but slow** when plain facts
  are right but slower than knowing them (she is probably counting); **check again** after 3 weeks unseen.
- `shared/skill-chart.js` draws the chart on the shelf. The first time it runs it also brings in the history the
  Moonlit Map, Fairy Lantern Festival, Gemling Grids and Hoot's board had already saved.
- When adding a game or a new kind of problem, pass its standard to `GFKSkills.log(code, {ok, ms, game, bare})`.

## Break Time (just for fun)
Short, no-math 3D games for a break between practice games. The shelf offers one after about four minutes of
practice (`WORK_FOR_BREAK` in `index.html`), and each one then gives a single bonus for that break.
| Folder | Game | Bonus after practice |
| --- | --- | --- |
| `fun/bubble-garden/` | **Bubble Garden**: pop Posy the fairy's bubbles to free firefly friends | extra golden bubbles |
| `fun/mouse-house/` | **Hazel's House**: decorate a Maileg-style mouse room, drag things around, day and night | a parcel with new furniture |
| `fun/treasure-dig/` | **Treasure Dig**: rub sand away with Miu the cat to find Egyptian treasures for her museum | a rare treasure |

They share `shared/funkit.js` (stage, touch, sparkles, sounds, cards) on top of the felt-toy kit `shared/toy3d.js`.
The break note lives in `localStorage["gfk-break"]` (`{work, earned, used}`).

## Play Together
| Folder | Game |
| --- | --- |
| `fun/thimbleton/` | **Thimbleton**: two mice build a little town from found things (matchboxes, spools, cards, a teacup) for quirky neighbors, couch co-op on two Bluetooth controllers |

Thimbleton's screen is one view while the mice are close and splits along the line between them when they wander apart
(`fun/thimbleton/split.js`). The pieces have real physics (cannon-es, `shared/vendor/cannon-es.js`, MIT), so a wobbly
build can fall over, and B puts it back. Reading is the shortcut, never the gate: signs and wish notes show their word first,
and the voice reads it a moment later, so reading it is quicker. Controls: stick to walk, A to pick up, put down, go or read,
B to drop or undo a flop, X to turn what you hold, Y to call your buddy (hold to hop over to them).
At a keyboard, mouse 1 is WASD with F G R T and mouse 2 is the arrow keys with K L I O. Saved in `localStorage["funThimbleton.v1"]`.

## Voice
All games read aloud through one shared helper, `shared/voice.js` (copied into each game by `python3 tools/sync-voice.py`, so edit the shared file and re-run that).
It picks the most natural voice the device has (Premium or Enhanced iPad voices first), and a grown-up can pin a voice on The Wonder Shelf.
For recorded voices: `python3 tools/collect-voice-lines.py` lists the lines, then `ELEVENLABS_API_KEY=... node tools/make-voice-clips.mjs <voice_id>`
records them into `voice/`. The games play those clips when they exist and fall back to the device voice for anything not recorded.

## Cards and the binder
`shared/cards.js` (GFKCards) gives every game the same card look and pack-opening moment. Games call
`GFKCards.collect({game, id, name, emoji, rarity})`; new cards wait in a glowing pack button until she taps it.
Rarities: Common, Rare, Shiny (holo) and Legendary. Chance is kind: a card can come out Shiny (at least one in
every 7 packs), and some packs hold a bonus Wonder Charm (at least one in every 3 packs, never a duplicate).
The best are saved for last: each game's finale card is Legendary, and Crown Cards unlock at 8, 20, 35, 55
and 80 cards. The pack opening and the big binder viewer draw the card in WebGL (3D tilt, holo foil and gold shaders,
glitter, light rays and sparks), falling back to the CSS cards when WebGL is missing. Nothing is bought or lost. After editing `shared/cards.js`, run `python3 tools/sync-cards.py`
to copy it into every page.

## 3D art
Every game is drawn in real 3D with Three.js (vendored in `shared/vendor/`, no network needed).
Every model is built in code in one soft felt-toy style, so there are no image files or art licences to track.
`shared/toy3d.js` is the shared kit: felt, gloss, metal and glass materials, fairies, fireflies, trees, mushrooms,
a model baker and helpers that keep draw calls low for older iPads.

Each game keeps its rules, touch, saves, voice and cards unchanged and adds two files:
- `world3d.js` puts a 3D scene behind the page, keeps live 3D characters glued to their buttons, and bakes still
  things (counting objects, tiles, furniture) into images.
- `models3d.js` (`decor3d.js` in Fairy Lantern Festival) holds that game's own models.

Add `?g3d=0` to a game's address to see the old 2D look; games also fall back to 2D when WebGL is missing.
When publishing The Wonder Shelf, include `shared/toy3d.js`, `shared/vendor/*.js` and each game's `*3d.js` files.

## Reading
| Folder | Story | Skills |
| --- | --- | --- |
| `reading/missing-honey/` | **The Mystery of the Missing Honey**: an animated storybook about Wren the mouse (pages 1 to 3 so far). Each page reads aloud with word highlighting, and reading the glowing line plays that page's animation. | Reading fluency at Henry and Mudge level |

The story is drawn in WebGL from painted cut-out puppets: `rig/puppet.js` animates the parts listed in each `*.rig.js` file.
