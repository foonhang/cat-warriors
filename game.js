/* Cat Clan RPG light v0.9.16 — hold to walk right, side-scroll + parallax, eased camera, slim HUD, Camp far/mid/ground parallax, Forest wide 2880; color comic originals; official comiclock Kit/Companion; v088 QAd idle 4 + walk 8; Companion v088b sit-to-walk rise 1–4 then walk; TTS off, walk-and-talk captions; short Camp combat + clan pick; Camp v093 + Forest v094 field idle 4; re-approach replays existing lines, no forced rematch; battle staging left/right + Bug/Mouse battle idle 4 (v095); BUG-003–006 + talkStand; Forest job pick + Pebble Bug; BUG-008 draw current battle foe at stand even without field NPC; BUG-009 show clickable OK/Next during captions (2s auto backup); BUG-010 drop unused btn_*.png config keys; Forest second cut: reuse Mouse after Pebble Bug, before Fox Cub, no bonus, no field NPC */
(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  let CFG = null;
  let STR = null;
  let artImages = {};

  const $ = (id) => document.getElementById(id);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  let muted = false;
  function speak(_text) { /* TTS off — subtitles only */ }
  function replay() {}

  const ZONES = ["Camp", "Forest"];
  const W = 960, H = 540;
  const WORLD_W = 2880;
  const ASSET_VER = "0.9.16";
  const TALK_STAND_GAP = 80; // locked: stand / stay at least 80px from the NPC you are talking to
  const FOREST_MOUSE_X = 1620; // path point between Pebble (1260) and Fox Cub (1980); no field NPC

  const PATHS = {
    Camp: [
      { x: 320, y: 384 },
      { x: 900, y: 384, beat: { id: "mama", cutscene: "1" } },
      { x: 1290, y: 384, beat: { id: "moss", cutscene: "2" } },
      { x: 1740, y: 384, beat: { id: "bug", keys: ["bug_0"], speaker: "bug" } },
      { x: 2100, y: 384, beat: { id: "mouse", keys: ["mouse_0"], speaker: "mouse" } },
      { x: 2500, y: 384 },
      { x: 2660, y: 360 },
      { x: 2740, y: 305 },
      { x: 2770, y: 280 },
    ],
    Forest: [
      { x: 260, y: 396 },
      { x: 840, y: 396, beat: { id: "oldGrey", cutscene: "3" } },
      { x: 1260, y: 396, beat: { id: "pebble", cutscene: "4" } },
      { x: 1980, y: 396, beat: { id: "foxCub", cutscene: "5" } },
      { x: 2680, y: 364 },
    ],
  };

  const state = {
    mode: "title", // title | explore | ending | pause
    zone: "Camp",
    player: { x: 160, y: 300, r: 28, facing: 1 },
    companion: { x: 120, y: 320, r: 22, facing: 1 },
    npcs: [],
    dialogueQueue: [],
    dialogueCb: null,
    dialogueSpeaker: null,
    _cutsceneLines: null,
    captionOpen: false,
    captionT: 0,
    targetArrow: null,
    holding: false,
    holdX: null,
    pathI: 0,
    talked: {},
    zoneCoolUntil: 0,
    camX: 0,
    anim: { walkT: 0, walkFlip: 0, walkI: 0, idleT: 0, idleI: 0, riseT: 0, riseI: 0, compRise: false, compWalkI: 0, compWalkT: 0, compWasWalk: false },
    pounce: 3,
    fur: 2,
    spark: 2,
    hp: 8,
    clan: null,
    job: null, // Forest one-time: Dasher | Mender | Growler
    pickKind: "clan", // clan | job — reused clan-screen cards
    bugFightWon: false,
    mouseFightWon: false,
    forestBugWon: false, // Forest Pebble reuse Bug; win awards no ability
    forestMouseWon: false, // Forest path reuse Mouse after Pebble Bug; win awards no ability
    l1PounceAwarded: false,
    l2FurAwarded: false,
    pounceCharge: 0,
    battle: null,
    blockWalk: false,
    prevMode: "explore",
    talkStand: null, // { nx, side } side 1 = stand left of NPC (cannot pass nx-80 until captions end)
  };


  function hpMax() {
    return (CFG && CFG.HP_BASE != null ? CFG.HP_BASE : 6) + (state.fur || 0);
  }

  function resetProgress() {
    state.pounce = (CFG && CFG.START_POUNCE != null) ? CFG.START_POUNCE : 3;
    state.fur = (CFG && CFG.START_FUR != null) ? CFG.START_FUR : 2;
    state.spark = (CFG && CFG.START_SPARK != null) ? CFG.START_SPARK : 2;
    state.hp = hpMax();
    state.clan = null;
    state.job = null;
    state.pickKind = "clan";
    state.bugFightWon = false;
    state.mouseFightWon = false;
    state.forestBugWon = false;
    state.forestMouseWon = false;
    state.l1PounceAwarded = false;
    state.l2FurAwarded = false;
    state.pounceCharge = 0;
    state.battle = null;
    state.blockWalk = false;
    state.prevMode = "explore";
    state.talkStand = null;
  }

  function zoneBgColor(zone) {
    return CFG.placeholderColors[
      zone === "Camp" ? "bgCamp" : zone === "Forest" ? "bgForest" : "bgCreek"
    ];
  }

  function zoneIndex(zone) {
    const i = ZONES.indexOf(zone || state.zone);
    return i < 0 ? 0 : i;
  }

  function zonePath(zone) {
    return PATHS[zone || state.zone] || PATHS.Camp;
  }

  function worldWidth(zone) {
    return WORLD_W;
  }

  function targetCameraX() {
    return clamp(state.player.x - W / 2, 0, Math.max(0, worldWidth() - W));
  }

  function cameraX() {
    return state.camX;
  }

  function updateCamera() {
    const target = targetCameraX();
    state.camX += (target - state.camX) * 0.12;
    if (Math.abs(target - state.camX) < 0.4) state.camX = target;
  }

  function drawParallaxLayer(img, parallax, cam, ww) {
    const dw = img.naturalWidth >= ww * 0.8 ? img.naturalWidth : ww;
    const sx = cam * parallax;
    ctx.drawImage(img, -sx, 0, dw, H);
  }

  function drawWorldBg(cam) {
    const ww = worldWidth();
    const prefix = state.zone === "Camp" ? "bgCamp" : state.zone === "Forest" ? "bgForest" : "bgCreek";
    const layers = [
      { key: prefix + "Far", par: 0.25 },
      { key: prefix + "Mid", par: 0.55 },
      { key: prefix + "Ground", par: 1 },
    ];
    let painted = false;
    for (const layer of layers) {
      if (artLoaded(layer.key)) {
        drawParallaxLayer(artImages[layer.key], layer.par, cam, ww);
        painted = true;
      }
    }
    if (!painted && artLoaded(prefix)) {
      drawParallaxLayer(artImages[prefix], 1, cam, ww);
      painted = true;
    }
    if (!painted) {
      ctx.fillStyle = zoneBgColor(state.zone);
      ctx.fillRect(0, 0, W, H);
    }
  }

  function npcDef(zone) {
    if (zone === "Camp") {
      return [
        { id: "mama", kind: "mamaCat", name: "Mama Cat", x: 900, y: 384, r: 30 },
        { id: "moss", kind: "littleMoss", name: "Little Moss", x: 1290, y: 384, r: 28 },
        { id: "bug", kind: "bug", name: "Bug", x: 1740, y: 384, r: 22 },
        { id: "mouse", kind: "mouse", name: "Mouse", x: 2100, y: 384, r: 24 },
      ];
    }
    return [
      { id: "oldGrey", kind: "oldGrey", name: "Old Grey", x: 840, y: 396, r: 30 },
      { id: "pebble", kind: "pebble", name: "Pebble", x: 1260, y: 396, r: 26 },
      { id: "foxCub", kind: "foxCub", name: "Fox Cub", x: 1980, y: 396, r: 34 },
    ];
  }


  function companionFollowX(p) {
    const face = p && p.facing === -1 ? -1 : 1;
    return p.x - 40 * face;
  }

  function syncCompanionBehind() {
    const p = state.player;
    const face = p.facing === -1 ? -1 : 1;
    state.companion.x = companionFollowX(p);
    state.companion.y = p.y + 20;
    state.companion.facing = face;
  }

  function applyBeatStandoff(node, approachFacing) {
    if (!node || !node.beat) return;
    const face = approachFacing === -1 ? -1 : 1;
    const beat = node.beat;
    const npc = state.npcs.find((n) => n.id === beat.id || n.kind === beat.id);
    const nx = npc ? npc.x : node.x;
    // Approached from left (facing 1): npc.x - 80; from right (facing -1): npc.x + 80
    state.player.x = nx - TALK_STAND_GAP * face;
    state.player.facing = face;
    state.talkStand = { nx: nx, side: face };
    syncCompanionBehind();
  }

  function clearTalkStand() {
    state.talkStand = null;
  }

  function talkStandLimitX() {
    const t = state.talkStand;
    if (!t || !captionsBusy()) {
      if (!captionsBusy()) state.talkStand = null;
      return null;
    }
    return t.nx - TALK_STAND_GAP * t.side;
  }

  // During captions, block walking into / past the NPC you are talking to; walking away is allowed.
  function clampTalkStandX(destX) {
    const limit = talkStandLimitX();
    if (limit == null) return destX;
    const t = state.talkStand;
    if (t.side === 1 && destX > limit) return limit;
    if (t.side === -1 && destX < limit) return limit;
    return destX;
  }

  function maybeFinishForestAfterCaptions() {
    if (state.zone !== "Forest") return;
    if (state.mode !== "explore") return;
    if (captionsBusy()) return;
    const path = zonePath();
    if (state.pathI < path.length - 1) return;
    if (performance.now() < state.zoneCoolUntil) return;
    finishForest();
  }

  function spawnZone(zone, enterFrom) {
    state.zone = zone;
    state.npcs = npcDef(zone).map((n) => ({ ...n }));
    const path = zonePath(zone);
    state.pathI = 0;
    const start = path[0];
    state.player.x = start.x;
    state.player.y = start.y;
    state.player.facing = 1;
    state.talkStand = null;
    syncCompanionBehind();
    state.anim.compRise = false;
    state.anim.riseI = 0;
    state.anim.riseT = 0;
    state.anim.compWalkI = 0;
    state.camX = targetCameraX();
    state.zoneCoolUntil = performance.now() + 400;
    updateQuestHud();
    saveGame();
  }

  function playerDisplayName() {
    return CFG.PLAYER_NAME || "Kit";
  }

  function interpolatePlayerName(text) {
    return String(text || "").replace(/\{playerName\}/g, playerDisplayName());
  }

  function updateHud() {
    $("ver").textContent = CFG.version;
    const zoneEl = $("zone-text");
    if (zoneEl) zoneEl.textContent = state.zone;
  }

  function updateQuestHud() {
    const q = $("quest-text");
    const ico = $("quest-icon");
    const icons = { Camp: "⛺", Forest: "🌲" };
    ico.textContent = icons[state.zone] || "🐱";
    const key = state.zone === "Forest" ? "forest" : "camp";
    q.textContent = (STR.quest && STR.quest[key]) || STR.ui.hint_walk;
    updateHud();
    updateArrowTarget();
  }

  function updateArrowTarget() {
    const path = zonePath();
    for (let i = state.pathI + 1; i < path.length; i++) {
      if (path[i].beat && !state.talked[path[i].beat.id]) {
        state.targetArrow = { x: path[i].x, y: path[i].y - 50 };
        return;
      }
    }
    const last = path[path.length - 1];
    if (last && state.pathI < path.length - 1) {
      state.targetArrow = { x: last.x, y: last.y - 20 };
    } else {
      state.targetArrow = null;
    }
  }

  function updateMuteBtn() {
    $("btn-mute").textContent = muted ? "🔇" : "🔊";
  }

  function showToast(msg, ms = 1600) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), ms);
  }

  function setMode(m) {
    state.mode = m;
    const showCaption = (m === "explore" || m === "battle") && state.captionOpen;
    $("dialogue").classList.toggle("hidden", !showCaption);
    $("ending-screen").classList.toggle("hidden", m !== "ending");
    $("pause-screen").classList.toggle("hidden", m !== "pause");
    $("title-screen").classList.toggle("hidden", m !== "title");
    const battleUi = $("battle-ui");
    if (battleUi) battleUi.classList.toggle("hidden", m !== "battle");
    const clanScreen = $("clan-screen");
    if (clanScreen) clanScreen.classList.toggle("hidden", m !== "clan");
  }

  function showCaptionOverlay() {
    state.captionOpen = true;
    state.captionT = 0;
    $("dialogue").classList.remove("hidden");
  }

  function hideCaptionOverlay() {
    state.captionOpen = false;
    state.captionT = 0;
    $("dialogue").classList.add("hidden");
  }

  function queueCaptions(keys, cb, speakerKind, cutsceneLines) {
    if (!keys || !keys.length) {
      if (cb) cb();
      return;
    }
    const starting = !state.captionOpen && !state.dialogueQueue.length;
    state.dialogueQueue.push(...keys.slice());
    if (cb) {
      const prev = state.dialogueCb;
      state.dialogueCb = () => {
        if (prev) prev();
        cb();
      };
    }
    if (speakerKind) state.dialogueSpeaker = speakerKind;
    if (cutsceneLines && cutsceneLines.length) {
      state._cutsceneLines = (state._cutsceneLines || []).concat(cutsceneLines);
    }
    if (starting) nextCaptionLine();
  }

  function playCutsceneBlock(block, cb) {
    if (!block || !block.length) {
      if (cb) cb();
      return;
    }
    const keys = block.map((line) => line.key);
    queueCaptions(keys, cb, block[0].speaker, block.slice());
  }

  function showDialogue(keys, cb, speakerKind) {
    queueCaptions(keys, cb || null, speakerKind || null, null);
  }

  function resolveSpeaker(key) {
    if (state._cutsceneLines) {
      const line = state._cutsceneLines.find((l) => l.key === key);
      if (line) return line.speaker;
    }
    if (/^bug_/.test(key)) return "bug";
    if (/^mouse_/.test(key)) return "mouse";
    if (/^lv1_/.test(key)) return "mamaCat";
    if (/^lv2_/.test(key)) return "littleMoss";
    if (/pebble|lv4_pre_1|lv4_pre_3|lv4_post_0|lv5_pre_3|lv5_post_3|creek_teaser/.test(key)) return "pebble";
    if (/fox|lv5_post_0/.test(key)) return "foxCub";
    if (/oldGrey|lv3_|lv4_pre_0|lv4_post_1|lv5_pre_0|lv5_pre_2|lv5_post_2/.test(key)) return "oldGrey";
    return state.dialogueSpeaker || "player";
  }

  function setDialoguePortrait(kind) {
    const av = $("dlg-avatar");
    const portKey = kind + "Portrait";
    const img = artImages[portKey];
    const col = CFG.placeholderColors[kind] || CFG.placeholderColors.oldGrey || "#9a9a9a";
    if (img && img.complete && img.naturalWidth) {
      av.style.backgroundColor = col;
      av.style.backgroundImage = "url(" + CFG.art[portKey] + ")";
      av.style.backgroundSize = "cover";
      av.style.backgroundPosition = "center";
      av.style.backgroundRepeat = "no-repeat";
    } else {
      av.style.backgroundImage = "none";
      av.style.background = col;
    }
  }

  function nextCaptionLine() {
    if (!state.dialogueQueue.length) {
      const cb = state.dialogueCb;
      state.dialogueCb = null;
      state.dialogueSpeaker = null;
      state._cutsceneLines = null;
      hideCaptionOverlay();
      clearTalkStand();
      if (cb) cb();
      updateArrowTarget();
      saveGame();
      // BUG-006: captions just finished — if already at Forest path end, enter existing ending
      maybeFinishForestAfterCaptions();
      return;
    }
    const key = state.dialogueQueue.shift();
    const raw = STR.dialogue[key] || STR.ui[key] || key;
    const text = interpolatePlayerName(raw);
    $("dlg-text").textContent = text;
    let speaker = resolveSpeaker(key);
    if (state._cutsceneLines) {
      const hit = state._cutsceneLines.find((l) => l.key === key);
      if (hit) speaker = hit.speaker;
    }
    setDialoguePortrait(speaker);
    showCaptionOverlay();
  }

  function captionsBusy() {
    return !!(state.captionOpen || (state.dialogueQueue && state.dialogueQueue.length));
  }

  function playBeatLines(beat) {
    if (!beat) return;
    if (beat.cutscene) {
      const block = CFG.CUTSCENES[String(beat.cutscene)] || {};
      const lines = block.pre || [];
      if (lines.length) playCutsceneBlock(lines, null);
      if (beat.id === "mama") showDialogue(["l1_try_bug"], null, "mamaCat");
      return;
    }
    if (beat.keys && beat.keys.length) {
      showDialogue(beat.keys, null, beat.speaker);
    }
  }

  function playBeat(beat) {
    if (!beat) return false;
    const heard = !!state.talked[beat.id];
    if (beat.id === "bug") {
      if (state.bugFightWon) {
        state.talked.bug = true;
        // After a win, replay the existing victory line only; never force the fight again.
        if (heard && !captionsBusy()) showDialogue(["l1_nice_catch"], null, "mamaCat");
        return false;
      }
      beginBugFight();
      return true;
    }
    if (beat.id === "mouse") {
      if (state.mouseFightWon) {
        state.talked.mouse = true;
        if (heard && !captionsBusy()) showDialogue(["l2_forest_open"], null, "mamaCat");
        return false;
      }
      beginMouseFlow();
      return true;
    }
    if (heard) {
      // Re-approach after the last lines finished: replay the same existing lines, no new story.
      if (!captionsBusy()) playBeatLines(beat);
      // If Forest Bug was interrupted before a win, resume after replaying is not forced — resumePendingBeat handles continue.
      return false;
    }
    state.talked[beat.id] = true;
    updateArrowTarget();
    saveGame();
    if (beat.id === "oldGrey") {
      playOldGreyFirst(beat);
      return false;
    }
    if (beat.id === "pebble") {
      playPebbleFirst(beat);
      return false;
    }
    playBeatLines(beat);
    return false;
  }

  function beginBugFight() {
    state.holding = false;
    state.blockWalk = true;
    showDialogue(["l1_tap_pounce"], () => startBattle("Bug", "camp"), "mamaCat");
  }

  function beginForestBugFight() {
    if (state.forestBugWon) return;
    state.holding = false;
    state.blockWalk = true;
    showDialogue(["forest_another_bug"], () => startBattle("Bug", "forest"), "pebble");
  }

  function beginForestMouseFight() {
    if (!state.forestBugWon || state.forestMouseWon) return;
    if (state.mode === "battle" || state.mode === "clan") return;
    if (state.blockWalk) return; // already prompting / in a locked beat
    state.holding = false;
    state.blockWalk = true;
    showDialogue(["l2_mouse_careful"], () => startBattle("Mouse", "forest"), "mamaCat");
  }

  function maybeForestMouseEncounter(prevX, nextX) {
    if (state.zone !== "Forest") return false;
    if (!state.forestBugWon || state.forestMouseWon) return false;
    if (state.mode !== "explore") return false;
    if (state.blockWalk) return false;
    const crossed =
      (prevX < FOREST_MOUSE_X && nextX >= FOREST_MOUSE_X) ||
      (prevX > FOREST_MOUSE_X && nextX <= FOREST_MOUSE_X) ||
      (prevX === FOREST_MOUSE_X && nextX !== FOREST_MOUSE_X);
    if (!crossed) return false;
    state.player.x = FOREST_MOUSE_X;
    beginForestMouseFight();
    return true;
  }

  function maybeResumeForestMouse() {
    if (state.zone !== "Forest") return;
    if (!state.forestBugWon || state.forestMouseWon) return;
    if (state.mode !== "explore") return;
    if (state.talked.foxCub) return; // already past Fox Cub story; do not insert Mouse after it
    if (state.player.x + 1 < FOREST_MOUSE_X) return;
    beginForestMouseFight();
  }

  function playOldGreyFirst(beat) {
    const block = CFG.CUTSCENES[String(beat.cutscene)] || {};
    const lines = block.pre || [];
    const after = () => {
      if (!state.job) openJobPick();
    };
    if (lines.length) playCutsceneBlock(lines, after);
    else after();
  }

  function playPebbleFirst(beat) {
    const block = CFG.CUTSCENES[String(beat.cutscene)] || {};
    const lines = block.pre || [];
    const after = () => {
      if (!state.forestBugWon) beginForestBugFight();
    };
    if (lines.length) playCutsceneBlock(lines, after);
    else after();
  }

  function beginMouseFlow() {
    state.holding = false;
    state.blockWalk = true;
    if (!state.clan) {
      openClanPick();
      return;
    }
    showDialogue(["l2_mouse_careful"], () => startBattle("Mouse", "camp"), "mamaCat");
  }

  function fillClanCardsFromConfig() {
    document.querySelectorAll(".clan-card").forEach((btn) => {
      const id = btn.getAttribute("data-clan");
      const nameEl = btn.querySelector("strong");
      const bodyEl = btn.querySelector("span");
      const def = (CFG.CLANS || {})[id] || {};
      if (nameEl && def.nameKey && STR.ui[def.nameKey]) nameEl.textContent = STR.ui[def.nameKey];
      if (bodyEl && def.bodyKey && STR.ui[def.bodyKey]) bodyEl.textContent = STR.ui[def.bodyKey];
    });
  }

  function fillJobCards() {
    const order = ["Dasher", "Mender", "Growler"];
    const cards = document.querySelectorAll(".clan-card");
    cards.forEach((btn, i) => {
      const id = order[i];
      if (!id) return;
      const def = (CFG.JOBS || {})[id] || {};
      btn.setAttribute("data-pick", id);
      const nameEl = btn.querySelector("strong");
      const bodyEl = btn.querySelector("span");
      if (nameEl) nameEl.textContent = (STR.ui && STR.ui[def.nameKey]) || id;
      if (bodyEl) bodyEl.textContent = (STR.ui && STR.ui[def.bodyKey]) || def.body || "";
    });
  }

  function openClanPick() {
    state.pickKind = "clan";
    // restore clan card labels + data-clan ids
    const order = ["Goldenback", "Driftmoss", "Stonepatch"];
    document.querySelectorAll(".clan-card").forEach((btn, i) => {
      if (order[i]) btn.setAttribute("data-clan", order[i]);
      btn.removeAttribute("data-pick");
    });
    fillClanCardsFromConfig();
    const ask = $("clan-ask");
    if (ask) ask.textContent = STR.dialogue.l2_clan_ask || STR.ui.clan_ask || "What kind of cat are you?";
    setMode("clan");
  }

  function openJobPick() {
    if (state.job) return;
    state.pickKind = "job";
    state.holding = false;
    fillJobCards();
    const ask = $("clan-ask");
    if (ask) ask.textContent = STR.dialogue.job_ask || STR.ui.job_ask || "Choose a job.";
    setMode("clan");
  }

  function applyStatBonus(stat, bonus) {
    const b = bonus || 1;
    if (stat === "pounce") state.pounce += b;
    else if (stat === "spark") state.spark += b;
    else if (stat === "fur") {
      state.fur += b;
      state.hp = hpMax();
    }
  }

  function applyClan(id) {
    if (state.clan) return;
    const def = (CFG.CLANS || {})[id];
    if (!def) return;
    state.clan = id;
    applyStatBonus(def.stat, def.bonus || 1);
    saveGame();
    setMode("explore");
    showDialogue(["l2_mouse_careful"], () => startBattle("Mouse", "camp"), "mamaCat");
  }

  function applyJob(id) {
    if (state.job) return;
    const def = (CFG.JOBS || {})[id];
    if (!def) return;
    state.job = id;
    applyStatBonus(def.stat, def.bonus || 1);
    state.blockWalk = false;
    saveGame();
    setMode("explore");
  }

  function onPickCard(btn) {
    if (state.pickKind === "job") {
      const id = btn.getAttribute("data-pick") || btn.getAttribute("data-clan");
      applyJob(id);
      return;
    }
    applyClan(btn.getAttribute("data-clan"));
  }

  function startBattle(type, source) {
    const e = (CFG.ENEMIES || {})[type] || { hp: 1, atk: 1 };
    state.battle = {
      type,
      source: source || "camp",
      enemyHp: e.hp,
      enemyMax: e.hp,
      enemyAtk: e.atk,
      round: 1,
      busy: false,
      phase: null,
      frameI: 0,
      frameT: 0,
      contactDone: false,
      big: false,
    };
    state.holding = false;
    state.blockWalk = true;
    setMode("battle");
    updateBattleUi();
  }

  function updateBattleUi() {
    const b = state.battle;
    if (!b) return;
    const fill = $("hp-fill");
    const max = hpMax();
    if (fill) fill.style.width = (max ? (100 * state.hp / max) : 0) + "%";
    const enemy = $("enemy-hp");
    if (enemy) enemy.textContent = b.type + " " + Math.max(0, b.enemyHp) + "/" + b.enemyMax;
    const status = $("battle-status");
    const maxR = CFG.MAX_ROUNDS || 3;
    if (status) status.textContent = (STR.ui.round || "Round") + " " + b.round + "/" + maxR;
    const btn = $("btn-pounce");
    if (btn) {
      btn.disabled = !!b.busy;
      const label = STR.ui.pounce || "Pounce";
      btn.innerHTML = '<span class="ico">🐾</span>' + label;
    }
    const maxC = (CFG && CFG.POUNCE_CHARGE_MAX) || 3;
    const charge = clamp(state.pounceCharge || 0, 0, maxC);
    document.querySelectorAll("#pounce-meter .pip").forEach((el) => {
      const n = Number(el.getAttribute("data-pip"));
      el.classList.toggle("filled", n <= charge);
    });
    const bigBtn = $("btn-big-pounce");
    if (bigBtn) {
      bigBtn.disabled = !!b.busy || charge < maxC;
      const label = STR.ui.big_pounce || "Big Pounce";
      bigBtn.innerHTML = '<span class="ico">🐾</span>' + label;
    }
  }

  const BATTLE_FRAME_T = 0.11;
  const BATTLE_FRAMES = 4;
  const BATTLE_CONTACT_I = 2; // 3rd frame: apply damage / hit, then finish the 4-frame attack
  const BATTLE_STAND_GAP = 280; // locked: Kit left / foe right foot points at least 280px apart
  const BATTLE_LUNGE_PX = 48; // contact-frame lean toward opponent, then return to stand

  function battleFoeRadius() {
    const fk = foeKind();
    const foe = state.npcs.find((n) => n.kind === fk);
    if (foe && foe.r) return foe.r;
    // Camp Bug / Mouse field radii when Forest (or any zone) has no matching field NPC
    if (fk === "bug") return 22;
    if (fk === "mouse") return 24;
    return 28;
  }

  function battleStandScreen() {
    const mid = W / 2;
    const half = BATTLE_STAND_GAP / 2;
    const playerX = mid - half; // 340
    const foeX = mid + half; // 620
    const foe = state.npcs.find((n) => n.kind === foeKind());
    const playerY = state.player.y;
    const foeY = foe ? foe.y : playerY;
    // Companion: keep visible, parked further left of Kit (no locked combat stand)
    const compX = playerX - 56;
    const compY = playerY + 20;
    return { playerX, foeX, playerY, foeY, compX, compY, foeR: battleFoeRadius() };
  }

  function battleLunge(side) {
    const b = state.battle;
    if (!b || !b.busy) return 0;
    // CONTACT frame and remaining attack frames lean; after the attack phase ends they return to stand
    if (side === "player" && b.phase === "pounce" && b.frameI >= BATTLE_CONTACT_I) return BATTLE_LUNGE_PX;
    if (side === "foe" && b.phase === "foeAtk" && b.frameI >= BATTLE_CONTACT_I) return -BATTLE_LUNGE_PX;
    return 0;
  }


  function startPlayerAttack(isBig) {
    const b = state.battle;
    if (state.mode !== "battle" || !b || b.busy) return;
    const maxC = (CFG && CFG.POUNCE_CHARGE_MAX) || 3;
    if (isBig && (state.pounceCharge || 0) < maxC) return;
    b.busy = true;
    b.phase = "pounce";
    b.frameI = 0;
    b.frameT = 0;
    b.contactDone = false;
    b.big = !!isBig;
    updateBattleUi();
  }

  function onPounce() {
    startPlayerAttack(false);
  }

  function onBigPounce() {
    startPlayerAttack(true);
  }

  function applyPounceContact() {
    const b = state.battle;
    if (!b) return;
    const maxC = (CFG && CFG.POUNCE_CHARGE_MAX) || 3;
    const mult = b.big ? ((CFG && CFG.BIG_POUNCE_MULT) || 2) : 1;
    b.enemyHp -= state.pounce * mult;
    if (b.enemyHp <= 0) b.enemyHp = 0;
    if (b.big) state.pounceCharge = 0;
    else state.pounceCharge = Math.min(maxC, (state.pounceCharge || 0) + 1);
    saveGame();
    updateBattleUi();
  }

  function applyFoeContact() {
    const b = state.battle;
    if (!b) return;
    state.hp -= b.enemyAtk;
    if (state.hp <= 0) state.hp = 0;
    updateBattleUi();
  }

  function finishPouncePhase() {
    const b = state.battle;
    if (!b) return;
    if (b.enemyHp <= 0) {
      endBattleWin();
      return;
    }
    b.phase = "foeAtk";
    b.frameI = 0;
    b.frameT = 0;
    b.contactDone = false;
    updateBattleUi();
  }

  function finishFoePhase() {
    const b = state.battle;
    if (!b) return;
    const maxR = CFG.MAX_ROUNDS || 3;
    if (state.hp <= 0 || b.round >= maxR) {
      endBattleLose();
      return;
    }
    b.round += 1;
    b.busy = false;
    b.phase = null;
    b.frameI = 0;
    b.frameT = 0;
    b.contactDone = false;
    updateBattleUi();
  }

  function tickBattle(dt) {
    const b = state.battle;
    if (!b || !b.busy || (b.phase !== "pounce" && b.phase !== "foeAtk")) return;
    b.frameT += dt;
    if (b.frameT < BATTLE_FRAME_T) return;
    b.frameT -= BATTLE_FRAME_T;
    b.frameI += 1;
    if (!b.contactDone && b.frameI === BATTLE_CONTACT_I) {
      b.contactDone = true;
      if (b.phase === "pounce") applyPounceContact();
      else applyFoeContact();
      if (!state.battle) return;
    }
    if (b.frameI >= BATTLE_FRAMES) {
      if (b.phase === "pounce") finishPouncePhase();
      else finishFoePhase();
    }
  }

  function onBattleUiPointer(evt) {
    if (state.mode !== "battle") return;
    if (evt.button != null && evt.button !== 0) return;
    const t = evt.target;
    if (t && t.closest && t.closest("#top-tools")) return;
    evt.preventDefault();
    if (t && t.closest && t.closest("#btn-big-pounce")) onBigPounce();
    else onPounce();
  }

  function endBattleWin() {
    const type = state.battle && state.battle.type;
    state._lastBattleSource = state.battle && state.battle.source;
    state.battle = null;
    setMode("explore");
    if (type === "Bug") {
      const src = state._lastBattleSource || "camp";
      state._lastBattleSource = null;
      if (src === "forest") {
        // Forest Pebble reuse Bug: same HP/ATK, no ability award
        state.forestBugWon = true;
        state.blockWalk = false;
      } else {
        if (!state.l1PounceAwarded) {
          state.pounce += (CFG.L1_WIN_BONUS && CFG.L1_WIN_BONUS.bonus) || 1;
          state.l1PounceAwarded = true;
        }
        state.bugFightWon = true;
        state.talked.bug = true;
        state.blockWalk = false;
        showDialogue(["l1_nice_catch"], null, "mamaCat");
      }
    } else if (type === "Mouse") {
      const src = state._lastBattleSource || "camp";
      state._lastBattleSource = null;
      if (src === "forest") {
        // Forest path reuse Mouse: same HP/ATK, no ability award
        state.forestMouseWon = true;
        state.blockWalk = false;
      } else {
        if (!state.l2FurAwarded) {
          state.fur += (CFG.L2_WIN_BONUS && CFG.L2_WIN_BONUS.bonus) || 1;
          state.l2FurAwarded = true;
          state.hp = hpMax();
        }
        state.mouseFightWon = true;
        state.talked.mouse = true;
        state.blockWalk = false;
        showDialogue(["l2_forest_open"], null, "mamaCat");
      }
    } else {
      state.blockWalk = false;
    }
    updateArrowTarget();
    saveGame();
  }

  function endBattleLose() {
    const type = state.battle && state.battle.type;
    const source = state.battle && state.battle.source;
    state.hp = hpMax();
    startBattle(type, source || "camp");
  }

  function resumePendingBeat() {
    if (state.mode === "battle" || state.mode === "clan") return;
    maybeResumeForestMouse();
    if (state.blockWalk) return;
    const node = zonePath()[state.pathI];
    const beat = node && node.beat;
    if (!beat) return;
    if (beat.id === "bug" && !state.bugFightWon) beginBugFight();
    else if (beat.id === "mouse" && !state.mouseFightWon) beginMouseFlow();
    else if (beat.id === "oldGrey" && !state.job) openJobPick();
    else if (beat.id === "pebble" && state.talked.pebble && !state.forestBugWon) beginForestBugFight();
  }


  function saveGame() {
    const key = CFG.LOCALSTORAGE_KEY || "mao_zu_v090";
    const data = {
      version: CFG.version,
      zone: state.zone,
      pathI: state.pathI,
      player: { x: state.player.x, y: state.player.y },
      talked: { ...state.talked },
      muted,
      pounce: state.pounce,
      fur: state.fur,
      spark: state.spark,
      hp: state.hp,
      clan: state.clan,
      job: state.job,
      bugFightWon: state.bugFightWon,
      mouseFightWon: state.mouseFightWon,
      forestBugWon: state.forestBugWon,
      forestMouseWon: state.forestMouseWon,
      l1PounceAwarded: state.l1PounceAwarded,
      l2FurAwarded: state.l2FurAwarded,
      pounceCharge: clamp(state.pounceCharge || 0, 0, (CFG && CFG.POUNCE_CHARGE_MAX) || 3),
    };
    try { localStorage.setItem(key, JSON.stringify(data)); } catch (_) {}
  }

  function loadGame() {
    const key = CFG.LOCALSTORAGE_KEY || "mao_zu_v090";
    let raw;
    try { raw = localStorage.getItem(key); } catch (_) { raw = null; }
    if (!raw) {
      try { raw = localStorage.getItem(CFG.LOCALSTORAGE_LEGACY_KEY || "mao_zu_v085"); } catch (_) { raw = null; }
    }
    if (!raw) {
      try { raw = localStorage.getItem("mao_zu_v084"); } catch (_) { raw = null; }
    }
    if (!raw) {
      try { raw = localStorage.getItem("mao_zu_v083"); } catch (_) { raw = null; }
    }
    if (!raw) return false;
    let data;
    try { data = JSON.parse(raw); } catch (_) { return false; }
    try {
      muted = !!data.muted;
      state.talked = data.talked || {};
      state.pounce = Number.isFinite(data.pounce) ? data.pounce : ((CFG && CFG.START_POUNCE) || 3);
      state.fur = Number.isFinite(data.fur) ? data.fur : ((CFG && CFG.START_FUR) || 2);
      state.spark = Number.isFinite(data.spark) ? data.spark : ((CFG && CFG.START_SPARK) || 2);
      state.clan = data.clan || null;
      state.job = data.job || null;
      state.bugFightWon = !!data.bugFightWon;
      state.mouseFightWon = !!data.mouseFightWon;
      state.forestBugWon = !!data.forestBugWon;
      state.forestMouseWon = !!data.forestMouseWon;
      state.l1PounceAwarded = !!data.l1PounceAwarded;
      state.l2FurAwarded = !!data.l2FurAwarded;
      state.pounceCharge = Number.isFinite(data.pounceCharge) ? clamp(data.pounceCharge, 0, (CFG && CFG.POUNCE_CHARGE_MAX) || 3) : 0;
      state.hp = Number.isFinite(data.hp) ? clamp(data.hp, 0, hpMax()) : hpMax();
      const zone = ZONES.includes(data.zone) ? data.zone : "Camp";
      updateMuteBtn();
      spawnZone(zone, "start");
      const path = zonePath(zone);
      if (Number.isFinite(data.pathI)) {
        state.pathI = clamp(data.pathI, 0, path.length - 1);
        const node = path[state.pathI];
        state.player.x = node.x;
        state.player.y = node.y;
        // keep facing from explore; default right if missing
        if (state.player.facing !== -1) state.player.facing = 1;
        syncCompanionBehind();
        state.camX = targetCameraX();
      }
      updateQuestHud();
      return true;
    } catch (_) { return false; }
  }

  function newGame() {
    state.talked = {};
    state.holding = false;
    resetProgress();
    spawnZone("Camp", "start");
    setMode("explore");
    showToast(STR.ui.hint_walk);
    speak(STR.ui.hint_walk);
  }

  function finishForest() {
    state.holding = false;
    setMode("ending");
    speak(STR.ui.ending_1);
    saveGame();
  }

  function maybeArriveEnd() {
    const path = zonePath();
    if (state.pathI < path.length - 1) return;
    if (performance.now() < state.zoneCoolUntil) return;
    if (state.zone === "Camp") {
      if (!state.mouseFightWon) return;
      spawnZone("Forest", "left");
      showToast(STR.ui.go_forest);
      speak(STR.ui.go_forest);
    } else {
      // BUG-006: do not enter Forest ending while captions/dialogue still play
      if (captionsBusy()) return;
      finishForest();
    }
  }

  function pointerCanvasX(evt) {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || canvas.width;
    return ((evt.clientX - rect.left) / w) * canvas.width;
  }

  function onHoldStart(evt) {
    if (state.mode === "battle") {
      if (evt.button != null && evt.button !== 0) return;
      evt.preventDefault();
      onPounce();
      return;
    }
    if (state.mode !== "explore") return;
    evt.preventDefault();
    try { canvas.setPointerCapture(evt.pointerId); } catch (_) {}
    state.holding = true;
    state.holdX = pointerCanvasX(evt);
  }

  function onHoldMove(evt) {
    if (!state.holding) return;
    state.holdX = pointerCanvasX(evt);
  }

  function onHoldEnd() {
    state.holding = false;
    state.holdX = null;
  }

  function walkDir() {
    if (!state.holding) return 0;
    if (state.holdX == null) return 1;
    const mid = canvas.width / 2;
    const dead = 40;
    if (state.holdX < mid - dead) return -1;
    if (state.holdX > mid + dead) return 1;
    return 0;
  }

  canvas.addEventListener("pointerdown", onHoldStart);
  canvas.addEventListener("pointermove", onHoldMove);
  canvas.addEventListener("pointerup", onHoldEnd);
  canvas.addEventListener("pointercancel", onHoldEnd);

  function artLoaded(key) {
    const img = artImages[key];
    return !!(img && img.complete && img.naturalWidth);
  }

  function cyclePrefix(action) {
    return ({
      walk: "Walk",
      rise: "Rise",
      pounce: "Pounce",
      hit: "Hit",
      battleIdle: "BattleIdle",
      atk: "Atk",
    })[action] || "Idle";
  }

  function cycleKeys(kind, action, max) {
    const prefix = kind + cyclePrefix(action);
    const keys = [];
    for (let i = 1; i <= max; i++) {
      const k = prefix + i;
      if (artLoaded(k)) keys.push(k);
    }
    return keys;
  }

  function resolveArtKey(kind, pose) {
    if (pose === "rise") {
      const frames = cycleKeys(kind, "rise", 4);
      if (frames.length) {
        const i = Math.max(0, Math.min(state.anim.riseI, frames.length - 1));
        return frames[i];
      }
    }
    if (pose === "pounce" || pose === "foeAtk") {
      const action = pose === "foeAtk" ? "atk" : "pounce";
      const frames = cycleKeys(kind, action, 4);
      if (frames.length) {
        const i = state.battle ? Math.max(0, Math.min(state.battle.frameI, frames.length - 1)) : 0;
        return frames[i];
      }
    }
    if (pose === "foeStand") {
      // Prefer qualified battle idle 4 (v095). Fallback atk_1 (foot_y 117). Do not use field idle.
      const idle = cycleKeys(kind, "battleIdle", 4);
      if (idle.length >= 2) return idle[state.anim.idleI % idle.length];
      const frames = cycleKeys(kind, "atk", 4);
      if (frames.length) return frames[0];
    }
    if (pose === "hit") {
      const frames = cycleKeys(kind, "hit", 2);
      if (frames.length) {
        const raw = state.battle ? state.battle.frameI - BATTLE_CONTACT_I : 0;
        const i = Math.max(0, Math.min(raw, frames.length - 1));
        return frames[i];
      }
    }
    if (pose === "battleIdle") {
      const frames = cycleKeys(kind, "battleIdle", 4);
      if (frames.length >= 2) return frames[state.anim.idleI % frames.length];
    }
    if (pose === "idle" || pose === "walk") {
      const frames = cycleKeys(kind, pose, pose === "walk" ? 8 : 4);
      if (frames.length >= 2) {
        const i = pose === "walk"
          ? (kind === "companion" ? state.anim.compWalkI : state.anim.walkI)
          : state.anim.idleI;
        return frames[i % frames.length];
      }
    }
    const suffix = { idle: "Idle", walk: "WalkA", walkA: "WalkA", walkB: "WalkB", atk: "Atk" }[pose] || "Idle";
    const keyed = kind + suffix;
    if (CFG.art[keyed] && artLoaded(keyed)) return keyed;
    if (CFG.art[kind] && artLoaded(kind)) return kind;
    return null;
  }

  function foeKind() {
    const t = state.battle && state.battle.type;
    return t ? String(t).toLowerCase() : "";
  }

  function pickPose(kind, moving, attacking) {
    if (kind === "player" && state.mode === "battle") {
      const b = state.battle;
      if (b && b.busy && b.phase === "pounce" && cycleKeys("player", "pounce", 4).length >= 4) return "pounce";
      if (b && b.busy && b.phase === "foeAtk" && b.frameI >= BATTLE_CONTACT_I && cycleKeys("player", "hit", 2).length >= 2) return "hit";
      if (cycleKeys("player", "battleIdle", 4).length >= 2) return "battleIdle";
    }
    if (state.mode === "battle" && kind === foeKind()) {
      const b = state.battle;
      if (b && b.busy && b.phase === "foeAtk" && cycleKeys(kind, "atk", 4).length >= 4) return "foeAtk";
      if (b && b.busy && b.phase === "pounce" && b.frameI >= BATTLE_CONTACT_I && cycleKeys(kind, "hit", 2).length >= 2) return "hit";
      if (cycleKeys(kind, "battleIdle", 4).length >= 2) return "battleIdle";
      if (cycleKeys(kind, "atk", 4).length >= 4) return "foeStand";
    }
    if (attacking) return "atk";
    if (kind === "companion" && state.anim.compRise && cycleKeys("companion", "rise", 4).length >= 4) {
      return "rise";
    }
    if (moving) {
      if (cycleKeys(kind, "walk", 8).length >= 2) return "walk";
      return state.anim.walkFlip ? "walkB" : "walkA";
    }
    if (cycleKeys(kind, "idle", 4).length >= 2) return "idle";
    return "idle";
  }

  function drawGroundShadow(x, y, r) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.72, r * 0.85, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlaceholder(kind, x, y, r, pose, facing) {
    const usePose = pose || "idle";
    const flip = facing === -1; // BUG-003: horizontal flip when facing left; foot point stays at x
    const key = resolveArtKey(kind, usePose);
    if (key) {
      const img = artImages[key];
      if (flip) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, -r, -r, r * 2, r * 2);
        ctx.restore();
      } else {
        ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
      }
      return;
    }
    const color = CFG.placeholderColors[kind] || "#888";
    ctx.save();
    if (flip) {
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.translate(-x, -y);
    }
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (["player", "companion", "oldGrey", "pebble", "mamaCat", "littleMoss", "foxCub"].includes(kind)) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y - r * 0.5);
      ctx.lineTo(x - r * 0.3, y - r * 1.2);
      ctx.lineTo(x - r * 0.1, y - r * 0.4);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + r * 0.7, y - r * 0.5);
      ctx.lineTo(x + r * 0.3, y - r * 1.2);
      ctx.lineTo(x + r * 0.1, y - r * 0.4);
      ctx.fill();
    }
    ctx.fillStyle = "#222";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    const label = kind === "foxCub" ? "Fox" : kind === "oldGrey" ? "Grey" : kind === "littleMoss" ? "Moss" : kind === "mamaCat" ? "Mama" : "";
    if (label) ctx.fillText(label, x, y + 4);
    ctx.restore();
  }

  function draw() {
    const cam = cameraX();
    drawWorldBg(cam);

    const inBattle = state.mode === "battle";
    const fk = inBattle ? foeKind() : "";
    const stands = inBattle ? battleStandScreen() : null;

    // Field NPCs: skip drawing the current battle foe at field x (drawn at stand below)
    for (const n of state.npcs) {
      if (inBattle && fk && n.kind === fk) continue;
      drawGroundShadow(n.x - cam, n.y, n.r);
    }
    if (inBattle) {
      // BUG-008: always draw current foe at battle stand, even when Forest has no field Bug/Mouse NPC
      drawGroundShadow(stands.foeX + battleLunge("foe"), stands.foeY, stands.foeR);
      drawGroundShadow(stands.compX, stands.compY, state.companion.r);
      drawGroundShadow(stands.playerX + battleLunge("player"), stands.playerY, state.player.r);
    } else {
      drawGroundShadow(state.companion.x - cam, state.companion.y, state.companion.r);
      drawGroundShadow(state.player.x - cam, state.player.y, state.player.r);
    }

    for (const n of state.npcs) {
      if (inBattle && fk && n.kind === fk) continue;
      drawPlaceholder(n.kind, n.x - cam, n.y, n.r, "idle");
    }

    if (inBattle) {
      // Combat pack only (battleIdle / atk / hit). Never mix field idle.
      const pose = pickPose(fk, false, false);
      drawPlaceholder(fk, stands.foeX + battleLunge("foe"), stands.foeY, stands.foeR, pose, 1);
      // Battle staging: Kit left facing foe right — facing 1, do not flip left on stand
      drawPlaceholder("companion", stands.compX, stands.compY, state.companion.r, pickPose("companion", false, false), 1);
      drawPlaceholder("player", stands.playerX + battleLunge("player"), stands.playerY, state.player.r, pickPose("player", false, false), 1);
    } else {
      const c = state.companion;
      const face = state.player.facing === -1 ? -1 : 1;
      const followX = companionFollowX(state.player);
      const cMoving = Math.hypot(c.x - followX, c.y - (state.player.y + 20)) > 4;
      drawPlaceholder("companion", c.x - cam, c.y, c.r, pickPose("companion", cMoving, false), face);

      const pMoving = !!state.holding && state.mode === "explore";
      drawPlaceholder("player", state.player.x - cam, state.player.y, state.player.r, pickPose("player", pMoving, false), face);
    }

    const arrow = $("arrow");
    if (arrow) arrow.style.display = "none";
  }

  function applyTalkStandStep(p, b, remain) {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy);
    const destX = d < 2 || d <= remain ? b.x : p.x + (dx / d) * remain;
    const cx = clampTalkStandX(destX);
    if (cx === destX) return remain;
    const span = b.x - p.x;
    const frac = span !== 0 ? (cx - p.x) / span : 0;
    p.x = cx;
    p.y = p.y + (b.y - p.y) * frac;
    if (dx !== 0) p.facing = dx >= 0 ? 1 : -1;
    return 0;
  }

  function moveAlongPath(dt) {
    if (state.blockWalk || state.mode === "battle" || state.mode === "clan") return;
    const dir = walkDir();
    if (!dir) return;
    const path = zonePath();
    const p = state.player;
    let remain = 200 * dt;
    if (dir > 0) {
      while (remain > 0 && state.pathI < path.length - 1) {
        const b = path[state.pathI + 1];
        const prevX = p.x;
        remain = applyTalkStandStep(p, b, remain);
        if (maybeForestMouseEncounter(prevX, p.x)) return;
        if (remain <= 0) break;
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 2) {
          p.x = b.x;
          p.y = b.y;
          state.pathI += 1;
          if (maybeForestMouseEncounter(prevX, p.x)) return;
          if (b.beat) {
            // Keep approach facing (walking right / last facing); stand beside NPC ~80px
            applyBeatStandoff(b, p.facing === -1 ? -1 : 1);
            if (playBeat(b.beat)) return;
          }
          continue;
        }
        if (d <= remain) {
          p.x = b.x;
          p.y = b.y;
          p.facing = dx >= 0 ? 1 : -1;
          remain -= d;
          state.pathI += 1;
          if (maybeForestMouseEncounter(prevX, p.x)) return;
          if (b.beat) {
            applyBeatStandoff(b, p.facing);
            if (playBeat(b.beat)) return;
          }
        } else {
          p.x += (dx / d) * remain;
          p.y += (dy / d) * remain;
          p.facing = dx >= 0 ? 1 : -1;
          remain = 0;
          if (maybeForestMouseEncounter(prevX, p.x)) return;
        }
      }
      maybeArriveEnd();
      return;
    }
    while (remain > 0 && state.pathI > 0) {
      const b = path[state.pathI - 1];
      const prevX = p.x;
      remain = applyTalkStandStep(p, b, remain);
      if (maybeForestMouseEncounter(prevX, p.x)) return;
      if (remain <= 0) break;
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 2) {
        p.x = b.x;
        p.y = b.y;
        state.pathI -= 1;
        if (maybeForestMouseEncounter(prevX, p.x)) return;
        if (b.beat) {
          applyBeatStandoff(b, p.facing === -1 ? -1 : 1);
          if (playBeat(b.beat)) return;
        }
        continue;
      }
      if (d <= remain) {
        p.x = b.x;
        p.y = b.y;
        p.facing = dx >= 0 ? 1 : -1;
        remain -= d;
        state.pathI -= 1;
        if (maybeForestMouseEncounter(prevX, p.x)) return;
        if (b.beat) {
          applyBeatStandoff(b, p.facing);
          if (playBeat(b.beat)) return;
        }
      } else {
        p.x += (dx / d) * remain;
        p.y += (dy / d) * remain;
        p.facing = dx >= 0 ? 1 : -1;
        remain = 0;
        if (maybeForestMouseEncounter(prevX, p.x)) return;
      }
    }
  }

  function tickCaptionAuto(dt) {
    // BUG-009: 2s auto remains backup; OK/Next is primary
    if (!state.captionOpen) return;
    state.captionT += dt;
    if (state.captionT >= 2) {
      state.captionT = 0;
      nextCaptionLine();
    }
  }

  function update(dt) {
    state.anim.idleT += dt;
    if (state.anim.idleT >= 0.22) {
      state.anim.idleT = 0;
      state.anim.idleI += 1;
    }
    state.anim.walkT += dt;
    if (state.anim.walkT >= 0.11) {
      state.anim.walkT = 0;
      state.anim.walkI += 1;
      state.anim.walkFlip = state.anim.walkFlip ? 0 : 1;
    }
    if (state.mode !== "explore") {
      state.anim.compRise = false;
      state.anim.riseI = 0;
      state.anim.riseT = 0;
      tickCaptionAuto(dt);
      if (state.mode === "battle") tickBattle(dt);
      updateCamera();
      return;
    }
    tickCaptionAuto(dt);
    if (state.holding && performance.now() >= state.zoneCoolUntil) {
      moveAlongPath(dt);
    }
    updateCamera();
    const p = state.player;
    const c = state.companion;
    // BUG-004: companion follows behind move/facing direction (right: x-40, left: x+40)
    const face = p.facing === -1 ? -1 : 1;
    c.facing = face;
    const tx = companionFollowX(p), ty = p.y + 20;
    c.x += (tx - c.x) * 0.12;
    c.y += (ty - c.y) * 0.12;
    const wantCompWalk = (state.holding && performance.now() >= state.zoneCoolUntil)
      || Math.hypot(c.x - tx, c.y - ty) > 4;
    const riseReady = cycleKeys("companion", "rise", 4).length >= 4;
    if (wantCompWalk) {
      if (riseReady && !state.anim.compRise && state.anim.compWalkI === 0 && !state.anim.compWasWalk) {
        state.anim.compRise = true;
        state.anim.riseI = 0;
        state.anim.riseT = 0;
      }
      if (state.anim.compRise) {
        state.anim.riseT += dt;
        if (state.anim.riseT >= 0.11) {
          state.anim.riseT = 0;
          if (state.anim.riseI < 3) {
            state.anim.riseI += 1;
          } else {
            state.anim.compRise = false;
            state.anim.compWalkI = 1;
            state.anim.compWasWalk = true;
          }
        }
      } else {
        state.anim.compWalkT = (state.anim.compWalkT || 0) + dt;
        if (state.anim.compWalkT >= 0.11) {
          state.anim.compWalkT = 0;
          state.anim.compWalkI += 1;
        }
        state.anim.compWasWalk = true;
      }
    } else {
      state.anim.compRise = false;
      state.anim.riseI = 0;
      state.anim.riseT = 0;
      state.anim.compWalkI = 0;
      state.anim.compWalkT = 0;
      state.anim.compWasWalk = false;
    }
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function wire() {
    $("btn-start").onclick = () => { newGame(); };
    $("btn-next").onclick = () => { state.captionT = 0; nextCaptionLine(); };
    $("btn-replay").onclick = () => replay();
    $("btn-mute").onclick = () => {
      muted = !muted;
      updateMuteBtn();
      saveGame();
    };
    $("btn-pause").onclick = () => {
      if (state.mode === "explore" || state.mode === "battle" || state.mode === "clan") {
        state.holding = false;
        state.prevMode = state.mode;
        setMode("pause");
      }
    };
    $("btn-resume").onclick = () => { setMode(state.prevMode || "explore"); };
    $("btn-restart").onclick = () => { newGame(); };
    $("btn-end-restart").onclick = () => { newGame(); };
    $("btn-continue").onclick = () => {
      if (loadGame()) {
        setMode("explore");
        resumePendingBeat();
      }
    };
    const pounceBtn = $("btn-pounce");
    if (pounceBtn) pounceBtn.onclick = () => onPounce();
    const bigPounceBtn = $("btn-big-pounce");
    if (bigPounceBtn) bigPounceBtn.onclick = () => onBigPounce();
    const battleUi = $("battle-ui");
    if (battleUi) {
      battleUi.addEventListener("pointerdown", onBattleUiPointer);
    }
    document.querySelectorAll(".clan-card").forEach((btn) => {
      fillClanCardsFromConfig();
      btn.onclick = () => onPickCard(btn);
    });
    fillClanCardsFromConfig();

    $("end1").textContent = STR.ui.ending_1;
    $("end2").textContent = STR.ui.ending_2;
  }

  function preloadArt() {
    const keys = Object.keys(CFG.art);
    keys.forEach((k) => {
      const img = new Image();
      img.src = CFG.art[k] + (String(CFG.art[k]).includes("?") ? "&" : "?") + "v=" + ASSET_VER;
      artImages[k] = img;
    });
    // Optional Kit / Companion cycles: art/player_idle_1.png … player_walk_8.png (and companion_*)
    [["player", "player"], ["companion", "companion"]].forEach(([kind, file]) => {
      [["Idle", "idle", 4], ["Walk", "walk", 8]].forEach(([suf, action, max]) => {
        for (let i = 1; i <= max; i++) {
          const key = kind + suf + i;
          const img = new Image();
          img.onload = () => { if (img.naturalWidth) artImages[key] = img; };
          img.src = "art/" + file + "_" + action + "_" + i + ".png?v=" + ASSET_VER;
        }
      });
    });
    // Qualified Companion sit-to-walk rise only (v088b). Do not load player rise or the rejected v088 rise.
    for (let i = 1; i <= 4; i++) {
      const key = "companionRise" + i;
      const img = new Image();
      img.onload = () => { if (img.naturalWidth) artImages[key] = img; };
      img.src = "art/companion_rise_" + i + ".png?v=" + ASSET_VER;
    }
    // Qualified Kit combat frames (貓族 2026-12-01).
    [["BattleIdle", "battle_idle", 4], ["Pounce", "pounce", 4], ["Hit", "hit", 2]].forEach(([suf, action, max]) => {
      for (let i = 1; i <= max; i++) {
        const key = "player" + suf + i;
        const img = new Image();
        img.onload = () => { if (img.naturalWidth) artImages[key] = img; };
        img.src = "art/player_" + action + "_" + i + ".png?v=" + ASSET_VER;
      }
    });
    // Qualified Bug/Mouse combat pack v091 atk/hit + v095 battle idle 4. Do not preload field idle as battle stand.
    [["bug", "bug"], ["mouse", "mouse"]].forEach(([kind, file]) => {
      [["BattleIdle", "battle_idle", 4], ["Atk", "atk", 4], ["Hit", "hit", 2]].forEach(([suf, action, max]) => {
        for (let i = 1; i <= max; i++) {
          const key = kind + suf + i;
          const img = new Image();
          img.onload = () => { if (img.naturalWidth) artImages[key] = img; };
          img.src = "art/" + file + "_" + action + "_" + i + ".png?v=" + ASSET_VER;
        }
      });
    });
    // Qualified Camp field idle 4 (v093) and Forest field idle 4 (v094). Field only; battle foe still uses atk/hit/stand, not these frames.
    [["mamaCat", "mama_cat"], ["littleMoss", "little_moss"], ["bug", "bug"], ["mouse", "mouse"], ["oldGrey", "old_grey"], ["pebble", "pebble"], ["foxCub", "fox_cub"]].forEach(([kind, file]) => {
      for (let i = 1; i <= 4; i++) {
        const key = kind + "Idle" + i;
        const img = new Image();
        img.onload = () => { if (img.naturalWidth) artImages[key] = img; };
        img.src = "art/" + file + "_idle_" + i + ".png?v=" + ASSET_VER;
      }
    });
  }

  async function boot() {
    const [cRes, sRes] = await Promise.all([
      fetch("config.json?v=" + ASSET_VER),
      fetch("strings.en.json?v=" + ASSET_VER),
    ]);
    CFG = await cRes.json();
    STR = await sRes.json();
    preloadArt();
    wire();
    updateMuteBtn();
    updateHud();

    try {
      if (localStorage.getItem(CFG.LOCALSTORAGE_KEY) || localStorage.getItem(CFG.LOCALSTORAGE_LEGACY_KEY)) {
        $("btn-continue").classList.remove("hidden");
      }
    } catch (_) {}

    setMode("title");
    requestAnimationFrame(loop);
  }

  boot();
})();
