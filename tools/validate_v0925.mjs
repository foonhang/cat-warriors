#!/usr/bin/env node
// Cat Clan v0.9.25 validation: prompt bank checks + full 100x5 playthrough
// with stub DOM/canvas and fake timers. Run: node tools/validate_v0925.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const check = (name, ok, detail = '') => {
  if (!ok) failures.push(`${name} ${detail}`);
  return ok;
};

// ---------- Prompt bank ----------
const tsv = fs.readFileSync(`${DIR}/prompts_500.tsv`, 'utf8');
const lines = tsv.trim().split('\n');
const header = lines[0].split('\t');
const rows = lines.slice(1).map((l) => {
  const c = l.split('\t');
  return Object.fromEntries(header.map((h, i) => [h, c[i]]));
});
check('500 rows', rows.length === 500, `got ${rows.length}`);
check('500 unique prompts', new Set(rows.map((r) => r.prompt)).size === 500);

const seg = (lo, hi) => rows.filter((r) => +r.level >= lo && +r.level <= hi);
const expectSeg = (lo, hi, kind, n) => {
  const s = seg(lo, hi);
  check(`levels ${lo}-${hi} count`, s.length === n, `got ${s.length}`);
  check(`levels ${lo}-${hi} kind`, s.every((r) => r.kind === kind));
  return s;
};
const three = expectSeg(1, 20, 'word', 100);
check('1-20 three-letter lowercase', three.every((r) => /^[a-z]{3}$/.test(r.prompt) && r.answer === r.prompt));
const add1 = expectSeg(21, 30, 'add1', 50);
const sub1 = expectSeg(31, 40, 'sub1', 50);
const add2 = expectSeg(41, 50, 'add2', 50);
const sub2 = expectSeg(51, 60, 'sub2', 50);
const mul = expectSeg(61, 80, 'mul', 100);
const four = expectSeg(81, 90, 'word', 50);
check('81-90 four-letter lowercase', four.every((r) => /^[a-z]{4}$/.test(r.prompt) && r.answer === r.prompt));
const phrases = expectSeg(91, 100, 'word', 50);
check('91-100 two-word phrases', phrases.every((r) => /^[a-z]+ [a-z]+$/.test(r.prompt) && r.answer === r.prompt));

function mathCheck(name, s, op, operandOk, answerOk) {
  for (const r of s) {
    const m = r.prompt.match(/^(\d+) ([+\-×]) (\d+)$/);
    if (!check(`${name} format ${r.prompt}`, !!m && m[2] === op)) continue;
    const a = +m[1], b = +m[3];
    const ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
    check(`${name} answer ${r.prompt}`, r.answer === String(ans), `tsv=${r.answer} calc=${ans}`);
    check(`${name} operands ${r.prompt}`, operandOk(a, b));
    check(`${name} answer range ${r.prompt}`, answerOk(ans, a, b));
  }
}
mathCheck('add1', add1, '+', (a, b) => a <= 9 && b <= 9, () => true);
mathCheck('sub1', sub1, '-', (a, b) => a <= 9 && b <= 9, (ans) => ans >= 0);
mathCheck('add2', add2, '+', (a, b) => a >= 10 && b >= 10, (ans) => ans <= 99);
mathCheck('sub2', sub2, '-', (a, b) => a >= 10 && b >= 10, (ans) => ans > 0);
mathCheck('mul', mul, '×', (a, b) => a >= 2 && a <= 12 && b >= 2 && b <= 12, (ans) => ans <= 100);

// Commutative reverses (add/mul): not same or adjacent level.
for (const s of [add1, add2, mul]) {
  const byPrompt = new Map(s.map((r) => [r.prompt, +r.level]));
  for (const r of s) {
    const [a, op, b] = r.prompt.split(' ');
    if (a === b) continue;
    const revLevel = byPrompt.get(`${b} ${op} ${a}`);
    if (revLevel !== undefined) {
      check(`commutative separation ${r.prompt}`, Math.abs(revLevel - +r.level) >= 2,
        `reverse at level ${revLevel}`);
    }
  }
}

// Per-level structure: 5 slots, one background, art files exist.
for (let level = 1; level <= 100; level++) {
  const s = rows.filter((r) => +r.level === level);
  check(`level ${level} slots`, s.length === 5 && s.map((r) => +r.slot).join() === '1,2,3,4,5');
  check(`level ${level} one background`,
    new Set(s.map((r) => `${r.bg_src}|${r.crop_x}|${r.flip}|${r.tint}`)).size === 1);
  for (const r of s) check(`art exists ${r.bg_src}`, fs.existsSync(`${DIR}/${r.bg_src}`));
}

// Embedded data matches TSV; version strings updated.
const levelsJs = fs.readFileSync(`${DIR}/levels_data.js`, 'utf8');
const embedded = JSON.parse(levelsJs.match(/window\.LEVELS_TSV = (".*");/s)[1]);
check('levels_data.js embeds prompts_500.tsv', embedded === tsv);
const indexHtml = fs.readFileSync(`${DIR}/index.html`, 'utf8');
check('index title v0.9.25', indexHtml.includes('<title>Cat Clan v0.9.25</title>'));
check('index cache queries v0.9.25',
  (indexHtml.match(/\?v=0\.9\.25/g) || []).length === 4 && !indexHtml.includes('0.9.24'));
const typingJs = fs.readFileSync(`${DIR}/typing.js`, 'utf8');
check('typing ASSET_VER v0.9.25', typingJs.includes('ASSET_VER = "0.9.25"'));

// Existing v0.9.24 prompts retained once.
const oldTsv = fs.readFileSync(`${DIR}/../cat-clan-v0924/levels_100_math_bg.tsv`, 'utf8');
const oldPrompts = oldTsv.trim().split('\n').slice(1).map((l) => l.split('\t')[1]);
const newPrompts = new Set(rows.map((r) => r.prompt));
check('all 100 v0.9.24 prompts retained', oldPrompts.every((p) => newPrompts.has(p)),
  oldPrompts.filter((p) => !newPrompts.has(p)).join(','));

// ---------- Playthrough harness ----------
function makeWorld() {
  let now = 1000;
  const timers = new Map(); let timerSeq = 0;
  let rafCb = null;
  const drawCalls = [];
  const ctx = {
    font: '', textAlign: '', textBaseline: '', fillStyle: '', strokeStyle: '', lineWidth: 1,
    clearRect() {}, save() {}, restore() {}, translate() {}, scale() {},
    drawImage(img, x, y, w, h) { drawCalls.push({ src: img._src, x, y, w, h }); }, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    stroke() {}, fill() {}, fillRect() {}, strokeRect() {}, roundRect() {},
    strokeText() {}, fillText() {},
    measureText(t) { const m = /(\d+)px/.exec(this.font); const s = m ? +m[1] : 16; return { width: String(t).length * s * 0.55 }; },
  };
  function el(id) {
    const classes = new Set(id === 'dialogue' || id === 'hud' ? ['hidden'] : []);
    return {
      id, width: 960, height: 540, textContent: '', value: '', disabled: false, onclick: null,
      attrs: {}, listeners: {},
      classList: {
        add: (c) => classes.add(c), remove: (c) => classes.delete(c),
        toggle: (c, force) => { if (force === undefined) force = !classes.has(c); force ? classes.add(c) : classes.delete(c); },
        contains: (c) => classes.has(c),
      },
      getContext: () => ctx,
      setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; },
      addEventListener(ev, fn) { (this.listeners[ev] ??= []).push(fn); },
      focus() {},
    };
  }
  const els = {};
  const keyHandlers = [];
  class FakeImage { constructor() { this.complete = true; this.naturalWidth = 2880; this.naturalHeight = 540; } set src(v) { this._src = v; } get src() { return this._src; } }
  const sandbox = {
    console, Image: FakeImage,
    document: { getElementById: (id) => els[id] ??= el(id) },
    performance: { now: () => now },
    requestAnimationFrame: (cb) => { rafCb = cb; return 1; },
    setTimeout: (fn, ms) => { const id = ++timerSeq; timers.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => timers.delete(id),
    fetch: () => Promise.reject(new Error('no fetch in harness')),
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = (ev, fn) => { if (ev === 'keydown') keyHandlers.push(fn); };
  vm.createContext(sandbox);
  for (const f of ['levels_data.js', 'story_data.js', 'typing.js']) {
    vm.runInContext(fs.readFileSync(`${DIR}/${f}`, 'utf8'), sandbox, { filename: f });
  }
  return {
    els, sandbox, T: sandbox.__typing, drawCalls,
    key: (k) => keyHandlers.forEach((fn) => fn({ key: k, preventDefault() {} })),
    flushTimers() { const q = [...timers.values()]; timers.clear(); q.forEach((t) => t.fn()); },
    advance(ms) { now += ms; if (rafCb) { const cb = rafCb; rafCb = null; cb(now); } },
  };
}

const w = makeWorld();
const st = () => w.T.state();
check('ready with 500 prompts / 100 stages', st().ready && st().count === 500 && st().stages === 100, JSON.stringify(st()));
check('title not playing, level 1 first prompt cat', !st().playing && st().prompt === 'cat');

w.els['btn-start'].onclick();
check('after title Start: story L1, clock off',
  st().playing && st().level === 1 && st().storyOpen && !st().clockOn &&
  st().storyText === 'Kit woke up in the warm nest.', JSON.stringify(st()));
w.key('c');
check('typing during story discarded', st().typed === 0);
w.els['btn-next'].onclick();
check('after story Start: clock on, cat, limit 14s',
  st().clockOn && st().prompt === 'cat' && st().limitMs === 14000, JSON.stringify(st()));
w.key('x');
check('wrong char does not advance or cost stamina', st().typed === 0 && st().stamina === 5);

// Play all 100 levels x 5 targets in order, verifying prompt sequence.
const seen = [];
let guard = 0;
while (!st().finished && guard++ < 20000) {
  if (st().storyOpen) { w.els['btn-next'].onclick(); continue; }
  if (st().advancing || st().anim.active) { w.flushTimers(); continue; }
  const s = st();
  seen.push(`${s.level}:${s.slot}:${s.prompt}`);
  const expected = rows[(s.level - 1) * 5 + (s.slot - 1)];
  check(`sequence L${s.level} slot ${s.slot}`, s.prompt === expected.prompt && s.answer === expected.answer,
    `got ${s.prompt} want ${expected.prompt}`);
  check(`timer L${s.level} slot ${s.slot}`, s.limitMs === (8 + s.answer.length * 2) * 1000);
  for (const ch of s.answer) w.key(ch);
  if (st().advancing || st().anim.active) w.flushTimers();
}
check('finished all 100 levels', st().finished, JSON.stringify(st()));
check('played 500 targets', seen.length === 500, `got ${seen.length}`);
check('played prompts unique', new Set(seen.map((x) => x.split(':').slice(2).join(':'))).size === 500);
check('ending story text', st().storyText === 'Kit snuggled close to Mama and dreamed of new adventures.');

// Timeout / stamina / Try again spot check on a fresh world.
const w2 = makeWorld();
w2.els['btn-start'].onclick();
w2.els['btn-next'].onclick();
const limit = w2.T.state().limitMs;
w2.advance(limit + 1);
check('timeout plays enemy atk before reset',
  w2.T.state().anim.kind === 'timeout' && w2.T.state().anim.enemyPose === 'atk' &&
  w2.T.state().stamina === 5, JSON.stringify(w2.T.state().anim));
w2.advance(220);
check('timeout contact: player hit frame',
  w2.T.state().anim.playerPose === 'hit' && /player_hit_/.test(w2.T.state().anim.playerSrc),
  JSON.stringify(w2.T.state().anim));
w2.flushTimers();
check('timeout costs 1 stamina, same target', w2.T.state().stamina === 4 && w2.T.state().prompt === 'cat',
  JSON.stringify(w2.T.state()));
for (let i = 0; i < 4; i++) { w2.advance(w2.T.state().limitMs + 1); w2.flushTimers(); }
check('stamina 0 -> Try again, refilled, same target',
  w2.T.state().tryAgain && w2.T.state().stamina === 5 && w2.T.state().prompt === 'cat',
  JSON.stringify(w2.T.state()));

// ---------- Animation frame-sequence evidence ----------
{
  const w3 = makeWorld();
  const a = () => w3.T.state().anim;
  w3.els['btn-start'].onclick(); // story screen, clock not started
  const storyFrames = new Set();
  for (let i = 0; i < 4; i++) { storyFrames.add(a().playerSrc + '|' + a().enemySrc); w3.advance(220); }
  check('story idle cycles player+enemy frames', storyFrames.size === 4, [...storyFrames].join(' '));
  check('story player visible battle_idle', /player_battle_idle_/.test(a().playerSrc));
  w3.els['btn-next'].onclick(); // typing, target approaches
  const startX = a().enemyX, startSize = a().enemySize;
  const approachFrames = new Set();
  for (let i = 0; i < 4; i++) { approachFrames.add(a().enemySrc); w3.advance(110); }
  check('approach cycles enemy frames (not scale only)', approachFrames.size === 4, [...approachFrames].join(' '));
  w3.advance(4000);
  check('approach moves position and grows', a().enemyX < startX && a().enemySize > startSize,
    `${startX}->${a().enemyX} ${startSize}->${a().enemySize}`);
  const drawn = new Set(w3.drawCalls.map((c) => c.src));
  check('drawImage drew multiple player frames',
    [...drawn].filter((x) => x && x.includes('player_battle_idle')).length >= 3, [...drawn].join(' '));
  // Correct answer: player pounce, enemy hit at contact.
  for (const ch of w3.T.state().answer) w3.key(ch);
  check('correct plays player pounce', a().kind === 'correct' && /player_pounce_1/.test(a().playerSrc), JSON.stringify(a()));
  w3.advance(220);
  check('correct contact: enemy hit pose (fox falls back to idle frames)',
    a().enemyPose === 'hit' && (/_hit_/.test(a().enemySrc) || /fox_cub_idle_/.test(a().enemySrc)), JSON.stringify(a()));
  w3.flushTimers();
  w3.T.jump(2); // Bug slot
  for (const ch of w3.T.state().answer) w3.key(ch);
  w3.advance(220);
  check('bug correct contact uses bug_hit frame', /bug_hit_/.test(a().enemySrc), JSON.stringify(a()));
  w3.flushTimers();
  check('after correct animation next target idle', !a().active && a().enemyPose === 'idle');
  // Fox Cub: idle frames only, foot line aligned via footY 121.
  w3.T.jump(4);
  check('fox uses idle frames only', w3.T.state().enemy === 'Fox Cub' && /fox_cub_idle_/.test(a().enemySrc), JSON.stringify(a()));
  check('fox footY 121 vs player 118', a().enemyFootY === 121 && a().playerFootY === 118);
  for (const ch of w3.T.state().answer) w3.key(ch);
  w3.advance(220);
  check('fox hit is idle + knockback/shake',
    a().enemyPose === 'hit' && /fox_cub_idle_/.test(a().enemySrc) && a().enemyKnockback === 36, JSON.stringify(a()));
  w3.flushTimers();
  w3.T.jump(4);
  w3.advance(w3.T.state().limitMs + 1);
  check('fox timeout uses single fox_cub_atk frame',
    a().kind === 'timeout' && a().enemyPose === 'atk' && a().enemySrc === 'art/fox_cub_atk.png', JSON.stringify(a()));
  w3.flushTimers();
  // All animation frame files exist (preloaded set).
  for (const name of ['player_battle_idle', 'player_pounce', 'bug_battle_idle', 'bug_atk', 'bug_hit',
                      'mouse_battle_idle', 'mouse_atk', 'mouse_hit', 'fox_cub_idle']) {
    const n = name.endsWith('hit') ? 2 : 4;
    for (let i = 1; i <= n; i++) check(`frame exists ${name}_${i}`, fs.existsSync(`${DIR}/art/${name}_${i}.png`));
  }
  for (let i = 1; i <= 2; i++) check(`frame exists player_hit_${i}`, fs.existsSync(`${DIR}/art/player_hit_${i}.png`));
}

if (failures.length) {
  console.error(`FAIL (${failures.length}):`);
  for (const f of failures.slice(0, 50)) console.error(' -', f);
  process.exit(1);
}
console.log('PASS v0.9.25: 500 unique prompts, segments/answers/commutatives OK, 100x5 playthrough finished, story/timer/stamina OK, animation frames cycle (story idle/approach/pounce/hit/timeout atk)');
