# Cat Clan v0.9.30

Year 2 English typing + maths, 100 levels × 5 targets = 500 prompts,
every prompt unique across the whole game. 8 enemies in rotation
(Bug, Mouse, Fox Cub, and hostile cats Thorn, Midnight, Frost,
Ember, Hazel), never repeated
within a level.

## Prompt structure (`prompts_500.tsv`, embedded in `levels_data.js`)

- Levels 1–4: pure simple 3-letter English warm-up
- From level 5: every level mixes English + maths, alternating
  3 English / 2 maths and 2 English / 3 maths, interleaved E-M-E-M-E
- Difficulty rises every 5 levels (20 tiers): 3-letter + add within 10
  → blends + add/sub within 10 → 4-letter + within 20 → two-digit
  add/sub (no carry/borrow, then carry/borrow) → multiplication tables
  2/5/10, 3/4, 6/7, 8/9, mixed → two-step add/sub → missing number →
  multiplication missing → two-step mixed → hardest mixed →
  11/12 multiplication + two-step. English progresses 3-letter →
  4/5-letter → two-word phrases → 6/7-letter words → three-word and
  longer phrases.
- Rapid sequence: levels 3, 8, 13, ..., 98 slots 2-4 are three short
  words in a row ("Quick x3!", orange bar) at 6s (L3-23, 3-letter),
  7s (L28-53, 4-letter), 8s (L58-98, 4-5-letter); slots 1 and 5 stay
  normal (maths from L5, keeping the level mixed)
- Maths answers are digits only (missing-number answers too);
  commutative reverses never in the same or an adjacent level.

Regenerate with `python3 tools/generate_prompts_v0926.py`.

## Locks kept

Per-level story, one background per level, stamina 5, graded
per-question timer (above), wrong char does not advance or cost
stamina, title/story Start flow, level 100 completion + ending sentence,
visible countdown bar + seconds (last 3s red/flashing, hidden on story,
frozen during action animation, reset full per target) with per-question
graded timer_sec in the prompt table: English word 4 + letters x 2,
two-word 18 + letters, three-plus-word 24 + letters; maths 10s within
10, 12s within 20 / two-digit+one-digit / times tables, 14s two-digit
no carry/borrow, 16s carry/borrow, 15s mixed multiplication, 18s
two-step / missing number, 20s multiplication missing / two-step
mixed / hardest. Real frame animation (story idle 220ms, approach
110ms + movement,
correct pounce/hit, timeout atk/hit before reset; fox idle approach,
single-frame atk, idle + knockback hit, footY 121 vs 118 others).

## Run

Open `index.html` directly (`file://` works; prompts/story are embedded),
or serve the folder with any static server.

## Validate

```bash
node tools/validate_v0930.mjs
```

Checks 500 uniqueness, L5+ mixing, tier progression, every maths answer
recomputed, commutative separation, 8-enemy rotation, embedded-data
match, animation frames, and plays all 100 × 5 targets through the real
`typing.js`. Visual evidence: `animation_evidence.png`.

Equipment rewards (v0.9.30): one item every 5 levels, 20 items in
4 sets (Camp/Forest/Creek/Champion); current set accumulates on the
player in every pose, new set replaces the old. Reward screen after
L5/10/.../95 before the next story, Hero Medal after the ending.
Unlocked count persists in localStorage; title shows Gear n/20 with
the player wearing the latest set. Evidence: equipment_evidence.png.

Status: local only. Do not deploy until playtest OK + cat approval
(deployment: single push to main).
