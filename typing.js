/* Cat Clan v0.9.28 — 100 levels x 5 unique prompts, mixed English/maths from level 5, 8 enemies from prompts_500.tsv. Show prompt, type answer. */
(function () {
  const ASSET_VER = "0.9.28";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const title = document.getElementById("title-screen");
  const startBtn = document.getElementById("btn-start");
  const input = document.getElementById("type-input");

  // Existing frame sets only. Fox Cub has no battle_idle/atk/hit set and
  // its walk frames pop against idle, so fox uses idle frames only
  // (reactions are lunge/shake movement), per cat/Game Art decision.
  const ANIMS = {
    player: {
      idle: [1, 2, 3, 4].map((i) => `art/player_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/player_pounce_${i}.png`),
      hit: [1, 2].map((i) => `art/player_hit_${i}.png`),
      footY: 118,
    },
    Bug: {
      idle: [1, 2, 3, 4].map((i) => `art/bug_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/bug_atk_${i}.png`),
      hit: [1, 2].map((i) => `art/bug_hit_${i}.png`),
      footY: 118,
    },
    Mouse: {
      idle: [1, 2, 3, 4].map((i) => `art/mouse_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/mouse_atk_${i}.png`),
      hit: [1, 2].map((i) => `art/mouse_hit_${i}.png`),
      footY: 118,
    },
    "Fox Cub": {
      idle: [1, 2, 3, 4].map((i) => `art/fox_cub_idle_${i}.png`),
      atk: ["art/fox_cub_atk.png"], // single-frame one-shot, cat decision
      hit: null, // idle + knockback/shake instead
      footY: 121,
    },
    Thorn: {
      idle: [1, 2, 3, 4].map((i) => `art/thorn_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/thorn_atk_${i}.png`),
      hit: [1, 2].map((i) => `art/thorn_hit_${i}.png`),
      footY: 118,
    },
    Midnight: {
      idle: [1, 2, 3, 4].map((i) => `art/midnight_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/midnight_atk_${i}.png`),
      hit: [1, 2].map((i) => `art/midnight_hit_${i}.png`),
      footY: 118,
    },
    Frost: {
      idle: [1, 2, 3, 4].map((i) => `art/frost_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/frost_atk_${i}.png`),
      hit: [1, 2].map((i) => `art/frost_hit_${i}.png`),
      footY: 118,
    },
    Ember: {
      idle: [1, 2, 3, 4].map((i) => `art/ember_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/ember_atk_${i}.png`),
      hit: [1, 2].map((i) => `art/ember_hit_${i}.png`),
      footY: 118,
    },
    Hazel: {
      idle: [1, 2, 3, 4].map((i) => `art/hazel_battle_idle_${i}.png`),
      atk: [1, 2, 3, 4].map((i) => `art/hazel_atk_${i}.png`),
      hit: [1, 2].map((i) => `art/hazel_hit_${i}.png`),
      footY: 118,
    },
  };
  const IDLE_FRAME_MS = 220; // old game.js idle timing
  const ACTION_FRAME_MS = 110; // old game.js battle/walk timing

  const images = {};
  function loadImage(src) {
    if (images[src]) return images[src];
    const img = new Image();
    img.onload = draw;
    img.src = src + (src.indexOf("?") >= 0 ? "&" : "?") + "v=" + ASSET_VER;
    images[src] = img;
    return img;
  }
  // Preload every animation frame so cycling never flickers.
  for (const set of Object.values(ANIMS)) {
    for (const pose of ["idle", "atk", "hit"]) {
      if (set[pose]) set[pose].forEach(loadImage);
    }
  }

  let levels = [];
  let ready = false;
  let playing = false;
  let index = 0;
  let slot = 0;
  let typed = 0;
  let advancing = false;
  let finished = false;
  let advanceTimer = 0;
  let pending = [];
  let stamina = 5;
  let limitMs = 0;
  let remainMs = 0;
  let clockOn = false;
  let lastTs = 0;
  let tryAgain = false;
  let clockRaf = 0;
  let storyOpen = false;
  let storyText = "";
  // One-shot action animation: {kind: "correct"|"timeout", startedAt, enemy}
  let actionAnim = null;
  let hitUntil = 0;
  const storyLines = Array.isArray(window.STORY_LINES) ? window.STORY_LINES : [];
  const storyEnding = typeof window.STORY_ENDING === "string" ? window.STORY_ENDING : "";

  // Equipment rewards: one item every 5 levels, 4 sets of 5. Items in
  // the current set accumulate on the player; a new set replaces the old.
  const EQUIPMENT = [
    ["Red Scarf", "equip_01_red_scarf"], ["Leaf Cap", "equip_02_leaf_cap"],
    ["Wooden Shield", "equip_03_wooden_shield"], ["Explorer Satchel", "equip_04_explorer_satchel"],
    ["Star Badge", "equip_05_star_badge"],
    ["Green Hood", "equip_06_green_hood"], ["Vine Cape", "equip_07_vine_cape"],
    ["Acorn Boots", "equip_08_acorn_boots"], ["Twig Wand", "equip_09_twig_wand"],
    ["Moon Pendant", "equip_10_moon_pendant"],
    ["Blue Rain Hat", "equip_11_blue_rain_hat"], ["Shell Armour", "equip_12_shell_armour"],
    ["Wave Boots", "equip_13_wave_boots"], ["Pearl Collar", "equip_14_pearl_collar"],
    ["Bubble Shield", "equip_15_bubble_shield"],
    ["Golden Crown", "equip_16_golden_crown"], ["Royal Cape", "equip_17_royal_cape"],
    ["Crystal Shield", "equip_18_crystal_shield"], ["Lightning Boots", "equip_19_lightning_boots"],
    ["Hero Medal", "equip_20_hero_medal"],
  ].map(([name, file], i) => ({ name, src: `art/${file}.png`, level: (i + 1) * 5 }));
  let gearCount = 0;
  try { gearCount = Math.max(0, Math.min(20, Number(localStorage.getItem("catClanGear")) || 0)); } catch (e) { gearCount = 0; }
  let rewardOpen = false;
  let rewardItem = null;
  let rewardNextIndex = null;
  let endingRewardPending = false;

  function wornGear() {
    if (!gearCount) return [];
    const setStart = Math.floor((gearCount - 1) / 5) * 5;
    return EQUIPMENT.slice(setStart, gearCount);
  }
  function unlockGear(n) {
    if (n > gearCount) {
      gearCount = n;
      try { localStorage.setItem("catClanGear", String(gearCount)); } catch (e) { /* private mode */ }
    }
    updateTitleGear();
  }
  function updateTitleGear() {
    const label = document.getElementById("gear-progress");
    if (label) label.textContent = `Gear ${gearCount}/20`;
    const stack = document.getElementById("title-gear");
    if (stack && document.createElement && stack.appendChild) {
      stack.innerHTML = "";
      const base = document.createElement("img");
      base.src = ANIMS.player.idle[0] + "?v=" + ASSET_VER;
      base.alt = "";
      stack.appendChild(base);
      for (const item of wornGear()) {
        const img = document.createElement("img");
        img.src = item.src + "?v=" + ASSET_VER;
        img.alt = item.name;
        stack.appendChild(img);
      }
    }
  }
  function drawGear(centerX, groundY, size) {
    for (const item of wornGear()) {
      drawCharacter(item.src, centerX, groundY, size, ANIMS.player.footY);
    }
  }

  function hideRpgUi() {
    ["hud", "dialogue", "battle-ui", "clan-screen", "ending-screen", "pause-screen", "arrow", "toast"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
    const cont = document.getElementById("btn-continue");
    if (cont) cont.classList.add("hidden");
  }

  function parseTsv(text) {
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
    const header = lines[0].split("\t").map((h) => h.trim());
    const col = (name) => header.indexOf(name);
    const rows = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split("\t");
      rows.push({
        level: Number(cols[col("level")]),
        slot: col("slot") >= 0 ? Number(cols[col("slot")]) : 1,
        prompt: cols[col("prompt")],
        answer: cols[col("answer")],
        kind: cols[col("kind")],
        timerSec: col("timer_sec") >= 0 ? Number(cols[col("timer_sec")]) : 0,
        rapid: col("rapid") >= 0 && cols[col("rapid")] === "1",
        enemy: cols[col("enemy")],
        bgSrc: cols[col("bg_src")],
        cropX: Number(cols[col("crop_x")]),
        flip: cols[col("flip")] === "1",
        tint: cols[col("tint")],
      });
    }
    rows.sort((a, b) => a.level - b.level || a.slot - b.slot);
    return rows;
  }

  function stageCount() {
    return Math.floor(levels.length / 5);
  }

  function current() {
    if (!levels.length) return null;
    return levels[index * 5 + slot] || null;
  }

  function stageLevel() {
    return levels[index * 5] || null;
  }

  function atLastTarget() {
    return slot >= 4;
  }

  // Multi-enemy groups (v0.9.28): 2-3 enemies on screen, each with its
  // own prompt, typed left to right. Rapid levels are exempt.
  function groupSlots(levelNum, slotNum) {
    const lv = levelNum === undefined ? index + 1 : levelNum;
    const sl = slotNum === undefined ? slot : slotNum;
    if (lv % 5 === 3) return [sl]; // rapid level: Quick x3 singles
    let groups;
    if (lv <= 20) groups = [[0], [1], [2], [3], [4]];
    else if (lv <= 30) groups = [[0], [1, 2], [3], [4]];
    else if (lv <= 50) groups = [[0, 1], [2], [3, 4]];
    else if (lv <= 70) groups = [[0], [1, 2, 3], [4]];
    else groups = [[0, 1, 2], [3, 4]];
    return groups.find((g) => g.includes(sl)) || [sl];
  }
  function groupMembers() {
    return groupSlots().map((sl) => levels[index * 5 + sl]).filter(Boolean);
  }
  function groupLimitMs(fromSlot) {
    const members = groupSlots().filter((sl) => sl >= (fromSlot === undefined ? slot : fromSlot));
    const sumSec = members.reduce((a, sl) => {
      const row = levels[index * 5 + sl];
      return a + (row && row.timerSec > 0 ? row.timerSec : limitFor(row) / 1000);
    }, 0);
    const mult = members.length >= 3 ? 1.3 : members.length === 2 ? 1.2 : 1;
    return Math.ceil(sumSec * mult) * 1000;
  }
  function isGroupStart() {
    return groupSlots()[0] === slot;
  }

  function isMath(level) {
    return level && level.kind !== "word";
  }

  function setKeyboard(level) {
    if (!input) return;
    input.setAttribute("inputmode", isMath(level) ? "numeric" : "text");
  }

  function drawGlyphs(text, cx, cy, markTyped) {
    let size = 64;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let widths = [];
    let total = 0;
    function measure() {
      ctx.font = "700 " + size + "px system-ui, sans-serif";
      widths = [];
      total = 0;
      for (let i = 0; i < text.length; i++) {
        let w = ctx.measureText(text[i]).width;
        if (text[i] === " ") w = Math.max(w, size * 0.45);
        widths.push(w);
        total += w;
      }
    }
    measure();
    while (total > 460 && size > 28) {
      size -= 2;
      measure();
    }
    let x = cx - total / 2;
    const doneAll = markTyped && typed >= text.length;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const done = markTyped && i < typed;
      if (ch === " ") {
        ctx.strokeStyle = done ? "#2e7d32" : "#5d4037";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x + 4, cy + size * 0.28);
        ctx.lineTo(x + widths[i] - 4, cy + size * 0.28);
        ctx.stroke();
      } else {
        ctx.lineWidth = 8;
        ctx.strokeStyle = "rgba(255,255,255,0.95)";
        ctx.strokeText(ch, x, cy);
        ctx.fillStyle = done ? "#2e7d32" : "#1a1a1a";
        ctx.fillText(ch, x, cy);
      }
      if (markTyped && !doneAll && !advancing && i === typed) {
        ctx.strokeStyle = "#f9a825";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, cy + size * 0.48);
        ctx.lineTo(x + widths[i], cy + size * 0.48);
        ctx.stroke();
      }
      x += widths[i];
    }
    return size;
  }

  function drawBackground(level) {
    const src = level ? level.bgSrc : "art/bg_camp_wide_vol.png";
    const bg = loadImage(src);
    if (!(bg.complete && bg.naturalWidth)) {
      ctx.fillStyle = "#c8e6c0";
      ctx.fillRect(0, 0, 960, 540);
      return;
    }
    const cropX = level ? level.cropX : 0;
    const sw = Math.min(960, bg.naturalWidth - cropX);
    ctx.save();
    if (level && level.flip) {
      ctx.translate(960, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(bg, cropX, 0, sw, Math.min(540, bg.naturalHeight), 0, 0, 960, 540);
    ctx.restore();
    if (level && level.tint === "warm") {
      ctx.fillStyle = "rgba(255, 132, 36, 0.28)";
      ctx.fillRect(0, 0, 960, 540);
    }
  }


  function promptWidth(text, size) {
    ctx.font = "700 " + size + "px system-ui, sans-serif";
    let total = 0;
    for (let i = 0; i < text.length; i++) {
      let w = ctx.measureText(text[i]).width;
      if (text[i] === " ") w = Math.max(w, size * 0.45);
      total += w;
    }
    return total;
  }

  function promptBoxWidth(text) {
    let size = 64;
    let total = promptWidth(text, size);
    while (total > 460 && size > 28) {
      size -= 2;
      total = promptWidth(text, size);
    }
    return Math.max(120, total + 44);
  }

  function drawPromptBox(text, cx, cy, markTyped, approach) {
    let size = 64;
    let total = promptWidth(text, size);
    while (total > 460 && size > 28) {
      size -= 2;
      total = promptWidth(text, size);
    }
    const padX = 22;
    const padY = 14;
    const boxW = Math.max(120, total + padX * 2);
    const boxH = size + padY * 2;
    const x = cx - boxW / 2;
    const y = cy - boxH / 2;
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.strokeStyle = "rgba(50,40,30,0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 16);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 14, y + boxH - 1);
    ctx.lineTo(cx, y + boxH + 16);
    ctx.lineTo(cx + 14, y + boxH - 1);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawGlyphs(text, cx, cy, markTyped);
    void approach;
  }

  // Current poses/frames/positions. Idle cycles at 220ms (story and
  // player); the approaching target cycles at 110ms with bob/sway so it
  // walks in, not just scales. One-shot atk/pounce is 4x110ms, hit starts
  // at the contact frame (index 2, as in old game.js).
  function animState(now) {
    const level = current();
    const enemyName = actionAnim ? actionAnim.enemy : (level ? level.enemy : "Bug");
    const gone = storyOpen || !limitMs ? 0 : 1 - Math.max(0, Math.min(1, remainMs / limitMs));
    let playerPose = "idle";
    let enemyPose = "idle";
    let playerFrame = Math.floor(now / IDLE_FRAME_MS) % 4;
    let enemyFrame = Math.floor(now / (storyOpen ? IDLE_FRAME_MS : ACTION_FRAME_MS)) % 4;
    let playerLunge = 0;
    let enemyLunge = 0;
    let enemyShake = 0;
    let playerShake = 0;
    let enemyKnockback = 0;
    if (actionAnim) {
      const t = now - actionAnim.startedAt;
      const frame = Math.min(3, Math.floor(t / ACTION_FRAME_MS));
      const contact = t >= ACTION_FRAME_MS * 2;
      if (actionAnim.kind === "correct") {
        playerPose = "atk";
        playerFrame = frame;
        playerLunge = contact ? 48 : frame * 16;
        if (contact) {
          enemyPose = "hit";
          enemyFrame = Math.min(1, Math.floor((t - ACTION_FRAME_MS * 2) / ACTION_FRAME_MS));
          enemyShake = Math.sin(now / 28) * 8;
          if (enemyName === "Fox Cub") enemyKnockback = 36;
        }
      } else if (actionAnim.kind === "timeout") {
        enemyPose = "atk";
        enemyFrame = frame;
        enemyLunge = contact ? -48 : -frame * 16;
        if (contact) {
          playerPose = "hit";
          playerFrame = Math.min(1, Math.floor((t - ACTION_FRAME_MS * 2) / ACTION_FRAME_MS));
          playerShake = Math.sin(now / 28) * 8;
        }
      }
    }
    const enemySize = 120 + gone * 160;
    const enemyX = 680 - gone * 110 + enemyLunge + enemyShake + enemyKnockback +
      (storyOpen || actionAnim ? 0 : Math.sin(now / ACTION_FRAME_MS * Math.PI) * 4);
    const enemyGround = 430 + gone * 55 -
      (storyOpen || actionAnim ? 0 : Math.abs(Math.sin(now / ACTION_FRAME_MS * Math.PI)) * 6);
    return {
      active: !!actionAnim,
      kind: actionAnim ? actionAnim.kind : null,
      playerPose, playerFrame,
      playerSrc: ANIMS.player[playerPose][playerFrame],
      playerX: 175 + playerLunge + playerShake,
      playerSize: 185,
      playerGround: 478,
      enemyName, enemyPose, enemyFrame,
      enemySrc: (ANIMS[enemyName][enemyPose] || ANIMS[enemyName].idle)[
        enemyFrame % (ANIMS[enemyName][enemyPose] || ANIMS[enemyName].idle).length],
      enemyX, enemySize, enemyGround, gone, enemyKnockback,
      playerFootY: ANIMS.player.footY, enemyFootY: ANIMS[enemyName].footY,
    };
  }

  function drawCharacter(src, centerX, groundY, size, footY) {
    const img = loadImage(src);
    if (!(img.complete && img.naturalWidth)) return;
    // Whole 128x128 canvas anchored by foot line: no per-frame trim or
    // recentering, so airborne atk/pounce frames stay airborne.
    ctx.drawImage(img, centerX - size / 2, groundY - size * footY / 128, size, size);
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const level = current();
    drawBackground(playing ? stageLevel() : null);
    if (!playing || !level) return;

    const now = performance.now();
    const anim = animState(now);
    const shaking = now < hitUntil;
    ctx.save();
    if (shaking) {
      const wobble = Math.sin(now / 28) * 10;
      ctx.translate(wobble, -wobble * 0.4);
    }
    drawCharacter(anim.playerSrc, anim.playerX, anim.playerGround, anim.playerSize, ANIMS.player.footY);
    drawGear(anim.playerX, anim.playerGround, anim.playerSize);

    const group = groupSlots();
    const math = isMath(level);
    if (group.length === 1) {
      drawCharacter(anim.enemySrc, anim.enemyX, anim.enemyGround, anim.enemySize, ANIMS[anim.enemyName].footY);
      const promptScale = 0.75 + anim.gone * 0.35;
      const promptY = anim.enemyGround - anim.enemySize - 28;
      ctx.save();
      ctx.translate(480, Math.max(92, promptY));
      ctx.scale(promptScale, promptScale);
      drawPromptBox(level.prompt, 0, 0, !math, promptScale);
      ctx.restore();
    } else {
      // Group: remaining members side by side, smaller, each with its
      // own prompt; current one bounces highlighted with a bigger box.
      const remaining = group.filter((sl) => sl >= slot);
      const positions = group.length === 2 ? [520, 765] : [425, 620, 815];
      const size = group.length === 2 ? 165 : 140;
      remaining.forEach((sl, i) => {
        const member = levels[index * 5 + sl];
        if (!member) return;
        const isCurrent = sl === slot;
        const posIndex = group.indexOf(sl);
        const x = positions[posIndex];
        const bounce = isCurrent && !storyOpen && !actionAnim
          ? Math.abs(Math.sin(now / 180)) * 14 : 0;
        const ground = 478 - bounce;
        ctx.save();
        if (!isCurrent) ctx.globalAlpha = 0.55;
        if (isCurrent) {
          drawCharacter(anim.enemySrc, x + (anim.enemyX - 680) * 0.3, ground, size,
            ANIMS[anim.enemyName].footY);
        } else {
          const frames = ANIMS[member.enemy].idle;
          const frame = frames[Math.floor(now / IDLE_FRAME_MS + sl) % frames.length];
          drawCharacter(frame, x, ground, size, ANIMS[member.enemy].footY);
        }
        // Cap box width to enemy spacing so long prompts never overlap
        // the neighbouring box (L71-100 phrases / missing-number).
        const spacing = group.length === 2 ? 245 : 195;
        const scale = Math.min(isCurrent ? 0.72 : 0.52,
          (spacing - 12) / promptBoxWidth(member.prompt));
        ctx.translate(x, Math.max(120, ground - size - 46));
        ctx.scale(scale, scale);
        drawPromptBox(member.prompt, 0, 0, isCurrent && !isMath(member), scale);
        ctx.restore();
      });
    }
    ctx.restore();

    if (math) {
      const shown = level.answer.slice(0, typed);
      // Maths: show typed digits only, no underscore placeholders.
      const slots = level.answer.slice(0, typed).split("").join(" ");
      ctx.font = "700 48px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.fillStyle = typed >= level.answer.length ? "#2e7d32" : "#1a1a1a";
      const label = slots;
      ctx.strokeText(label, 480, 500);
      ctx.fillText(label, 480, 500);
      void shown;
    }

    if (shaking) {
      ctx.fillStyle = "rgba(198, 32, 32, 0.28)";
      ctx.fillRect(0, 0, 960, 540);
    }

    ctx.font = "700 28px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.fillStyle = "#1a1a1a";
    const label = "Level " + (index + 1);
    ctx.strokeText(label, 24, 18);
    ctx.fillText(label, 24, 18);

    drawCountdown(now);
    drawStamina();
    if (tryAgain && !finished) {
      ctx.font = "700 40px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 8;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.fillStyle = "#b71c1c";
      ctx.strokeText("Try again!", 480, 118);
      ctx.fillText("Try again!", 480, 118);
    }

    if (finished) {
      ctx.font = "700 40px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 8;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.fillStyle = "#1a1a1a";
      const done = "You finished all 100 levels!";
      ctx.strokeText(done, 480, 78);
      ctx.fillText(done, 480, 78);
    }
    drawReward();
  }

  function drawReward() {
    if (!rewardOpen || !rewardItem) return;
    ctx.save();
    ctx.fillStyle = "rgba(255,248,225,0.96)";
    ctx.strokeStyle = "#f9a825";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(230, 60, 500, 300, 24);
    ctx.fill();
    ctx.stroke();
    ctx.font = "800 40px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#4e342e";
    ctx.fillText(`You got a ${rewardItem.name}!`, 480, 110);
    ctx.font = "700 24px system-ui, sans-serif";
    ctx.fillText(`Gear ${gearCount}/20`, 480, 330);
    ctx.restore();
    // Player wearing the accumulated set, item icon beside.
    drawCharacter(ANIMS.player.idle[Math.floor(performance.now() / IDLE_FRAME_MS) % 4],
      420, 320, 190, ANIMS.player.footY);
    drawGear(420, 320, 190);
    drawCharacter(rewardItem.src, 590, 320, 150, ANIMS.player.footY);
  }

  function focusInput() {
    if (!input || !playing) return;
    try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
  }


  function limitFor(level) {
    // Per-question graded timer from the prompt table (v0.9.26);
    // fallback to the old formula only if a row lacks timer_sec.
    if (level.timerSec > 0) return level.timerSec * 1000;
    return (8 + level.answer.length * 2) * 1000;
  }

  // Visible per-question countdown: bar + seconds near the top centre,
  // clear of the prompt box, enemy and stamina. Hidden on story screens;
  // frozen during correct/timeout animation (clock already stopped);
  // reset to full by startClock() on the next/reset target.
  function countdownState(now) {
    const fraction = limitMs ? Math.max(0, Math.min(1, remainMs / limitMs)) : 1;
    return {
      visible: playing && !storyOpen && !finished,
      running: clockOn,
      fraction,
      secondsLeft: Math.ceil(remainMs / 1000),
      urgent: clockOn && remainMs <= 3000,
      rapid: !!(current() && current().rapid),
      flashOn: Math.floor(now / 250) % 2 === 0,
      x: 280, y: 52, width: 400, height: 22,
    };
  }

  function drawCountdown(now) {
    const t = countdownState(now);
    if (!t.visible) return;
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(t.x, t.y, t.width, t.height, 11);
    ctx.fill();
    ctx.stroke();
    const fillW = Math.max(0, t.width * t.fraction);
    if (fillW > 0) {
      ctx.fillStyle = t.urgent ? (t.flashOn ? "#d32f2f" : "#ff6659") : t.rapid ? "#fb8c00" : "#43a047";
      ctx.beginPath();
      ctx.roundRect(t.x, t.y, fillW, t.height, 11);
      ctx.fill();
    }
    ctx.font = "800 36px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.fillStyle = t.urgent ? "#b71c1c" : "#1a1a1a";
    const label = t.secondsLeft + "s";
    ctx.strokeText(label, t.x - 14, t.y + t.height / 2 + 1);
    ctx.fillText(label, t.x - 14, t.y + t.height / 2 + 1);
    if (t.rapid) {
      ctx.font = "800 30px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#e65100";
      ctx.strokeText("Quick x3!", t.x + t.width, t.y - 20);
      ctx.fillText("Quick x3!", t.x + t.width, t.y - 20);
    }
    ctx.restore();
  }

  function drawStamina() {
    const x0 = 700;
    const y0 = 18;
    const w = 36;
    const h = 18;
    const gap = 8;
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.fillStyle = "#1a1a1a";
    ctx.strokeText("Stamina", x0 - 12, y0 + h / 2);
    ctx.fillText("Stamina", x0 - 12, y0 + h / 2);
    for (let i = 0; i < 5; i++) {
      const x = x0 + i * (w + gap);
      ctx.fillStyle = i < stamina ? "#e53935" : "rgba(255,255,255,0.55)";
      ctx.strokeStyle = "rgba(40,40,40,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y0, w, h, 4);
      ctx.fill();
      ctx.stroke();
    }
  }

  function startClock(resetGroup) {
    const level = current();
    if (!level || !playing) return;
    if (resetGroup || isGroupStart() || groupSlots().length === 1) {
      limitMs = groupLimitMs(slot);
      remainMs = limitMs;
    }
    // Mid-group: keep the shared group countdown running.
    clockOn = !advancing && !finished;
    lastTs = performance.now();
    ensureClock();
  }

  function stopClock() {
    clockOn = false;
  }

  function onTimeout() {
    if (!playing || advancing || finished || actionAnim) return;
    const level = current();
    actionAnim = { kind: "timeout", startedAt: performance.now(), enemy: level ? level.enemy : "Bug" };
    hitUntil = performance.now() + ACTION_FRAME_MS * 4;
    draw();
    setTimeout(() => {
      actionAnim = null;
      typed = 0;
      stamina -= 1;
      if (stamina <= 0) {
        stamina = 5;
        tryAgain = true;
      }
      startClock(true);
      draw();
    }, ACTION_FRAME_MS * 4);
  }

  function ensureClock() {
    if (clockRaf) return;
    const tick = (ts) => {
      clockRaf = requestAnimationFrame(tick);
      if (clockOn) {
        const dt = ts - lastTs;
        remainMs -= dt;
        if (remainMs <= 0) {
          remainMs = 0;
          clockOn = false;
          onTimeout();
        }
      }
      lastTs = ts;
      if (playing) draw();
    };
    clockRaf = requestAnimationFrame(tick);
  }


  function showStory(text, canContinue) {
    storyOpen = !!canContinue;
    storyText = text || "";
    stopClock();
    const box = document.getElementById("dialogue");
    const line = document.getElementById("dlg-text");
    const ok = document.getElementById("btn-next");
    const replay = document.getElementById("btn-replay");
    if (line) line.textContent = storyText;
    if (replay) replay.classList.add("hidden");
    if (ok) {
      ok.textContent = "Start";
      ok.classList.toggle("hidden", !canContinue);
    }
    if (box) box.classList.remove("hidden");
    ensureClock();
  }

  function hideStory() {
    storyOpen = false;
    const box = document.getElementById("dialogue");
    if (box) box.classList.add("hidden");
  }

  function beginTyping() {
    if (!storyOpen || !playing || finished) return;
    hideStory();
    startClock();
    const queued = pending;
    pending = [];
    for (let i = 0; i < queued.length; i++) onChar(queued[i]);
    draw();
    focusInput();
  }

  function showReward(item, nextIndex) {
    rewardOpen = true;
    rewardItem = item;
    rewardNextIndex = nextIndex;
    stopClock();
    const box = document.getElementById("dialogue");
    const line = document.getElementById("dlg-text");
    const ok = document.getElementById("btn-next");
    if (line) line.textContent = `You got a ${item.name}!`;
    if (ok) { ok.textContent = "Continue"; ok.classList.remove("hidden"); }
    if (box) box.classList.remove("hidden");
    ensureClock();
    draw();
  }

  function continueReward() {
    if (!rewardOpen) return;
    rewardOpen = false;
    rewardItem = null;
    if (rewardNextIndex === null) { // after Hero Medal: back to ending
      showStory(storyEnding, false);
      draw();
      return;
    }
    index = rewardNextIndex;
    rewardNextIndex = null;
    slot = 0;
    typed = 0;
    tryAgain = false;
    setKeyboard(current());
    showStory(storyLines[index] || "", true);
    draw();
  }

  function goNext() {
    advancing = false;
    if (slot < 4) {
      slot += 1;
    } else if (index >= stageCount() - 1) {
      finished = true;
      pending = [];
      stopClock();
      draw();
      return;
    } else if ((index + 1) % 5 === 0) {
      const item = EQUIPMENT[(index + 1) / 5 - 1];
      unlockGear((index + 1) / 5);
      pending = [];
      showReward(item, index + 1);
      return;
    } else {
      index += 1;
      slot = 0;
    }
    typed = 0;
    tryAgain = false;
    setKeyboard(current());
    if (slot === 0) {
      showStory(storyLines[index] || "", true);
      draw();
      return;
    }
    startClock();
    const queued = pending;
    pending = [];
    for (let i = 0; i < queued.length; i++) onChar(queued[i]);
    draw();
    focusInput();
  }

  function onChar(ch) {
    if (!playing || !ready || finished) return;
    if (storyOpen || rewardOpen) return;
    if (actionAnim && actionAnim.kind === "timeout") return;
    if (advancing) {
      pending.push(ch);
      return;
    }
    if (tryAgain) tryAgain = false;
    const level = current();
    if (!level) return;
    let got = String(ch || "");
    if (got === " ") {
      if (isMath(level)) return;
    } else if (/^[0-9]$/.test(got)) {
      // digit
    } else {
      got = got.toLowerCase();
      if (!/^[a-z]$/.test(got)) return;
    }
    const want = level.answer[typed];
    if (got === want) {
      typed += 1;
      if (typed >= level.answer.length) {
        actionAnim = { kind: "correct", startedAt: performance.now(), enemy: level.enemy };
        if (atLastTarget() && index >= stageCount() - 1) {
          advancing = true;
          stopClock();
          clearTimeout(advanceTimer);
          advanceTimer = setTimeout(() => {
            actionAnim = null;
            advancing = false;
            finished = true;
            unlockGear(20);
            endingRewardPending = true;
            showStory(storyEnding, true);
            const ok = document.getElementById("btn-next");
            if (ok) ok.textContent = "Continue";
            draw();
          }, 700);
        } else {
          advancing = true;
          stopClock();
          clearTimeout(advanceTimer);
          advanceTimer = setTimeout(() => { actionAnim = null; goNext(); }, 700);
        }
      }
    }
    draw();
  }

  function startLevel() {
    if (!ready) return;
    playing = true;
    index = 0;
    slot = 0;
    typed = 0;
    advancing = false;
    finished = false;
    actionAnim = null;
    pending = [];
    stamina = 5;
    tryAgain = false;
    clearTimeout(advanceTimer);
    hideRpgUi();
    showStory(storyLines[index] || "", true);
    if (title) title.classList.add("hidden");
    if (input) input.value = "";
    setKeyboard(current());
    focusInput();
    draw();
  }

  if (startBtn) startBtn.onclick = () => startLevel();
  const storyOk = document.getElementById("btn-next");
  if (storyOk) storyOk.onclick = () => {
    if (rewardOpen) { continueReward(); return; }
    if (endingRewardPending) {
      endingRewardPending = false;
      showReward(EQUIPMENT[19], null);
      return;
    }
    beginTyping();
  };

  window.addEventListener("keydown", (e) => {
    if ((rewardOpen || endingRewardPending) && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (storyOk) storyOk.onclick();
      return;
    }
    if (!playing) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " " || (e.key && e.key.length === 1)) {
      e.preventDefault();
      onChar(e.key);
    }
  });

  if (input) {
    input.addEventListener("input", () => {
      const v = input.value;
      input.value = "";
      for (const ch of v) onChar(ch);
    });
    canvas.addEventListener("pointerdown", () => focusInput());
  }

  EQUIPMENT.forEach((item) => loadImage(item.src));
  updateTitleGear();
  hideRpgUi();
  draw();

  function applyLevels(text) {
    levels = parseTsv(text);
    levels.forEach((lv) => loadImage(lv.bgSrc));
    ready = levels.length === 500;
    if (startBtn) startBtn.disabled = !ready;
    draw();
  }

  if (typeof window.LEVELS_TSV === "string" && window.LEVELS_TSV.trim()) {
    applyLevels(window.LEVELS_TSV);
  } else {
    fetch("prompts_500.tsv?v=" + ASSET_VER)
      .then((r) => {
        if (!r.ok) throw new Error("levels " + r.status);
        return r.text();
      })
      .then(applyLevels)
      .catch(() => {
        ready = false;
      });
  }

  window.__typing = {
    state: () => {
      const level = current();
      return {
        playing,
        ready,
        index,
        level: playing ? index + 1 : null,
        slot: slot + 1,
        sourceLevel: level ? level.level : null,
        typed,
        advancing,
        finished,
        stamina,
        remainMs,
        limitMs,
        clockOn,
        tryAgain,
        storyOpen,
        storyText,
        prompt: level ? level.prompt : null,
        answer: level ? level.answer : null,
        kind: level ? level.kind : null,
        enemy: level ? level.enemy : null,
        bgSrc: stageLevel() ? stageLevel().bgSrc : null,
        cropX: stageLevel() ? stageLevel().cropX : null,
        flip: stageLevel() ? stageLevel().flip : null,
        tint: stageLevel() ? stageLevel().tint : null,
        inputmode: input ? input.getAttribute("inputmode") : null,
        count: levels.length,
        stages: stageCount(),
        anim: animState(performance.now()),
        timer: countdownState(performance.now()),
        rapid: !!(current() && current().rapid),
        gearCount,
        wornGear: wornGear().map((g) => g.name),
        rewardOpen,
        rewardItem: rewardItem ? rewardItem.name : null,
        group: groupSlots().map((sl) => sl + 1),
        groupEnemies: groupMembers().map((m) => m.enemy),
      };
    },
    type: onChar,
    setGear: (n) => { gearCount = Math.max(0, Math.min(20, n)); updateTitleGear(); draw(); },
    continueReward,
    start: startLevel,
    jump: (n) => {
      const i = n - 1;
      if (i < 0 || i >= stageCount()) return;
      clearTimeout(advanceTimer);
      playing = true;
      index = i;
      slot = 0;
      typed = 0;
      advancing = false;
      finished = false;
      actionAnim = null;
      pending = [];
      tryAgain = false;
      rewardOpen = false;
      rewardItem = null;
      endingRewardPending = false;
      hideRpgUi();
      if (title) title.classList.add("hidden");
      setKeyboard(current());
      hideStory();
      startClock();
      draw();
    },
  };
})();
