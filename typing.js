/* Cat Clan v0.9.20 — 100 levels from levels_100_math_bg.tsv. Show prompt, type answer. */
(function () {
  const ASSET_VER = "0.9.20";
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
  let typed = 0;
  let advancing = false;
  let finished = false;
  let advanceTimer = 0;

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
    return levels[index] || null;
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
        ctx.strokeStyle = done ? "#2e7d32" : "rgba(255,255,255,0.95)";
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

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const level = current();
    drawBackground(playing ? level : null);
    if (!playing || !level) return;

    const bw = 220;
    const bh = 220;
    const bx = (960 - bw) / 2;
    const by = 250;
    const enemy = loadImage(ENEMY_SRC[level.enemy] || ENEMY_SRC.Bug);
    if (enemy.complete && enemy.naturalWidth) ctx.drawImage(enemy, bx, by, bw, bh);

    const math = isMath(level);
    drawGlyphs(level.prompt, 480, by + bh * 0.42, !math);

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
      ctx.strokeText(label, 480, by + bh + 36);
      ctx.fillText(label, 480, by + bh + 36);
      void shown;
    }

    ctx.font = "700 28px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.fillStyle = "#1a1a1a";
    const label = "Level " + level.level;
    ctx.strokeText(label, 24, 18);
    ctx.fillText(label, 24, 18);
  }

  function focusInput() {
    if (!input || !playing) return;
    try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
  }

  function goNext() {
    advancing = false;
    if (index >= levels.length - 1) {
      finished = true;
      draw();
      return;
    }
    index += 1;
    typed = 0;
    setKeyboard(current());
    draw();
    focusInput();
  }

  function onChar(ch) {
    if (!playing || !ready || advancing || finished) return;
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
        if (index >= levels.length - 1) finished = true;
        else {
          advancing = true;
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
    typed = 0;
    advancing = false;
    finished = false;
    clearTimeout(advanceTimer);
    hideRpgUi();
    if (title) title.classList.add("hidden");
    if (input) input.value = "";
    setKeyboard(current());
    focusInput();
    draw();
  }

  if (startBtn) startBtn.onclick = () => startLevel();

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
        level: level ? level.level : null,
        typed,
        advancing,
        finished,
        prompt: level ? level.prompt : null,
        answer: level ? level.answer : null,
        kind: level ? level.kind : null,
        enemy: level ? level.enemy : null,
        bgSrc: level ? level.bgSrc : null,
        cropX: level ? level.cropX : null,
        flip: level ? level.flip : null,
        tint: level ? level.tint : null,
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
      typed = 0;
      advancing = false;
      finished = false;
      hideRpgUi();
      if (title) title.classList.add("hidden");
      setKeyboard(current());
      draw();
    },
  };
})();
