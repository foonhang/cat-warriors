/* Cat Clan v0.9.24 — 100 levels from levels_100_math_bg.tsv. Show prompt, type answer. */
(function () {
  const ASSET_VER = "0.9.24";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const title = document.getElementById("title-screen");
  const startBtn = document.getElementById("btn-start");
  const input = document.getElementById("type-input");

  const ENEMY_SRC = {
    Bug: "art/bug_idle_1.png",
    Mouse: "art/mouse_idle_1.png",
    "Fox Cub": "art/fox_cub_idle_1.png",
  };

  const images = {};
  function loadImage(src) {
    if (images[src]) return images[src];
    const img = new Image();
    img.onload = draw;
    img.src = src + (src.indexOf("?") >= 0 ? "&" : "?") + "v=" + ASSET_VER;
    images[src] = img;
    return img;
  }
  Object.values(ENEMY_SRC).forEach(loadImage);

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
  let hitUntil = 0;
  const storyLines = Array.isArray(window.STORY_LINES) ? window.STORY_LINES : [];
  const storyEnding = typeof window.STORY_ENDING === "string" ? window.STORY_ENDING : "";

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
        prompt: cols[col("prompt")],
        answer: cols[col("answer")],
        kind: cols[col("kind")],
        enemy: cols[col("enemy")],
        bgSrc: cols[col("bg_src")],
        cropX: Number(cols[col("crop_x")]),
        flip: cols[col("flip")] === "1",
        tint: cols[col("tint")],
      });
    }
    rows.sort((a, b) => a.level - b.level);
    return rows;
  }

  function current() {
    if (!levels.length) return null;
    return levels[(index + slot) % levels.length] || null;
  }

  function stageLevel() {
    return levels[index] || null;
  }

  function atLastTarget() {
    return slot >= 4;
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


  function approachScale() {
    if (!limitMs || storyOpen) return 0.34;
    const gone = 1 - Math.max(0, Math.min(1, remainMs / limitMs));
    return 0.34 + gone * 0.92;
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

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const level = current();
    drawBackground(playing ? stageLevel() : null);
    if (!playing || !level) return;

    const approach = approachScale();
    const gone = limitMs ? 1 - Math.max(0, Math.min(1, remainMs / limitMs)) : 0;
    const bw = 220 * approach;
    const bh = 220 * approach;
    const cx = 480;
    const cy = 248 + (storyOpen ? 0 : gone) * 130;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    const shaking = performance.now() < hitUntil;
    ctx.save();
    if (shaking) {
      const wobble = Math.sin(performance.now() / 28) * 10;
      ctx.translate(wobble, -wobble * 0.4);
    }
    const enemy = loadImage(ENEMY_SRC[level.enemy] || ENEMY_SRC.Bug);
    if (enemy.complete && enemy.naturalWidth) ctx.drawImage(enemy, bx, by, bw, bh);

    const math = isMath(level);
    const promptY = by - 46 * approach;
    ctx.save();
    ctx.translate(480, promptY);
    ctx.scale(approach, approach);
    drawPromptBox(level.prompt, 0, 0, !math, approach);
    ctx.restore();
    ctx.restore();

    if (math) {
      const shown = level.answer.slice(0, typed);
      const slots = level.answer.split("").map((_, i) => (i < typed ? level.answer[i] : "_")).join(" ");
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
  }

  function focusInput() {
    if (!input || !playing) return;
    try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
  }


  function limitFor(level) {
    return (8 + level.answer.length * 2) * 1000;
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

  function drawCountdown() {
    if (!playing || finished || storyOpen) return;
    const level = current();
    if (!level || !limitMs) return;
    const ratio = Math.max(0, Math.min(1, remainMs / limitMs));
    const barW = 200;
    const barH = 14;
    const x = 300;
    const y = 16;
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillRect(x, y, barW, barH);
    ctx.fillStyle = ratio < 0.25 ? "#e53935" : "#f9a825";
    ctx.fillRect(x, y, barW * ratio, barH);
    ctx.strokeStyle = "rgba(40,40,40,0.8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, barW, barH);
    const secs = Math.max(0, remainMs / 1000);
    const text = secs.toFixed(1);
    ctx.font = "700 22px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.fillStyle = "#1a1a1a";
    ctx.strokeText(text, 480, y + barH + 4);
    ctx.fillText(text, 480, y + barH + 4);
  }

  function startClock() {
    const level = current();
    if (!level || !playing) return;
    limitMs = limitFor(level);
    remainMs = limitMs;
    clockOn = !advancing && !finished;
    lastTs = performance.now();
    ensureClock();
  }

  function stopClock() {
    clockOn = false;
  }

  function onTimeout() {
    if (!playing || advancing || finished) return;
    typed = 0;
    stamina -= 1;
    hitUntil = performance.now() + 450;
    if (stamina <= 0) {
      stamina = 5;
      tryAgain = true;
    }
    startClock();
    draw();
  }

  function ensureClock() {
    if (clockRaf) return;
    const tick = (ts) => {
      clockRaf = requestAnimationFrame(tick);
      if (!clockOn) {
        lastTs = ts;
        return;
      }
      const dt = ts - lastTs;
      lastTs = ts;
      remainMs -= dt;
      if (remainMs <= 0) {
        remainMs = 0;
        clockOn = false;
        onTimeout();
      } else {
        draw();
      }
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

  function goNext() {
    advancing = false;
    if (slot < 4) {
      slot += 1;
    } else if (index >= levels.length - 1) {
      finished = true;
      pending = [];
      stopClock();
      draw();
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
    if (storyOpen) return;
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
        if (atLastTarget() && index >= levels.length - 1) {
          finished = true;
          stopClock();
          showStory(storyEnding, false);
        } else {
          advancing = true;
          stopClock();
          clearTimeout(advanceTimer);
          advanceTimer = setTimeout(goNext, 700);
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
  if (storyOk) storyOk.onclick = () => beginTyping();

  window.addEventListener("keydown", (e) => {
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

  hideRpgUi();
  draw();

  function applyLevels(text) {
    levels = parseTsv(text);
    levels.forEach((lv) => loadImage(lv.bgSrc));
    ready = levels.length === 100;
    if (startBtn) startBtn.disabled = !ready;
    draw();
  }

  if (typeof window.LEVELS_TSV === "string" && window.LEVELS_TSV.trim()) {
    applyLevels(window.LEVELS_TSV);
  } else {
    fetch("levels_100_math_bg.tsv?v=" + ASSET_VER)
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
      };
    },
    type: onChar,
    start: startLevel,
    jump: (n) => {
      const i = levels.findIndex((lv) => lv.level === n);
      if (i < 0) return;
      clearTimeout(advanceTimer);
      playing = true;
      index = i;
      slot = 0;
      typed = 0;
      advancing = false;
      finished = false;
      pending = [];
      tryAgain = false;
      hideRpgUi();
      if (title) title.classList.add("hidden");
      setKeyboard(current());
      hideStory();
      startClock();
      draw();
    },
  };
})();
