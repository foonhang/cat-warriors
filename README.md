# Cat Clan (貓族) — web prototype

**Version:** v0.8.5 (hold to walk; walk-and-talk captions, TTS off; Camp to Forest; color comic originals; no combat)

Kids ~7.5 journey walk, Getting There style. Hold to walk Camp → Forest. Short talks along the path. Junction changes the scene. Bug, Mouse, and Fox Cub are story characters only. New vehicles later.

## Run
```bash
cd mao-zu-proto && python3 -m http.server 8765
# open http://localhost:8765
```

## Smoke
```bash
node smoke_test.mjs
```

## v0.8.5 locks
- TTS off; subtitles only (no browser speech).
- Beats show short captions while walking; do not switch to a stopped dialogue mode.
- Camp far/mid/ground parallax and Forest wide from v0.8.4 stay.

## v0.8.4 locks
- Hold to walk along a path (Camp then Forest)
- Short story beats reuse existing cutscene / greeting lines (pre only)
- Junction at the end of Camp goes to Forest
- No Creek in this slice; ending teases it
- No turn combat, HP, or skills
- No new art or vehicles
- Player is the existing color comic Player (walk/atk/portrait share color idle)
- Companion (purple kitten) follows Kit
- Save key: `mao_zu_v08` (can continue muted/zone from `mao_zu_v07`)

Pages: parent CloudAgent push — do not self-push.


Local v0.8.4 preps hold-to-walk-right, 2880 Camp side-scroll and parallax layer hooks. Live Pages: apply Camp volume + far and Forest wide backgrounds.
