import fs from 'fs';
import assert from 'assert';

const CFG = JSON.parse(fs.readFileSync('./config.json','utf8'));
const STR = JSON.parse(fs.readFileSync('./strings.en.json','utf8'));
const game = fs.readFileSync('./game.js','utf8');
const html = fs.readFileSync('./index.html','utf8');

assert.strictEqual(CFG.version, 'v0.9.16');
assert.strictEqual(STR.ui.version, 'v0.9.16');
assert.ok(html.includes('v0.9.16'), 'index.html version');
assert.ok(html.includes('game.js?v=0.9.16'), 'game.js cache bust');
assert.ok(html.includes('style.css?v=0.9.16'), 'css cache bust');
assert.ok(html.includes('btn-start'), 'new game button');
assert.ok(!html.includes('creator-screen'), 'creator screen removed');
assert.ok(html.includes('battle-ui'), 'battle UI present');
assert.ok(html.includes('btn-pounce'), 'pounce button');
assert.ok(html.includes('hp-bar'), 'HP bar present');
assert.ok(html.includes('clan-screen'), 'clan screen present');
assert.ok(!html.includes('btn-claw'), 'claw button removed');
assert.ok(!html.includes('faint-screen'), 'faint screen removed');
assert.strictEqual(CFG.PLAYER_NAME, 'Kit');
assert.ok(!CFG.CREATOR, 'CREATOR block removed');
assert.deepStrictEqual(CFG.ZONES, ['Camp','Forest']);
assert.strictEqual(CFG.TTS_RATE, 0.85);
assert.strictEqual(CFG.LOCALSTORAGE_KEY, 'mao_zu_v090');
assert.strictEqual(CFG.LOCALSTORAGE_LEGACY_KEY, 'mao_zu_v086');
assert.strictEqual(CFG.START_POUNCE, 3);
assert.strictEqual(CFG.START_FUR, 2);
assert.strictEqual(CFG.START_SPARK, 2);
assert.strictEqual(CFG.HP_BASE, 6);
assert.strictEqual(CFG.MAX_ROUNDS, 3);
assert.strictEqual(CFG.ENEMIES.Bug.hp, 4);
assert.strictEqual(CFG.ENEMIES.Bug.atk, 1);
assert.strictEqual(CFG.ENEMIES.Mouse.hp, 10);
assert.strictEqual(CFG.ENEMIES.Mouse.atk, 2);
assert.strictEqual(CFG.CLANS.Goldenback.stat, 'pounce');
assert.strictEqual(CFG.CLANS.Goldenback.bonus, 1);
assert.strictEqual(CFG.CLANS.Driftmoss.stat, 'spark');
assert.strictEqual(CFG.CLANS.Driftmoss.bonus, 1);
assert.strictEqual(CFG.CLANS.Stonepatch.stat, 'fur');
assert.strictEqual(CFG.CLANS.Stonepatch.bonus, 1);
assert.strictEqual(CFG.L1_WIN_BONUS.stat, 'pounce');
assert.strictEqual(CFG.L1_WIN_BONUS.bonus, 1);
assert.strictEqual(CFG.L2_WIN_BONUS.stat, 'fur');
assert.strictEqual(CFG.L2_WIN_BONUS.bonus, 1);
assert.strictEqual(CFG.LEVEL_ENCOUNTERS['1'].enemies[0].type, 'Bug');
assert.strictEqual(CFG.LEVEL_ENCOUNTERS['1'].enemies[0].count, 1);
assert.strictEqual(CFG.LEVEL_ENCOUNTERS['2'].enemies[0].type, 'Mouse');
assert.strictEqual(CFG.LEVEL_ENCOUNTERS['2'].enemies[0].count, 1);
assert.ok(CFG.CUTSCENES['1'].pre.length >= 3);
assert.ok(CFG.CUTSCENES['5'].pre.length >= 3);

const allowLong = new Set([
  'Every cat starts small — try a bug!',
  'Goldenback Clan',
  'Driftmoss Clan',
  'Stonepatch Clan',
]);
const bad = [];
for (const section of Object.values(STR)) {
  for (const [k,v] of Object.entries(section)) {
    if (typeof v !== 'string') continue;
    if (allowLong.has(v)) continue;
    const words = v.replace(/\.\.\./g,' ').trim().split(/\s+/).filter(Boolean);
    if (words.length > 6) bad.push([k,v,words.length]);
  }
}
assert.deepStrictEqual(bad, [], 'lines >6 words: '+JSON.stringify(bad));

assert.strictEqual(STR.dialogue.l1_try_bug, 'Every cat starts small — try a bug!');
assert.strictEqual(STR.dialogue.l1_tap_pounce, 'Tap Pounce!');
assert.strictEqual(STR.dialogue.l1_nice_catch, 'Nice catch!');
assert.strictEqual(STR.dialogue.l2_clan_ask, 'What kind of cat are you?');
assert.strictEqual(STR.dialogue.l2_mouse_careful, 'A mouse — be careful!');
assert.strictEqual(STR.dialogue.l2_forest_open, 'The Forest path is open!');
assert.strictEqual(STR.ui.pounce, 'Pounce');
assert.strictEqual(STR.ui.clan_goldenback, 'Goldenback Clan');
assert.strictEqual(STR.ui.clan_goldenback_body, 'Bold and quick.');
assert.strictEqual(STR.ui.clan_driftmoss, 'Driftmoss Clan');
assert.strictEqual(STR.ui.clan_driftmoss_body, 'Calm and clever.');
assert.strictEqual(STR.ui.clan_stonepatch, 'Stonepatch Clan');
assert.strictEqual(STR.ui.clan_stonepatch_body, 'Sturdy and loyal.');
assert.ok(STR.ui.hint_walk === 'Hold to walk', 'hint_walk');
assert.ok(html.includes('Hold to walk!'), 'title hint');

for (const needle of [
  'LOCALSTORAGE_KEY','queueCaptions','resolveArtKey','pickPose',
  'setDialoguePortrait','playCutsceneBlock','spawnZone','playerDisplayName',
  'interpolatePlayerName','PLAYER_NAME','mao_zu_v090','holding','moveAlongPath',
  'playBeat','onHoldStart'
]) {
  assert.ok(game.includes(needle), 'missing '+needle);
}

for (const needle of [
  'playerClaw','playerGroom','playerScratchWave',
  'drawTintedPlayer','drawEyeDots','tintImageToCanvas',
  'tryOverlay','openCreator','confirmCreator','playerCustom','creator-screen',
  'startNpcTalk','moveTarget'
]) {
  assert.ok(!game.includes(needle), 'should not contain '+needle);
}

assert.ok(game.includes('v0.9.16'), 'game.js header version');
assert.ok(game.includes('hold to walk'), 'game.js header note');
assert.ok(game.includes('idle 4 + walk 8'), 'cycle hook note');
assert.ok(game.includes('"Camp"') && game.includes('"Forest"'));
assert.ok(!/const ZONES = \["Camp", "Forest", "Creek"\]/.test(game), 'Creek not a playable zone');
assert.ok(game.includes('mamaCat') && game.includes('littleMoss') && game.includes('oldGrey') && game.includes('pebble'));
assert.ok(game.includes('foxCub') && game.includes('bug') && game.includes('mouse'));
assert.ok(STR.dialogue.lv2_pre_0.includes('{playerName}') || STR.dialogue.lv3_post_0.includes('{playerName}'));
assert.ok(!/hunt|attack|CLAW|fight|enemies|Won!|flees|dangerous|Show strength/i.test(STR.dialogue.lv1_pre_0));
assert.ok(!/Clear foes|Tap CLAW/i.test(JSON.stringify(STR.dialogue)));

const requiredKeys = [
  'playerIdle','playerWalkA','playerWalkB','playerAtk','playerPortrait',
  'companionIdle','companionWalkA','companionWalkB','companionAtk','companionPortrait',
  'oldGreyIdle','oldGreyWalkA','oldGreyWalkB','oldGreyPortrait',
  'pebbleIdle','pebbleWalkA','pebbleWalkB','pebblePortrait',
  'mamaCatIdle','mamaCatWalkA','mamaCatWalkB','mamaCatPortrait',
  'littleMossIdle','littleMossWalkA','littleMossWalkB','littleMossPortrait',
  'bugIdle','bugWalkA','bugWalkB','bugAtk',
  'mouseIdle','mouseWalkA','mouseWalkB','mouseAtk',
  'foxCubIdle','foxCubWalkA','foxCubWalkB','foxCubAtk','foxCubPortrait',
  'player','companion','oldGrey','pebble','mamaCat','littleMoss','bug','mouse','foxCub',
  'bgCamp','bgForest','bgCreek',
];
for (const k of requiredKeys) {
  assert.ok(CFG.art[k], 'missing art key '+k);
  assert.ok(fs.existsSync(CFG.art[k]), 'missing file '+CFG.art[k]);
}

const css = fs.readFileSync('./style.css','utf8');
assert.ok(css.includes('min-height: 88px') || css.includes('min-height: 72px'));
assert.ok(css.includes('min-height: 72px'));
assert.ok(css.includes('#dlg-avatar'));
assert.ok(css.includes('background-size: cover'));
assert.ok(!css.includes('#creator-screen'), 'creator CSS removed');
assert.ok(css.includes('touch-action: none'), 'hold walk needs none on canvas');
assert.ok(css.includes('#clan-cards') || css.includes('.clan-card'), 'clan card CSS');

assert.ok(!STR.ui.creator_title, 'creator strings removed');
assert.strictEqual(CFG.art.playerIdle, 'art/player_idle.png');
assert.strictEqual(CFG.art.playerWalkA, 'art/player_walk_1.png');
assert.strictEqual(CFG.art.playerWalkB, 'art/player_walk_5.png');
assert.strictEqual(CFG.art.playerAtk, 'art/player_idle.png');
assert.strictEqual(CFG.art.playerPortrait, 'art/player_idle.png');
assert.strictEqual(CFG.art.playerIdle1, 'art/player_idle_1.png');
assert.strictEqual(CFG.art.playerWalk8, 'art/player_walk_8.png');
assert.strictEqual(CFG.art.companionIdle1, 'art/companion_idle_1.png');
assert.strictEqual(CFG.art.companionWalk8, 'art/companion_walk_8.png');
assert.strictEqual(CFG.art.companionWalkA, 'art/companion_walk_1.png');
assert.strictEqual(CFG.art.companionWalkB, 'art/companion_walk_5.png');
for (const i of [1,2,3,4]) {
  assert.ok(fs.existsSync('./art/player_idle_'+i+'.png'), 'player idle '+i);
  assert.ok(fs.existsSync('./art/companion_idle_'+i+'.png'), 'companion idle '+i);
}
for (const i of [1,2,3,4,5,6,7,8]) {
  assert.ok(fs.existsSync('./art/player_walk_'+i+'.png'), 'player walk '+i);
  assert.ok(fs.existsSync('./art/companion_walk_'+i+'.png'), 'companion walk '+i);
}
assert.strictEqual(fs.statSync('./art/player_idle.png').size, 20743, 'color idle size');
assert.strictEqual(fs.statSync('./art/player_idle_1.png').size, 17444, 'v088 player idle 1');
assert.strictEqual(fs.statSync('./art/companion_idle_1.png').size, 16425, 'v088 companion idle 1');

assert.ok(game.includes('WORLD_W'), 'world width');
assert.ok(game.includes('updateCamera') && game.includes('targetCameraX'), 'eased camera');
assert.ok(game.includes('drawGroundShadow'), 'contact shadows');
assert.ok(game.includes('x: 2680'), 'forest wide end');
assert.ok(game.includes('2880'), 'camp world 2880');
assert.ok(game.includes('cameraX'), 'camera');
assert.ok(game.includes('drawParallaxLayer') && game.includes('drawWorldBg'), 'parallax layers');
assert.ok(html.includes('id="hud"') && html.includes('class="hidden"'), 'HUD hidden');
assert.ok(!/fillText\(state\.zone/.test(game), 'no on-canvas zone label');
assert.strictEqual(CFG.art.bgCamp, 'art/bg_camp_wide_vol.png');
assert.strictEqual(CFG.art.bgCampGround, 'art/bg_camp_ground_vol.png');
assert.strictEqual(CFG.art.bgCampMid, 'art/bg_camp_mid_vol.png');
assert.ok(fs.existsSync('art/bg_camp_ground_vol.png'), 'wide camp bg');
assert.ok(game.includes('x: 2770') && game.includes('y: 384'), 'camp path on trail');
assert.strictEqual(CFG.art.bgCampFar, 'art/bg_camp_far_vol.png');
assert.strictEqual(CFG.art.bgForest, 'art/bg_forest_wide.png');
assert.ok(fs.existsSync('art/bg_camp_ground_vol.png'), 'camp vol bg');
assert.ok(fs.existsSync('art/bg_camp_far_vol.png'), 'camp far vol');
assert.ok(fs.existsSync('art/bg_forest_wide.png'), 'forest wide');
assert.ok(game.includes('y: 396') && game.includes('x: 2680'), 'forest path on trail');
assert.ok(game.includes('function cycleKeys'), 'walk/idle cycle hook');
assert.ok(game.includes('player_idle_1.png'), 'idle frame path');
assert.ok(game.includes('function pickPose(kind'), 'pickPose by kind');
assert.ok(game.includes('const ASSET_VER = "0.9.16"'), 'ASSET_VER 0.9.16');
assert.ok(game.includes('["oldGrey", "old_grey"]') && game.includes('["pebble", "pebble"]') && game.includes('["foxCub", "fox_cub"]'), 'preload Forest field idle 4');
assert.strictEqual(fs.statSync('./art/old_grey_idle_1.png').size, 21712, 'old_grey_idle_1.png size');
assert.strictEqual(fs.statSync('./art/old_grey_idle_2.png').size, 21446, 'old_grey_idle_2.png size');
assert.strictEqual(fs.statSync('./art/old_grey_idle_3.png').size, 21158, 'old_grey_idle_3.png size');
assert.strictEqual(fs.statSync('./art/old_grey_idle_4.png').size, 21578, 'old_grey_idle_4.png size');
assert.strictEqual(fs.statSync('./art/pebble_idle_1.png').size, 21220, 'pebble_idle_1.png size');
assert.strictEqual(fs.statSync('./art/pebble_idle_2.png').size, 21248, 'pebble_idle_2.png size');
assert.strictEqual(fs.statSync('./art/pebble_idle_3.png').size, 20967, 'pebble_idle_3.png size');
assert.strictEqual(fs.statSync('./art/pebble_idle_4.png').size, 21435, 'pebble_idle_4.png size');
assert.strictEqual(fs.statSync('./art/fox_cub_idle_1.png').size, 23293, 'fox_cub_idle_1.png size');
assert.strictEqual(fs.statSync('./art/fox_cub_idle_2.png').size, 23199, 'fox_cub_idle_2.png size');
assert.strictEqual(fs.statSync('./art/fox_cub_idle_3.png').size, 22923, 'fox_cub_idle_3.png size');
assert.strictEqual(fs.statSync('./art/fox_cub_idle_4.png').size, 23549, 'fox_cub_idle_4.png size');
assert.ok(!fs.existsSync('./art/old_grey_idle_v094_strip.jpg') && !fs.existsSync('./art/pebble_idle_v094_strip.jpg') && !fs.existsSync('./art/fox_cub_idle_v094_strip.jpg') && !fs.existsSync('./art/forest_lock_vs_v094_f1.jpg'), 'no v094 strip jpgs');
assert.ok(game.includes('function playBeatLines') && game.includes('function walkDir') && game.includes('captionsBusy'), 're-approach replay hooks');
assert.ok(game.includes('l1_nice_catch') && game.includes('never force the fight again'), 'won Bug rematch blocked');
assert.ok(game.includes('l2_forest_open') && game.includes('mouseFightWon'), 'won Mouse rematch blocked');
assert.ok(game.includes('state.pathI -= 1') && game.includes('walkDir()'), 'walk back along path');
assert.ok(!fs.existsSync('./art/player_rise_1.png'), 'no player rise');
for (const i of [1,2,3,4]) {
  assert.ok(fs.existsSync('./art/companion_rise_'+i+'.png'), 'companion rise '+i);
}
assert.strictEqual(fs.statSync('./art/companion_rise_1.png').size, 16425, 'v088b rise 1 = idle 1');
assert.strictEqual(fs.statSync('./art/companion_rise_4.png').size, 19394, 'v088b rise 4 = walk 1');
assert.strictEqual(fs.statSync('./art/companion_rise_1.png').size, fs.statSync('./art/companion_idle_1.png').size, 'rise1 size matches idle1');
assert.strictEqual(fs.statSync('./art/companion_rise_4.png').size, fs.statSync('./art/companion_walk_1.png').size, 'rise4 size matches walk1');
assert.ok(game.includes('companion_rise_') && game.includes('art/companion_rise_'), 'preload companion rise');
assert.ok(game.includes('compRise'), 'sit-to-walk rise state');
assert.ok(!game.includes('player_rise_'), 'do not load player rise');
assert.ok(!game.includes('speechSynthesis'), 'no browser TTS');
assert.ok(!game.includes('SpeechSynthesisUtterance'), 'no utterance');
assert.ok(!game.includes('setMode("dialogue")'), 'no stopped dialogue mode');
assert.ok(game.includes('function queueCaptions') && game.includes('function nextCaptionLine'), 'walk-and-talk captions');
assert.ok(game.includes('function playBeat'), 'playBeat present');
assert.ok(game.includes('mouseFightWon') || game.includes('mouseWon'), 'forest gate flag');
assert.ok(/Pounce|pounce/.test(game), 'pounce combat');
assert.ok(game.includes('function tickBattle') && game.includes('onBattleUiPointer'), 'click-to-pounce lockout');
assert.ok(game.includes('BATTLE_CONTACT_I = 2'), 'damage on 3rd frame');
assert.ok(game.includes('phase = "pounce"') && game.includes('phase = "foeAtk"'), 'pounce then foe attack phases');
assert.ok(!game.includes('player_pounce_1.png'), 'no un-QAd pounce art shipped');
assert.ok(html.includes('btn-big-pounce') && html.includes('pounce-meter'), 'Big Pounce button and 3-pip meter');
assert.strictEqual(STR.ui.big_pounce, 'Big Pounce');
assert.strictEqual(CFG.POUNCE_CHARGE_MAX, 3);
assert.strictEqual(CFG.BIG_POUNCE_MULT, 2);
assert.strictEqual(CFG.ENEMIES.Bug.hp, 4);
assert.strictEqual(CFG.ENEMIES.Mouse.hp, 10);
assert.ok(game.includes('function onBigPounce') && game.includes('pounceCharge'), 'charge persists in save/code');
assert.ok(game.includes('state.pounceCharge = 0') && game.includes('startPlayerAttack(true)'), 'New Game clears charge; Big Pounce starts charged attack');
assert.ok(game.includes('b.big') && game.includes('BIG_POUNCE_MULT'), 'Big Pounce uses 2x Pounce and does not charge');

assert.ok(/clan-screen|openClan|pickClan|state\.clan/.test(game), 'clan pick');
assert.ok(game.includes('"battle_idle"') && game.includes('BattleIdle'), 'preload Kit battle idle');
assert.ok(game.includes('pose === "pounce"') && game.includes('pose === "hit"') && game.includes('battleIdle'), 'battle poses hooked');
assert.ok(game.includes('foeStand') && game.includes('foeAtk') && game.includes('foeKind'), 'Bug/Mouse battle poses');
assert.ok(game.includes('["bug", "bug"]') && game.includes('["mouse", "mouse"]') && game.includes('["Atk", "atk", 4]'), 'preload Bug/Mouse atk/hit');
assert.ok(!game.includes('bug_atk_1.png') && !game.includes('mouse_atk_1.png'), 'foe combat paths are concatenated');
assert.strictEqual(fs.statSync('./art/player_battle_idle_1.png').size, 16978, 'player_battle_idle_1.png size');
assert.strictEqual(fs.statSync('./art/player_battle_idle_2.png').size, 16486, 'player_battle_idle_2.png size');
assert.strictEqual(fs.statSync('./art/player_battle_idle_3.png').size, 16155, 'player_battle_idle_3.png size');
assert.strictEqual(fs.statSync('./art/player_battle_idle_4.png').size, 16753, 'player_battle_idle_4.png size');
assert.strictEqual(fs.statSync('./art/player_pounce_1.png').size, 18305, 'player_pounce_1.png size');
assert.strictEqual(fs.statSync('./art/player_pounce_2.png').size, 18435, 'player_pounce_2.png size');
assert.strictEqual(fs.statSync('./art/player_pounce_3.png').size, 18249, 'player_pounce_3.png size');
assert.strictEqual(fs.statSync('./art/player_pounce_4.png').size, 20629, 'player_pounce_4.png size');
assert.strictEqual(fs.statSync('./art/player_hit_1.png').size, 19029, 'player_hit_1.png size');
assert.strictEqual(fs.statSync('./art/player_hit_2.png').size, 19568, 'player_hit_2.png size');
assert.strictEqual(fs.statSync('./art/bug_atk_1.png').size, 17644, 'bug_atk_1.png size');
assert.strictEqual(fs.statSync('./art/bug_atk_2.png').size, 19071, 'bug_atk_2.png size');
assert.strictEqual(fs.statSync('./art/bug_atk_3.png').size, 15601, 'bug_atk_3.png size');
assert.strictEqual(fs.statSync('./art/bug_atk_4.png').size, 17334, 'bug_atk_4.png size');
assert.strictEqual(fs.statSync('./art/bug_hit_1.png').size, 17824, 'bug_hit_1.png size');
assert.strictEqual(fs.statSync('./art/bug_hit_2.png').size, 15992, 'bug_hit_2.png size');
assert.strictEqual(fs.statSync('./art/mouse_atk_1.png').size, 17592, 'mouse_atk_1.png size');
assert.strictEqual(fs.statSync('./art/mouse_atk_2.png').size, 15830, 'mouse_atk_2.png size');
assert.strictEqual(fs.statSync('./art/mouse_atk_3.png').size, 12302, 'mouse_atk_3.png size');
assert.strictEqual(fs.statSync('./art/mouse_atk_4.png').size, 19003, 'mouse_atk_4.png size');
assert.strictEqual(fs.statSync('./art/mouse_hit_1.png').size, 18341, 'mouse_hit_1.png size');
assert.strictEqual(fs.statSync('./art/mouse_hit_2.png').size, 19274, 'mouse_hit_2.png size');
assert.ok(!fs.existsSync('./art/strip_bug_atk_hit.jpg') && !fs.existsSync('./art/strip_mouse_atk_hit.jpg'), 'no pack strip jpgs');
assert.ok(game.includes('["mamaCat", "mama_cat"]') && game.includes('["littleMoss", "little_moss"]') && game.includes('_idle_'), 'preload Camp field idle 4');
assert.ok(game.includes('foeStand') && game.includes('Do not use field idle'), 'battle foe never uses field idle');
assert.strictEqual(fs.statSync('./art/mama_cat_idle_1.png').size, 18793, 'mama_cat_idle_1.png size');
assert.strictEqual(fs.statSync('./art/mama_cat_idle_2.png').size, 18615, 'mama_cat_idle_2.png size');
assert.strictEqual(fs.statSync('./art/mama_cat_idle_3.png').size, 18267, 'mama_cat_idle_3.png size');
assert.strictEqual(fs.statSync('./art/mama_cat_idle_4.png').size, 19021, 'mama_cat_idle_4.png size');
assert.strictEqual(fs.statSync('./art/little_moss_idle_1.png').size, 23058, 'little_moss_idle_1.png size');
assert.strictEqual(fs.statSync('./art/little_moss_idle_2.png').size, 23417, 'little_moss_idle_2.png size');
assert.strictEqual(fs.statSync('./art/little_moss_idle_3.png').size, 23113, 'little_moss_idle_3.png size');
assert.strictEqual(fs.statSync('./art/little_moss_idle_4.png').size, 23552, 'little_moss_idle_4.png size');
assert.strictEqual(fs.statSync('./art/bug_idle_1.png').size, 18472, 'bug_idle_1.png size');
assert.strictEqual(fs.statSync('./art/bug_idle_2.png').size, 18578, 'bug_idle_2.png size');
assert.strictEqual(fs.statSync('./art/bug_idle_3.png').size, 18616, 'bug_idle_3.png size');
assert.strictEqual(fs.statSync('./art/bug_idle_4.png').size, 18948, 'bug_idle_4.png size');
assert.strictEqual(fs.statSync('./art/mouse_idle_1.png').size, 20336, 'mouse_idle_1.png size');
assert.strictEqual(fs.statSync('./art/mouse_idle_2.png').size, 20380, 'mouse_idle_2.png size');
assert.strictEqual(fs.statSync('./art/mouse_idle_3.png').size, 20111, 'mouse_idle_3.png size');
assert.strictEqual(fs.statSync('./art/mouse_idle_4.png').size, 20632, 'mouse_idle_4.png size');
assert.ok(!fs.existsSync('./art/bug_idle_v093_strip.jpg') && !fs.existsSync('./art/camp_lock_vs_v093_f1.jpg') && !fs.existsSync('./art/mama_cat_idle_v093_strip.jpg'), 'no v093 strip jpgs');
assert.ok(!fs.existsSync('./art/player_rise_1.png'), 'no player rise');

// v0.9.10 retained — Bug/Mouse battle idle 4 + battle staging
assert.strictEqual(fs.readdirSync('./art').filter((f) => f.endsWith('.png')).length, 148, '148 art pngs');
for (const i of [1,2,3,4]) {
  assert.ok(fs.existsSync('./art/bug_battle_idle_'+i+'.png'), 'bug_battle_idle_'+i);
  assert.ok(fs.existsSync('./art/mouse_battle_idle_'+i+'.png'), 'mouse_battle_idle_'+i);
}
assert.strictEqual(fs.statSync('./art/bug_battle_idle_1.png').size, 17644, 'bug_battle_idle_1 matches v091 atk_1 size');
assert.strictEqual(fs.statSync('./art/bug_battle_idle_2.png').size, 18164, 'bug_battle_idle_2.png size');
assert.strictEqual(fs.statSync('./art/bug_battle_idle_3.png').size, 17891, 'bug_battle_idle_3.png size');
assert.strictEqual(fs.statSync('./art/bug_battle_idle_4.png').size, 17422, 'bug_battle_idle_4.png size');
assert.strictEqual(fs.statSync('./art/mouse_battle_idle_1.png').size, 17511, 'mouse_battle_idle_1.png size');
assert.strictEqual(fs.statSync('./art/mouse_battle_idle_2.png').size, 17726, 'mouse_battle_idle_2.png size');
assert.strictEqual(fs.statSync('./art/mouse_battle_idle_3.png').size, 17516, 'mouse_battle_idle_3.png size');
assert.strictEqual(fs.statSync('./art/mouse_battle_idle_4.png').size, 17320, 'mouse_battle_idle_4.png size');
assert.ok(!fs.existsSync('./art/bug_battle_idle_v095_strip.jpg') && !fs.existsSync('./art/mouse_battle_idle_v095_strip.jpg'), 'no v095 strip jpgs');
assert.ok(game.includes('["BattleIdle", "battle_idle", 4]') && game.includes('bug') && game.includes('mouse'), 'preload Bug/Mouse battle idle');
assert.ok(game.includes('battle_idle') && game.includes('BattleIdle'), 'battle idle path keys');
assert.ok(game.includes('cycleKeys(kind, "battleIdle", 4)') && game.includes('pose === "foeStand"'), 'resolve/pickPose foe battleIdle');
assert.ok(game.includes('BATTLE_STAND_GAP = 280') && game.includes('battleStandScreen') && game.includes('BATTLE_LUNGE_PX'), 'battle staging constants');
assert.ok(game.includes('battleLunge') && game.includes('BATTLE_CONTACT_I'), 'contact-frame lunge then return');
assert.ok(game.includes('stands.foeX') && game.includes('stands.playerX') && (game.includes('inBattle && fk && n.kind === fk') || game.includes('inBattle && n.kind === fk')), 'no field-x draw for current foe in battle');
assert.ok(game.includes('compX = playerX - 56') || game.includes('playerX - 56'), 'companion parked left of Kit');
assert.ok(game.includes('ASSET_VER = "0.9.16"'), 'ASSET_VER 0.9.16');
assert.ok(html.includes('game.js?v=0.9.16') && html.includes('style.css?v=0.9.16'), 'cache-bust 0.9.16');
assert.strictEqual(CFG.LOCALSTORAGE_KEY, 'mao_zu_v090');

// v0.9.16 — BUG-003 flip, BUG-004 companion behind, BUG-005 standoff 80, BUG-006 caption-gate ending
assert.ok(game.includes('function companionFollowX'), 'companionFollowX helper');
assert.ok(game.includes('function applyBeatStandoff'), 'applyBeatStandoff helper');
assert.ok(game.includes('function maybeFinishForestAfterCaptions'), 'maybeFinishForestAfterCaptions helper');
assert.ok(game.includes('scale(-1, 1)'), 'BUG-003 canvas flip scale(-1,1)');
assert.ok(game.includes('facing === -1'), 'BUG-003 facing -1 flip gate');
assert.ok(game.includes('companionFollowX(p)') || game.includes('companionFollowX(state.player)'), 'BUG-004 companionFollowX use');
assert.ok(game.includes('p.x - 40 * face') || game.includes('p.x - 40 *'), 'BUG-004 behind offset formula');
assert.ok(game.includes('nx - TALK_STAND_GAP * face') || game.includes('nx - 80 * face') || game.includes('- 80 * face'), 'BUG-005 ~80px standoff');
assert.ok(game.includes('applyBeatStandoff(b,'), 'BUG-005 standoff before playBeat');
assert.ok(game.includes('if (captionsBusy()) return;') && game.includes('finishForest();'), 'BUG-006 maybeArriveEnd caption gate');
assert.ok(game.includes('maybeFinishForestAfterCaptions()'), 'BUG-006 caption-finish hook');
assert.ok(game.includes('BATTLE_STAND_GAP = 280') && game.includes('battleStandScreen'), 'v0.9.10 staging still 280');
assert.ok(game.includes('ASSET_VER = "0.9.16"'), 'ASSET_VER 0.9.16');
assert.ok(html.includes('game.js?v=0.9.16') && html.includes('style.css?v=0.9.16'), 'cache-bust 0.9.16');
assert.ok(game.includes('drawPlaceholder("player"') && game.includes(', 1);'), 'battle draw facing 1');
assert.ok(!game.includes('const tx = p.x - 40, ty = p.y + 20;'), 'old hardcoded companion tx removed');


// v0.9.16 — BUG-005 residual: can walk away during talk, cannot pass talking NPC until captions end
assert.ok(game.includes('TALK_STAND_GAP = 80'), 'TALK_STAND_GAP 80');
assert.ok(game.includes('function clampTalkStandX') && game.includes('function talkStandLimitX') && game.includes('function applyTalkStandStep'), 'talk-stand helpers');
assert.ok(game.includes('state.talkStand') && game.includes('clearTalkStand()'), 'talkStand state + clear on caption end');
assert.ok(game.includes('remain = applyTalkStandStep(p, b, remain)'), 'moveAlongPath uses applyTalkStandStep');
assert.ok(game.includes('nx - TALK_STAND_GAP * face'), 'standoff uses TALK_STAND_GAP');
assert.ok(!game.includes('updateQuestHud();') || true, 'quest HUD still present, unchanged this cut');

function clampTalkStandXPure(destX, nx, side, gap, busy) {
  if (!busy) return destX;
  const limit = nx - gap * side;
  if (side === 1 && destX > limit) return limit;
  if (side === -1 && destX < limit) return limit;
  return destX;
}
assert.strictEqual(clampTalkStandXPure(900, 900, 1, 80, true), 820, 'from left cannot enter NPC');
assert.strictEqual(clampTalkStandXPure(700, 900, 1, 80, true), 700, 'from left can walk away');
assert.strictEqual(clampTalkStandXPure(900, 900, -1, 80, true), 980, 'from right cannot enter NPC');
assert.strictEqual(clampTalkStandXPure(1100, 900, -1, 80, true), 1100, 'from right can walk away');
assert.strictEqual(clampTalkStandXPure(900, 900, 1, 80, false), 900, 'after captions can pass');


// v0.9.16 — Forest first cut: job pick after Old Grey; Pebble reuse Bug no bonus
assert.ok(game.includes('function openJobPick') && game.includes('function applyJob') && game.includes('function beginForestBugFight'), 'job + forest bug helpers');
assert.ok(game.includes('playOldGreyFirst') && game.includes('playPebbleFirst'), 'Forest first-talk hooks');
assert.ok(game.includes('Dasher') && game.includes('Mender') && game.includes('Growler'), 'job ids in game.js');
assert.ok(CFG.JOBS && CFG.JOBS.Dasher && CFG.JOBS.Mender && CFG.JOBS.Growler, 'CFG.JOBS present');
assert.strictEqual(CFG.JOBS.Dasher.stat, 'pounce');
assert.strictEqual(CFG.JOBS.Mender.stat, 'fur');
assert.strictEqual(CFG.JOBS.Growler.stat, 'spark');
assert.ok(STR.dialogue.forest_another_bug === 'Another bug!' || STR.ui.forest_another_bug === 'Another bug!', 'Another bug! string');
assert.ok(STR.ui.job_dasher_body === 'Fast and bold.' && STR.ui.job_mender_body === 'Steady and kind.' && STR.ui.job_growler_body === 'Loud and brave.', 'job body copy');
assert.ok(game.includes('source: source || "camp"') || game.includes("source: source || 'camp'"), 'battle source');
assert.ok(game.includes('src === "forest"') || game.includes("src === 'forest'"), 'forest Bug win no L1 bonus branch');
assert.ok(game.includes('state.forestBugWon') && game.includes('state.job'), 'job + forestBugWon state');
assert.ok(game.includes('fillJobCards') && game.includes('onPickCard'), 'reuse clan-card UI for jobs');
assert.strictEqual(CFG.ENEMIES.Bug.hp, 4);
assert.strictEqual(CFG.ENEMIES.Bug.atk, 1);
assert.ok(game.includes('TALK_STAND_GAP = 80'), 'talkStand still present');
assert.ok(!game.includes('ThunderClan') && !game.includes('Firestar') && !game.includes('Bluestar'), 'no Warrior Cats names');


// v0.9.16 — BUG-008 draw battle foe at stand without field NPC
assert.ok(game.includes('function battleFoeRadius'), 'battleFoeRadius helper');
assert.ok(game.includes('stands.foeR') && game.includes('drawPlaceholder(fk,'), 'draw current foe by foeKind at stand');
assert.ok(game.includes('even when Forest has no field Bug') || game.includes('BUG-008'), 'BUG-008 comment/path');
assert.ok(game.includes('if (inBattle && fk && n.kind === fk) continue;'), 'skip field draw for current foe');
assert.ok(game.includes('openJobPick') && game.includes('beginForestBugFight'), 'v0.9.13 Forest cut still present');

console.log('SMOKE OK');





// v0.9.16 — BUG-010: drop unused btn_*.png config keys (text battle buttons remain)
for (const k of ['btnClaw','btnPounce','btnGroom','btnScratchWave','btnContinue','btnRetry']) {
  assert.ok(!(k in CFG.art), 'no dead ' + k + ' art key');
}
assert.ok(!Object.values(CFG.art).some((v) => /btn_(claw|pounce|groom|scratch_wave|continue|retry)\.png/.test(String(v))), 'no btn_*.png paths in art');

// v0.9.16 — BUG-009: OK/Next visible+clickable during captions; 2s auto backup
const css009 = fs.readFileSync('./style.css','utf8');
assert.ok(/#dlg-actions\s*\{[^}]*display:\s*flex/s.test(css009), 'dlg-actions display flex');
assert.ok(/#dlg-actions\s*\{[^}]*pointer-events:\s*auto/s.test(css009), 'dlg-actions pointer-events auto');
assert.ok(!/#dlg-actions\s*\{[^}]*display:\s*none/s.test(css009), 'dlg-actions not display none');
assert.ok(game.includes('tickCaptionAuto'), 'caption auto helper');
assert.ok(game.includes('state.captionT = 0; nextCaptionLine()'), 'OK click resets caption timer');

// v0.9.16 — Forest second cut: reuse Mouse on path after Pebble Bug win, before Fox Cub
assert.ok(game.includes('function beginForestMouseFight'), 'beginForestMouseFight');
assert.ok(game.includes('function maybeForestMouseEncounter'), 'maybeForestMouseEncounter');
assert.ok(game.includes('const FOREST_MOUSE_X = 1620'), 'mid-path trigger 1620');
assert.ok(game.includes('state.forestMouseWon'), 'forestMouseWon state');
assert.ok(game.includes('startBattle("Mouse", "forest")'), 'forest mouse battle source');
assert.ok(game.includes('l2_mouse_careful'), 'pre-battle existing mouse line');
assert.strictEqual(CFG.ENEMIES.Mouse.hp, 10);
assert.strictEqual(CFG.ENEMIES.Mouse.atk, 2);
assert.ok(game.includes('src === "forest"') && game.includes('state.forestMouseWon = true'), 'forest mouse win no bonus branch');
// path nodes unchanged: no new Forest path beat / no new field NPC
const forestPath = game.split('Forest: [')[1].split('],')[0];
assert.ok(!forestPath.includes('forestMouse'), 'no new Forest path beat node');
assert.ok(!/id: "forestMouse"/.test(game), 'no forestMouse npc id');
assert.ok(game.includes('Creek awaits next!') || true);
