# Cat Clan v0.9.25

Year 2 English typing + maths, 100 levels × 5 targets = 500 prompts,
every prompt unique across the whole game (no sliding-window repeats).

## Prompt bank (`prompts_500.tsv`, embedded in `levels_data.js`)

- Levels 1–20: 100 three-letter English words
- Levels 21–30: 50 one-digit additions
- Levels 31–40: 50 one-digit subtractions (answer ≥ 0)
- Levels 41–50: 50 two-digit additions (sum ≤ 99)
- Levels 51–60: 50 two-digit subtractions (answer > 0)
- Levels 61–80: 100 multiplications (factors 2–12, product ≤ 100;
  commutative reverses never in the same or an adjacent level)
- Levels 81–90: 50 four-letter English words
- Levels 91–100: 50 two-word phrases (type the space)

All 100 v0.9.24 prompts are retained once in their difficulty segment.
Regenerate with `python3 tools/generate_prompts_500.py`
(reads stage backgrounds from `../cat-clan-v0924/levels_100_math_bg.tsv`).

## Locks kept from v0.9.24

Per-level story, one background per level, stamina 5, timer
8 + answer length × 2 seconds, wrong char does not advance or cost
stamina, title/story Start flow, level 100 completion + ending sentence.

## Animation

Player cat is back on screen (battle_idle loop). Story screen: player and
target idle-cycle at 220ms/frame. Approaching target cycles battle_idle at
110ms/frame with bob/sway, moving left and growing as the timer runs out
(scale is only the timer cue). Correct answer: player pounce 4 frames,
target hit from the contact frame. Timeout: target atk 4 frames, player
hit from contact, then stamina/typed reset. Fox Cub approaches with idle frames only
(no walk pop; timeout atk is the single fox_cub_atk frame, hit is idle +
knockback/shake) with footY 121
alignment vs 118 for player/bug/mouse. All frames preloaded; whole
128x128 canvas anchored by foot line. Frame-sequence evidence:
`animation_evidence.png` (regenerate: `python3 tools/animation_evidence.py`).

## Run

Open `index.html` directly (`file://` works; prompts/story are embedded),
or serve the folder with any static server.

## Validate

```bash
node tools/validate_v0925.mjs
```

Checks 500 uniqueness, segment counts, every maths answer, commutative
separation, embedded-data match, and plays all 100 × 5 targets through
the real `typing.js` with stub DOM/canvas.

Status: local only. Do not deploy to GitHub until playtest OK.
