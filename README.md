# Cat Clan (貓族) — web prototype

**Version:** v0.9.12 (hold to walk; walk-and-talk captions, TTS off; official comiclock Kit/Companion idle 4 + walk 8; Camp to Forest; battle staging + Bug/Mouse battle idle 4; BUG-003–006 flip / companion behind / NPC standoff / caption-gate ending; BUG-005 talk-stand: walk away ok, cannot pass talking NPC until captions end)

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

## v0.9.0 locks
- Player (Kit) and Companion use official comiclock idle 4 + walk 8 frames (128×128, shared foot baseline). Do not point Player walk at `player_idle.png`. Do not use the rejected flash-look pack.
- TTS off and walk-and-talk captions from v0.8.5 stay. Camp far/mid/ground and Forest wide stay.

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

Camp first slice (v0.9.0): keep walk-and-talk and comiclock frames. Add short Camp fights (1 Bug, then clan pick, then 1 Mouse), Pounce only, max 3 rounds. Forest stays walk-and-talk until the Mouse fight is won.

## v0.9.1
Qualified v088 Kit/Companion idle 4 + walk 8 only. Rise frames are not shipped until 貓族 QAs a tighter rise 1/4 alignment.

## v0.9.2
Companion sit-to-walk uses qualified v088b rise 1–4, then the walk cycle. Kit has no rise pack. Old v088 rise is not used.

## v0.9.3
In battle, a mouse click or tap is one Pounce. The next click waits until that attack finishes (player contact on frame 3, then foe attack if still up). Numbers and win/lose rules are unchanged. Combat art waits for 貓族 QA.

## v0.9.4
Click or tap in battle is still one Pounce. Landing 3 normal Pounces fills a 3-pip meter (kept across fights, cleared on New Game). When full, Big Pounce deals 2× current Pounce damage, does not add a pip, then clears the meter. Camp Bug/Mouse numbers and 3-round rules are unchanged. Combat art still waits for 貓族 QA.

## v0.9.5
Qualified Kit combat frames only: standing battle idle 4, pounce 4 (contact on frame 3), hit 2 on the foe’s frame 3. Bug/Mouse combat art is not shipped. Numbers, click-to-Pounce, and Big Pounce are unchanged.

## v0.9.6

Qualified Bug/Mouse combat frames (atk 4 + hit 2, pack v091). In battle, the current foe uses this pack (stand on atk_1 until a battle idle exists); field idle is not used in battle. Kit combat, click / Big Pounce, and Camp numbers are unchanged.

## v0.9.7

Qualified Camp field idle 4 (v093) for Mama, Little Moss, Bug, and Mouse. On the field these use the 4-frame idle cycle (foot_y Mama 120 / Moss 119 / Bug 105 / Mouse 116). Combat still uses the v091 pack (foot 117); field idle is not used for the current foe in battle. Kit combat, click / Big Pounce, and Camp numbers are unchanged.

## v0.9.8

Qualified Forest field idle 4 (v094) for Old Grey, Pebble, and Fox Cub. On the field these use the 4-frame idle cycle (foot_y 120). Camp field idle 4 (v093) is unchanged. Combat still uses the v091 pack; field idle is not used for the current foe in battle. Kit combat, click / Big Pounce, and Camp numbers are unchanged.

## v0.9.9

After an NPC’s existing lines finish, walking near that same Camp or Forest field NPC again replays those same lines. No new story, no wandering AI, and no number or art changes. After a won fight, re-approaching Bug or Mouse does not start the fight again (it only replays the existing victory line). Hold the right side of the screen to walk forward, and the left side to walk back along the path so you can re-approach. Kit combat, click / Big Pounce, and Camp numbers are unchanged.

## v0.9.10

Battle staging: Kit left / current foe right with foot points at least 280px apart (screen mid ±140). Contact frame (BATTLE_CONTACT_I) may lunge 48px toward the opponent, then return to stand. Current foe is not drawn at field x during battle. Companion parks further left of Kit (no new combat moves). Qualified Bug/Mouse battle idle 4 (v095, foot_y 117) plays on stand; atk/hit stay v091. Numbers, story, and save key `mao_zu_v090` are unchanged.

## v0.9.11

BUG-003: Kit and Companion draw horizontally flipped when facing left (`facing === -1`); battle stand stays facing right (no left flip). BUG-004: companion follows behind the move/facing direction (right: player.x−40, left: player.x+40), same y+20 lerp. BUG-005: on dialogue/battle beat trigger, stand beside the NPC (~80px on the approach side), then existing battle staging (≥280px) still applies. BUG-006: Forest ending (“Creek awaits next!”) waits until captions finish if they are still playing at the path end. Quest HUD (BUG-007) unchanged. Numbers, story, and save key `mao_zu_v090` are unchanged.


## v0.9.12

BUG-005 residual: while captions/dialogue are playing for the NPC you just triggered, you may keep walking away, but you cannot walk into or past that NPC (stay at least `TALK_STAND_GAP` 80px on the approach side). After captions finish, walking past is allowed again. Quest HUD (BUG-007) unchanged. Numbers, story, and save key `mao_zu_v090` are unchanged.

