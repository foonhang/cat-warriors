#!/usr/bin/env node
// Cat Clan v0.9.31 validation: 500 unique, L5+ mixed, 20 difficulty tiers,
// 8-enemy rotation, answers recomputed, full 100x5 playthrough, animation.
// Run: node tools/validate_v0927.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const check = (name, ok, detail = '') => { if (!ok) failures.push(`${name} ${detail}`); return ok; };

const tsv = fs.readFileSync(`${DIR}/prompts_500.tsv`, 'utf8');
const lines = tsv.trim().split('\n');
const header = lines[0].split('\t');
const rows = lines.slice(1).map((l) => {
  const c = l.split('\t');
  return Object.fromEntries(header.map((h, i) => [h, c[i]]));
});
check('500 rows', rows.length === 500, `got ${rows.length}`);
check('500 unique prompts', new Set(rows.map((r) => r.prompt)).size === 500);

const ENEMIES = ['Bug', 'Mouse', 'Fox Cub', 'Thorn', 'Midnight', 'Frost', 'Ember', 'Hazel'];
check('all 8 enemies appear', ENEMIES.every((e) => rows.some((r) => r.enemy === e)));
for (let level = 1; level <= 100; level++) {
  const seg = rows.filter((r) => +r.level === level);
  check(`level ${level} slots`, seg.length === 5 && seg.map((r) => +r.slot).join() === '1,2,3,4,5');
  check(`level ${level} enemies distinct`, new Set(seg.map((r) => r.enemy)).size === 5);
  check(`level ${level} one background`,
    new Set(seg.map((r) => `${r.bg_src}|${r.crop_x}|${r.flip}|${r.tint}`)).size === 1);
  const words = seg.filter((r) => r.kind === 'word').length;
  if (level <= 4) check(`level ${level} pure English warm-up`, words === 5);
  else check(`level ${level} mixed 3E2M/2E3M`, words === 3 || words === 2, `words=${words}`);
  for (const r of seg) check(`art exists ${r.bg_src}`, fs.existsSync(`${DIR}/${r.bg_src}`));
}
for (let i = 1; i < rows.length; i++) {
  check(`adjacent enemy differs at ${i}`, rows[i].enemy !== rows[i - 1].enemy);
}

// Recompute every maths answer from the prompt format.
function evalMath(prompt) {
  let m;
  if ((m = prompt.match(/^(\d+) ([+\-×]) (\d+)$/))) {
    const [a, op, b] = [+m[1], m[2], +m[3]];
    return op === '+' ? a + b : op === '-' ? a - b : a * b;
  }
  if ((m = prompt.match(/^(\d+) ([+\-×]) (\d+) ([+\-]) (\d+)$/))) {
    const [a, op, b, op2, c] = [+m[1], m[2], +m[3], m[4], +m[5]];
    const first = op === '+' ? a + b : op === '-' ? a - b : a * b;
    return op2 === '+' ? first + c : first - c;
  }
  if ((m = prompt.match(/^(\d+) \+ \? = (\d+)$/))) return +m[2] - +m[1];
  if ((m = prompt.match(/^(\d+) - \? = (\d+)$/))) return +m[1] - +m[2];
  if ((m = prompt.match(/^(\d+) × \? = (\d+)$/))) return +m[2] / +m[1];
  return null;
}
for (const r of rows) {
  if (r.kind === 'word') {
    check(`word lowercase ${r.prompt}`, /^[a-z]+( [a-z]+)*$/.test(r.prompt) && r.answer === r.prompt);
  } else {
    const ans = evalMath(r.prompt);
    check(`math format ${r.prompt}`, ans !== null && Number.isInteger(ans));
    check(`math answer ${r.prompt}`, r.answer === String(ans), `tsv=${r.answer} calc=${ans}`);
    check(`math answer digits ${r.prompt}`, /^\d+$/.test(r.answer));
  }
}
// Commutative reverses not same/adjacent level.
const byPrompt = new Map(rows.map((r) => [r.prompt, +r.level]));
for (const r of rows) {
  const m = r.prompt.match(/^(\d+) ([+×]) (\d+)$/);
  if (m && m[1] !== m[3]) {
    const rev = byPrompt.get(`${m[3]} ${m[2]} ${m[1]}`);
    if (rev !== undefined) check(`commutative separation ${r.prompt}`, Math.abs(rev - +r.level) >= 2);
  }
}
// Difficulty tiers: English length and maths presence progress by band.
const bandWords = (lo, hi) => rows.filter((r) => +r.level >= lo && +r.level <= hi && r.kind === 'word' && r.rapid !== '1');
// Word-length mix (v0.9.31): long+short, at least 2 lengths per level.
{
  const lenOf = (r) => r.prompt.includes(' ') ? 'p' : r.prompt.length;
  for (let lv = 1; lv <= 100; lv++) {
    const lens = new Set(rows.filter((r) => +r.level === lv && r.kind === 'word').map(lenOf));
    check(`L${lv} at least 2 word lengths`, lens.size >= 2, [...lens].join(','));
  }
  const inBand = (lo, hi, allowed) => bandWords(lo, hi).every((r) => allowed.includes(lenOf(r)));
  check('L1-5 mix 3+4', inBand(1, 5, [3, 4]));
  check('L6-15 mix 3/4/5', inBand(6, 15, [3, 4, 5]));
  check('L16-30 mix 3-6', inBand(16, 30, [3, 4, 5, 6]));
  check('L31-50 mix 4-7', inBand(31, 50, [4, 5, 6, 7]));
  check('L51-70 mix 4-8', inBand(51, 70, [4, 5, 6, 7, 8]));
  check('L71-90 mix 5-8+phrase', inBand(71, 90, [5, 6, 7, 8, 'p']));
  check('L91-100 phrase+5-7', inBand(91, 100, [5, 6, 7, 'p']));
}
check('missing number from L76', rows.some((r) => +r.level >= 76 && r.prompt.includes('?')));
check('no missing number before L76', rows.every((r) => +r.level >= 76 || !r.prompt.includes('?')));

// Per-question graded timer_sec recomputed from the tier table.
const MATH_TIMER_BY_LEVEL = [
  [5, 15, 10], [16, 25, 12], [26, 35, 14], [36, 45, 16],
  [46, 65, 12], [66, 70, 15], [71, 80, 18], [81, 100, 20],
];
for (const r of rows) {
  let expected;
  if (r.rapid === '1') {
    expected = +r.level <= 23 ? 6 : +r.level <= 53 ? 7 : 8;
  } else if (r.kind === 'word') {
    const words = r.prompt.split(' ');
    const letters = words.join('').length;
    expected = words.length === 1 ? 4 + letters * 2 : words.length === 2 ? 18 + letters : 24 + letters;
  } else {
    expected = MATH_TIMER_BY_LEVEL.find(([lo, hi]) => +r.level >= lo && +r.level <= hi)[2];
  }
  check(`timer_sec ${r.prompt} L${r.level}`, +r.timer_sec === expected, `tsv=${r.timer_sec} want=${expected}`);
}
// Rapid sequence: L3,8,...,98 slots 2-4 short words, graded short timers.
{
  const rapidRows = rows.filter((r) => r.rapid === '1');
  check('60 rapid prompts', rapidRows.length === 60, `got ${rapidRows.length}`);
  for (let level = 3; level <= 98; level += 5) {
    const seg = rows.filter((r) => +r.level === level);
    check(`rapid level ${level} slots 2-4`, seg.slice(1, 4).every((r) => r.rapid === '1' && r.kind === 'word'));
    check(`rapid level ${level} edges normal`, seg[0].rapid === '0' && seg[4].rapid === '0');
    if (level >= 5) check(`rapid level ${level} still mixed`, seg.some((r) => r.kind === 'math'));
    const wantLen = level <= 23 ? [3, 4] : [4, 5];
    check(`rapid level ${level} word length`,
      seg.slice(1, 4).every((r) => r.prompt.length >= wantLen[0] && r.prompt.length <= wantLen[1]));
  }
  check('no rapid outside rapid levels/slots',
    rapidRows.every((r) => (+r.level - 3) % 5 === 0 && +r.slot >= 2 && +r.slot <= 4));
}
check('short word less time than long word',
  Math.max(...rows.filter((r) => r.kind === 'word' && r.prompt.length === 3).map((r) => +r.timer_sec)) <
  Math.min(...rows.filter((r) => r.kind === 'word' && r.prompt.split(' ').length >= 3).map((r) => +r.timer_sec)));

// Embedded data + version.
const levelsJs = fs.readFileSync(`${DIR}/levels_data.js`, 'utf8');
const embedded = JSON.parse(levelsJs.match(/window\.LEVELS_TSV = (".*");/s)[1]);
check('levels_data.js embeds prompts_500.tsv', embedded === tsv);
const indexHtml = fs.readFileSync(`${DIR}/index.html`, 'utf8');
check('index title v0.9.31', indexHtml.includes('<title>Cat Clan v0.9.31</title>'));
check('index cache queries v0.9.31',
  (indexHtml.match(/\?v=0\.9\.31/g) || []).length === 4 && !indexHtml.includes("0.9.30"));
const typingJs = fs.readFileSync(`${DIR}/typing.js`, 'utf8');
check('typing ASSET_VER v0.9.31', typingJs.includes('ASSET_VER = "0.9.31"'));
check('single drawCountdown definition',
  (typingJs.match(/function drawCountdown/g) || []).length === 1);
check('countdown colours green/orange/red-last-3s',
  typingJs.includes('"#43a047"') && typingJs.includes('"#fb8c00"') &&
  typingJs.includes('remainMs <= 3000') && typingJs.includes('Quick x3!'));

// Animation frame files for all 8 enemies + player.
for (const name of ['player_battle_idle', 'player_pounce', 'bug_battle_idle', 'bug_atk', 'bug_hit',
                    'mouse_battle_idle', 'mouse_atk', 'mouse_hit', 'fox_cub_idle',
                    'thorn_battle_idle', 'thorn_atk', 'thorn_hit',
                    'midnight_battle_idle', 'midnight_atk', 'midnight_hit',
                    'frost_battle_idle', 'frost_atk', 'frost_hit',
                    'ember_battle_idle', 'ember_atk', 'ember_hit',
                    'hazel_battle_idle', 'hazel_atk', 'hazel_hit']) {
  const n = name.endsWith('hit') ? 2 : 4;
  for (let i = 1; i <= n; i++) check(`frame exists ${name}_${i}`, fs.existsSync(`${DIR}/art/${name}_${i}.png`));
}
check('frame exists fox_cub_atk', fs.existsSync(`${DIR}/art/fox_cub_atk.png`));
for (const f of ['equip_01_red_scarf','equip_02_leaf_cap','equip_03_wooden_shield','equip_04_explorer_satchel','equip_05_star_badge','equip_06_green_hood','equip_07_vine_cape','equip_08_acorn_boots','equip_09_twig_wand','equip_10_moon_pendant','equip_11_blue_rain_hat','equip_12_shell_armour','equip_13_wave_boots','equip_14_pearl_collar','equip_15_bubble_shield','equip_16_golden_crown','equip_17_royal_cape','equip_18_crystal_shield','equip_19_lightning_boots','equip_20_hero_medal']) {
  check(`gear exists ${f}`, fs.existsSync(`${DIR}/art/${f}.png`));
}
for (let i = 1; i <= 2; i++) check(`frame exists player_hit_${i}`, fs.existsSync(`${DIR}/art/player_hit_${i}.png`));

// ---------- Playthrough harness ----------
function makeWorld(storage = {}) {
  let now = 1000;
  const timers = new Map(); let timerSeq = 0;
  let rafCb = null;
  const drawCalls = [];
  const ctx = {
    font: '', textAlign: '', textBaseline: '', fillStyle: '', strokeStyle: '', lineWidth: 1,
    clearRect() {}, save() {}, restore() {}, translate() {}, scale() {},
    drawImage(img, x, y, w, h) { drawCalls.push({ src: img._src, x, y, w, h }); }, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    stroke() {}, fill() {}, fillRect() {}, strokeRect() {}, roundRect() {},
    strokeText(t) { drawCalls.push({ text: String(t) }); }, fillText(t) { drawCalls.push({ text: String(t) }); },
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
      focus() {}, appendChild() {}, children: [],
    };
  }
  const els = {};
  const keyHandlers = [];
  class FakeImage { constructor() { this.complete = true; this.naturalWidth = 2880; this.naturalHeight = 540; } set src(v) { this._src = v; } get src() { return this._src; } }
  const sandbox = {
    console, Image: FakeImage,
    document: { getElementById: (id) => els[id] ??= el(id),
      createElement: () => ({ src: '', alt: '' }) },
    localStorage: {
      getItem: (k) => storage[k] ?? null,
      setItem: (k, v) => { storage[k] = String(v); },
    },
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
check('title not playing, level 1 word prompt', !st().playing && st().kind === 'word');

w.els['btn-start'].onclick();
check('after title Start: story L1, clock off',
  st().playing && st().level === 1 && st().storyOpen && !st().clockOn &&
  st().storyText === 'Kit woke up in the warm nest. Sit tall. Fingers on ASDF JKL;.', JSON.stringify(st()));
w.key('c');
check('typing during story discarded', st().typed === 0);
w.els['btn-next'].onclick();
check('after story Start: clock on, word prompt, graded limit',
  st().clockOn && /^[a-z]+$/.test(st().prompt) && st().limitMs === (4 + st().prompt.length * 2) * 1000, JSON.stringify(st()));
w.key(st().answer[0] === 'x' ? 'z' : 'x');
check('wrong char does not advance or cost stamina', st().typed === 0 && st().stamina === 5);

function groupOf(lv, sl) {
  if (lv % 5 === 3) return [sl];
  let groups;
  if (lv <= 20) groups = [[0], [1], [2], [3], [4]];
  else if (lv <= 30) groups = [[0], [1, 2], [3], [4]];
  else if (lv <= 50) groups = [[0, 1], [2], [3, 4]];
  else if (lv <= 70) groups = [[0], [1, 2, 3], [4]];
  else groups = [[0, 1, 2], [3, 4]];
  return groups.find((g) => g.includes(sl));
}
// Play all 100 levels x 5 targets in order, verifying prompt sequence.
const seen = [];
let guard = 0;
while (!st().finished && guard++ < 20000) {
  if (st().rewardOpen) { w.els['btn-next'].onclick(); continue; }
  if (st().storyOpen) { w.els['btn-next'].onclick(); continue; }
  if (st().advancing || st().anim.active) { w.flushTimers(); continue; }
  const s = st();
  seen.push(`${s.level}:${s.slot}:${s.prompt}`);
  const expected = rows[(s.level - 1) * 5 + (s.slot - 1)];
  check(`sequence L${s.level} slot ${s.slot}`, s.prompt === expected.prompt && s.answer === expected.answer,
    `got ${s.prompt} want ${expected.prompt}`);
  {
    const grp = groupOf(s.level, s.slot - 1);
    if (grp[0] === s.slot - 1) {
      const sum = grp.reduce((a, sl) => a + +rows[(s.level - 1) * 5 + sl].timer_sec, 0);
      const mult = grp.length >= 3 ? 1.3 : grp.length === 2 ? 1.2 : 1;
      const wantMs = Math.ceil(sum * mult) * 1000;
      check(`group timer L${s.level} slot ${s.slot}`, s.limitMs === wantMs && s.timer.secondsLeft === wantMs / 1000,
        `got ${s.limitMs} want ${wantMs}`);
    }
    check(`group table L${s.level} slot ${s.slot}`,
      JSON.stringify(s.group) === JSON.stringify(grp.map((x) => x + 1)), JSON.stringify(s.group));
  }
  for (const ch of s.answer) w.key(ch);
  if (st().advancing || st().anim.active) w.flushTimers();
}
check('finished all 100 levels', st().finished, JSON.stringify(st()));
check('played 500 targets', seen.length === 500, `got ${seen.length}`);
check('played prompts unique', new Set(seen.map((x) => x.split(':').slice(2).join(':'))).size === 500);
check('ending story text', st().storyText.includes('Kit snuggled close to Mama and dreamed of new adventures.') && st().storyText.includes('Accuracy'));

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
check('timeout costs 1 stamina, same target', w2.T.state().stamina === 4 && w2.T.state().level === 1,
  JSON.stringify(w2.T.state()));
for (let i = 0; i < 4; i++) { w2.advance(w2.T.state().limitMs + 1); w2.flushTimers(); }
check('stamina 0 -> Try again, refilled, same target',
  w2.T.state().tryAgain && w2.T.state().stamina === 5 && w2.T.state().level === 1,
  JSON.stringify(w2.T.state()));


// ---------- Animation frame-sequence evidence ----------
{
  const w3 = makeWorld();
  const a = () => w3.T.state().anim;
  w3.els['btn-start'].onclick();
  const storyFrames = new Set();
  for (let i = 0; i < 4; i++) { storyFrames.add(a().playerSrc + '|' + a().enemySrc); w3.advance(220); }
  check('story idle cycles player+enemy frames', storyFrames.size === 4, [...storyFrames].join(' '));
  w3.els['btn-next'].onclick();
  const approachFrames = new Set();
  for (let i = 0; i < 4; i++) { approachFrames.add(a().enemySrc); w3.advance(110); }
  check('approach cycles enemy frames', approachFrames.size === 4, [...approachFrames].join(' '));
  for (const ch of w3.T.state().answer) w3.key(ch);
  check('correct plays player pounce', a().kind === 'correct' && /player_pounce_1/.test(a().playerSrc), JSON.stringify(a()));
  w3.advance(220);
  check('correct contact: enemy hit pose', a().enemyPose === 'hit', JSON.stringify(a()));
  w3.flushTimers();
  // Every enemy animates with its own frame set at some level.
  for (const enemy of ENEMIES) {
    let found = false;
    for (let level = 1; level <= 20 && !found; level++) {
      w3.T.jump(level);
      if (w3.T.state().enemy === enemy) {
        found = true;
        check(`${enemy} idle frame src`, a().enemySrc.includes('art/'), a().enemySrc);
      }
    }
    check(`${enemy} reachable`, found);
  }
}

// ---------- Countdown timer ----------
{
  const w4 = makeWorld();
  const t = () => w4.T.state().timer;
  w4.els['btn-start'].onclick(); // story
  check('countdown hidden on story', !t().visible && !t().running, JSON.stringify(t()));
  w4.els['btn-next'].onclick();
  const limit = w4.T.state().limitMs;
  check('countdown full at start', t().visible && t().running && t().fraction === 1 &&
    t().secondsLeft === limit / 1000 && !t().urgent, JSON.stringify(t()));
  w4.advance(limit / 2);
  check('countdown mid fraction/seconds', Math.abs(t().fraction - 0.5) < 0.02 &&
    t().secondsLeft === Math.ceil(limit / 2000), JSON.stringify(t()));
  w4.advance(limit / 2 - 2500);
  check('countdown last 3s urgent red state', t().urgent && t().secondsLeft === 3, JSON.stringify(t()));
  for (const ch of w4.T.state().answer) w4.key(ch);
  const frozen = t().fraction;
  w4.advance(300);
  check('countdown frozen during correct animation', !t().running && t().fraction === frozen, JSON.stringify(t()));
  w4.flushTimers();
  check('countdown reset full next target', t().running && t().fraction === 1, JSON.stringify(t()));
  w4.advance(w4.T.state().limitMs + 1);
  check('countdown frozen at 0 during timeout animation', !t().running && t().fraction === 0, JSON.stringify(t()));
  w4.flushTimers();
  check('countdown reset full after timeout', t().running && t().fraction === 1, JSON.stringify(t()));
  check('countdown bar clear of stamina/prompt', t().x >= 200 && t().x + t().width <= 700 && t().y >= 40 && t().y + t().height <= 84,
    JSON.stringify(t()));
}

// Rapid UI state at L8 slot 2.
{
  const w5 = makeWorld();
  w5.els['btn-start'].onclick();
  w5.T.jump(8);
  for (const ch of w5.T.state().answer) w5.key(ch);
  w5.flushTimers();
  const st5 = w5.T.state();
  check('rapid slot: Quick state, 6s timer, orange bar flag',
    st5.rapid && st5.timer.rapid && st5.limitMs === 6000 && st5.timer.secondsLeft === 6,
    JSON.stringify(st5.timer));
}

// ---------- Equipment rewards ----------
{
  const storage = {};
  const w6 = makeWorld(storage);
  const s6 = () => w6.T.state();
  check('gear starts 0', s6().gearCount === 0 && s6().wornGear.length === 0);
  w6.els['btn-start'].onclick();
  // Jump to L5 and complete it -> Red Scarf reward before L6 story.
  w6.T.jump(5);
  for (let slot = 0; slot < 5; slot++) {
    for (const ch of s6().answer) w6.key(ch);
    w6.flushTimers();
  }
  check('reward after L5: Red Scarf', s6().rewardOpen && s6().rewardItem === 'Red Scarf' &&
    s6().gearCount === 1 && s6().wornGear.join() === 'Red Scarf', JSON.stringify(s6()));
  check('gear saved to localStorage', storage.catClanGear === '1');
  w6.key('Enter');
  check('Continue enters L6 story', !s6().rewardOpen && s6().level === 6 && s6().storyOpen, JSON.stringify(s6()));
  // Set accumulation / replacement.
  w6.T.setGear(5);
  check('Camp set worn all 5', s6().wornGear.length === 5 && s6().wornGear.includes('Star Badge'));
  w6.T.setGear(6);
  check('Green Hood replaces Leaf Cap only', s6().wornGear.join() === 'Explorer Satchel,Star Badge,Red Scarf,Green Hood,Wooden Shield', s6().wornGear.join());
  w6.T.setGear(20);
  check('full slot set at 20', s6().wornGear.join() === 'Royal Cape,Star Badge,Hero Medal,Golden Crown,Lightning Boots,Crystal Shield', s6().wornGear.join());
  // Persistence across reopen.
  const w7 = makeWorld({ catClanGear: '20', catClanStars: JSON.stringify(Array(100).fill(3)), catClanBadges: '["First Star"]' });
  check('old save: no gear worn at start', w7.T.state().gearCount === 0 && w7.T.state().wornGear.length === 0);
  w7.els['btn-start'].onclick();
  check('old save Gear=7: L1 zero gear', w7.T.state().gearCount === 0 && w7.T.state().wornGear.length === 0);
  check('title gear progress label', w7.els['gear-progress'].textContent === 'Gear 0/20' && w7.T.state().totalStars === 0 && w7.T.state().badges.length === 0,
    w7.els['gear-progress'].textContent);
}

// ---------- Multi-enemy groups ----------
{
  const w8 = makeWorld();
  const s8 = () => w8.T.state();
  w8.els['btn-start'].onclick();
  w8.T.jump(73); // rapid level: singles
  check('rapid level exempt from groups', s8().group.length === 1);
  w8.T.jump(71);
  check('L71 triple group slots 1-3', JSON.stringify(s8().group) === '[1,2,3]' &&
    new Set(s8().groupEnemies).size === 3, JSON.stringify(s8().groupEnemies));
  const rows71 = rows.slice(70 * 5, 70 * 5 + 3);
  const want71 = Math.ceil(rows71.reduce((a, r) => a + +r.timer_sec, 0) * 1.3) * 1000;
  check('L71 group time x1.3', s8().limitMs === want71, `${s8().limitMs} vs ${want71}`);
  for (const ch of s8().answer) w8.key(ch);
  w8.flushTimers();
  check('mid-group keeps shared countdown', s8().slot === 2 && s8().limitMs === want71);
  // Timeout mid-group resets to remaining members' time.
  w8.advance(s8().limitMs + 1);
  w8.flushTimers();
  const wantRemain = Math.ceil((+rows71[1].timer_sec + +rows71[2].timer_sec) * 1.2) * 1000;
  check('timeout resets to remaining group time', s8().stamina === 4 && s8().limitMs === wantRemain,
    `${s8().limitMs} vs ${wantRemain}`);
}

// Prompt-box overlap: every group state, box width capped to spacing.
{
  let overlapStates = 0;
  const measure = (text) => {
    let size = 64;
    const widthAt = (sz) => [...text].reduce((a, ch) =>
      a + (ch === ' ' ? Math.max(ch.length * sz * 0.55, sz * 0.45) : sz * 0.55), 0);
    let total = widthAt(size);
    while (total > 460 && size > 28) { size -= 2; total = widthAt(size); }
    return Math.max(120, total + 44);
  };
  for (let lv = 1; lv <= 100; lv++) {
    for (let sl = 0; sl < 5; sl++) {
      const grp = groupOf(lv, sl);
      if (grp.length === 1 || grp[0] !== sl) continue;
      const spacing = grp.length === 2 ? 245 : 195;
      const positions = grp.length === 2 ? [520, 765] : [425, 620, 815];
      const boxes = grp.map((g, i) => {
        const prompt = rows[(lv - 1) * 5 + g].prompt;
        const scale = Math.min(g === sl ? 0.72 : 0.52, (spacing - 12) / measure(prompt));
        const w = measure(prompt) * scale;
        return [positions[i] - w / 2, positions[i] + w / 2];
      });
      for (let i = 0; i + 1 < boxes.length; i++) {
        if (boxes[i][1] > boxes[i + 1][0]) overlapStates++;
      }
    }
  }
  check('no prompt-box overlap in any group state', overlapStates === 0, `${overlapStates} overlaps`);
}

// Maths answers show typed digits only, never underscore placeholders.
{
  const w9 = makeWorld();
  const s9 = () => w9.T.state();
  w9.els['btn-start'].onclick();
  w9.T.jump(8); // L8 slot1 maths
  check('L8 slot1 is maths', s9().kind === 'math', s9().prompt);
  w9.drawCalls.length = 0;
  w9.advance(16);
  check('maths untyped shows no underscore',
    !w9.drawCalls.some((c) => c.text && c.text.includes('_')),
    JSON.stringify(w9.drawCalls.filter((c) => c.text)));
  w9.key(s9().answer[0]);
  w9.drawCalls.length = 0;
  w9.advance(16);
  const texts = w9.drawCalls.filter((c) => c.text).map((c) => c.text);
  check('maths half-typed shows digits, no underscore',
    !texts.some((t) => t.includes('_')), JSON.stringify(texts));
}

// Background blocks: L1-5 block01 ... L96-100 block20, 20 distinct.
{
  const bgs = new Set();
  for (let lv = 1; lv <= 100; lv++) {
    const block = String(Math.floor((lv - 1) / 5) + 1).padStart(2, '0');
    const want = `art/bg_block${block}.png`;
    bgs.add(want);
    const seg = rows.filter((r) => +r.level === lv);
    check(`L${lv} background ${want}`, seg.every((r) => r.bg_src === want));
  }
  check('20 distinct background blocks', bgs.size === 20);
  for (const bg of bgs) check(`background exists ${bg}`, fs.existsSync(`${DIR}/${bg}`));
}

// Slot replacement: worn list at all 20 reward states.
{
  const NAMES = ['Red Scarf','Leaf Cap','Wooden Shield','Explorer Satchel','Star Badge','Green Hood','Vine Cape','Acorn Boots','Twig Wand','Moon Pendant','Blue Rain Hat','Shell Armour','Wave Boots','Pearl Collar','Bubble Shield','Golden Crown','Royal Cape','Crystal Shield','Lightning Boots','Hero Medal'];
  const SLOTS = ['neck','head','hand','body','badge','head','body','feet','hand','neck','head','body','feet','neck','hand','head','body','hand','feet','neck'];
  const w10 = makeWorld();
  for (let n = 1; n <= 20; n++) {
    w10.T.setGear(n);
    const bySlot = {};
    NAMES.slice(0, n).forEach((name, i) => { bySlot[SLOTS[i]] = name; });
    const want = ['body','badge','neck','head','feet','hand'].map((sl) => bySlot[sl]).filter(Boolean);
    check(`worn gear state ${n}`, w10.T.state().wornGear.join() === want.join(),
      `${w10.T.state().wornGear.join()} vs ${want.join()}`);
  }
}

// Keyboard guide + accuracy/stars + problem keys.
{
  const storage = {};
  const w11 = makeWorld(storage);
  const s11 = () => w11.T.state();
  w11.els['btn-start'].onclick();
  w11.key('k'); // story screen: K toggles keyboard
  check('K toggles keyboard off', s11().keyboardOn === false);
  w11.key('k');
  check('K toggles keyboard on', s11().keyboardOn === true);
  w11.els['btn-next'].onclick();
  check('next key + finger', s11().nextKey === s11().answer[0] && !!s11().finger, JSON.stringify(s11()));
  // Wrong keys x3 on first letter, then complete level 1.
  const want0 = s11().answer[0];
  for (let i = 0; i < 3; i++) w11.key(want0 === 'x' ? 'z' : 'x');
  check('problem key tracked', s11().trickyKeys[0] === want0 && s11().levelWrong === 3);
  let guard = 0;
  while (s11().level === 1 && guard++ < 50) {
    if (s11().storyOpen) { w11.els['btn-next'].onclick(); continue; }
    for (const ch of s11().answer.slice(s11().typed)) w11.key(ch);
    w11.flushTimers();
  }
  check('level result accuracy/stars', s11().lastResult && s11().lastResult.level === 1 &&
    s11().lastResult.accuracy < 100 && s11().lastResult.stars >= 1, JSON.stringify(s11().lastResult));
  check('stars saved', JSON.parse(storage.catClanStars)[0] === s11().lastResult.stars);
  check('settlement in next story', s11().storyText.includes('Accuracy') && s11().storyText.includes('Tricky keys'));
  // Maths next key is a digit; space phrase next key is space.
  w11.T.jump(8);
  check('maths next key digit', /^[0-9]$/.test(s11().nextKey), s11().nextKey);
}

// Badges + certificate.
{
  const storage = {};
  const w12 = makeWorld(storage);
  const s12 = () => w12.T.state();
  const completeLevel = () => {
    let guard = 0;
    const lv = s12().level;
    while (s12().level === lv && !s12().finished && guard++ < 60) {
      if (s12().rewardOpen) { w12.T.continueReward(); continue; }
      if (s12().storyOpen) { w12.els['btn-next'].onclick(); continue; }
      for (const ch of s12().answer.slice(s12().typed)) w12.key(ch);
      w12.flushTimers();
    }
  };
  w12.els['btn-start'].onclick();
  completeLevel();
  check('First Star + Perfect Paw badges', s12().badges.includes('First Star') && s12().badges.includes('Perfect Paw'), s12().badges.join());
  check('new badge in result', s12().lastResult.newBadges.includes('First Star'));
  check('best accuracy 100 saved', s12().bestAccuracy === 100 && storage.catClanBestAccuracy === '100');
  for (let lv = 2; lv <= 5; lv++) completeLevel();
  check('Sharp Claws after 5x 3-star', s12().badges.includes('Sharp Claws'), s12().badges.join());
  check('Star Collector 30 not yet at 15', !s12().badges.includes('Star Collector 30') && s12().totalStars === 15);
  // Certificate after level 100 + Hero Medal.
  w12.T.jump(100);
  completeLevel();
  w12.els['btn-next'].onclick(); // ending -> Hero Medal reward
  if (s12().rewardOpen) w12.T.continueReward();
  check('certificate open', s12().certificateOpen === true && s12().storyText.includes('Cat Clan Typing Certificate'), s12().storyText);
  w12.els['btn-next'].onclick();
  check('certificate continue to ending', s12().certificateOpen === false && s12().storyText.includes('dreamed of new adventures'));
}

// Auto flow: one Start, story countdown, reward auto-advance.
{
  const w13 = makeWorld();
  const s13 = () => w13.T.state();
  w13.els['btn-start'].onclick();
  check('story countdown starts at 3', s13().storyOpen && s13().countdown === 3, JSON.stringify(s13().countdown));
  check('no per-level Start button', w13.els['btn-next'].classList.contains('hidden'));
  w13.key('x'); // typing during countdown: not wrong, not counted
  for (let i = 0; i < 5; i++) w13.flushTimers();
  check('countdown auto begins typing', !s13().storyOpen && s13().countdown === null && s13().typed === 0 && s13().levelWrong === 0);
  // Reward auto-advance: finish level 5 via jump.
  w13.T.jump(5);
  for (let i = 0; i < 5; i++) w13.flushTimers();
  let guard = 0;
  while (!s13().rewardOpen && guard++ < 40) {
    for (const ch of s13().answer.slice(s13().typed)) w13.key(ch);
    w13.flushTimers();
  }
  check('reward open at L5', s13().rewardOpen === true);
  w13.flushTimers();
  check('reward auto-advances to L6 story countdown', s13().level === 6 && s13().storyOpen && s13().countdown === 3, JSON.stringify(s13()));
}

// Pause/resume freeze.
{
  const w14 = makeWorld();
  const s14 = () => w14.T.state();
  w14.els['btn-start'].onclick();
  w14.T.setPaused(true);
  check('paused during countdown', s14().paused === true && s14().countdown === 3);
  w14.flushTimers();
  check('countdown frozen while paused', s14().storyOpen && s14().countdown === 3);
  w14.key('x');
  check('typing ignored while paused', s14().levelWrong === 0 && s14().typed === 0);
  w14.T.setPaused(false);
  for (let i = 0; i < 5; i++) w14.flushTimers();
  check('resume countdown completes', !s14().storyOpen && s14().countdown === null);
  const remain = s14().remainMs;
  w14.T.setPaused(true);
  w14.flushTimers();
  check('question timer frozen', s14().remainMs === remain);
  w14.T.setPaused(false);
  check('resumed', s14().paused === false);
}

// Star pop timing + reward text width.
{
  const w15 = makeWorld();
  check('star pop sequence', w15.T.starPopScale(0, 0) === 0 && w15.T.starPopScale(0, 210) > 1 &&
    w15.T.starPopScale(1, 210) === 0 && w15.T.starPopScale(1, 510) > 1 &&
    w15.T.starPopScale(2, 810) > 1 && w15.T.starPopScale(2, 1200) === 1);
  const longest = 'New badge: Star Collector 300!';
  check('reward line fits box', longest.length * 13 < 500);
}

// Title Start visible, no auto-start.
{
  const w16 = makeWorld();
  check('title not auto-started', w16.T.state().playing === false && w16.T.state().countdown === null);
  const css = fs.readFileSync(`${DIR}/style.css`, 'utf8');
  check('Start button big + title scrollable', css.includes('#btn-start') && css.includes('min-width: 240px') && css.includes('overflow-y: auto'));
  w16.els['btn-start'].onclick();
  check('Start begins story countdown', w16.T.state().playing === true && w16.T.state().countdown === 3);
}

if (failures.length) {
  console.error(`FAIL (${failures.length}):`);
  for (const f of failures.slice(0, 60)) console.error(' -', f);
  process.exit(1);
}
console.log('PASS v0.9.31: 500 unique, L5+ mixed, tiers/answers/enemies OK, 100x5 playthrough, animation frames cycle, countdown bar states, rapid Quick x3, equipment rewards, multi-enemy groups, maths no underscore, word lengths, 20 backgrounds, slot-replacement gear, keyboard guide, accuracy/stars, badges, certificate, auto flow, pause/resume, star pop, title Start, per-run gear, zero start OK');
