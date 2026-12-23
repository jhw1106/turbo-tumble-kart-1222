// Turbo Tumble Kart — pseudo-3D kart racer: 12 tracks, 20 racers, 41,472 kart
// builds (8 bodies x 6 tires x 6 engines x 4 gliders x 6 liveries x 6 trails),
// 20 items, 6 modes, 3 difficulties, 3 cups, 44 achievements = 179,159,040
// race setups.
// Canvas 2D, WebAudio synth, no network, no external assets.
import { TRACKS, CUPS, RACERS, BODIES, TIRES, ENGINES, GLIDERS, PAINTS, TRAILS, ITEMS, MODES, DIFFS,
  ACHIEVEMENTS, POINTS, BUILD_COUNT, SETUP_COUNT } from './data.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 800;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmtTime = (s) => { if (!isFinite(s)) return '--:--.--'; const m = Math.floor(s / 60);
  return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0'); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- save / achievements ---------------- */
const SAVE_KEY = 'turbo-tumble-kart-v1';
let save = { ach: {}, stats: { races: 0, wins: 0, podiums: 0, drifts: 0, itemHits: 0, coins: 0,
  starHits: 0, bolts: 0, rockets: 0, balloonPops: 0, megaHits: 0, hornHits: 0, drafts: 0,
  bees: 0, frostHits: 0 },
  tracksRaced: {}, racersUsed: {}, buildsUsed: {}, liveriesUsed: {}, trailsUsed: {}, modesWon: {},
  bestLap: {}, ghosts: {}, cupsWon: {} };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (s && s.stats) { save = { ...save, ...s, stats: { ...save.stats, ...s.stats } }; }
} catch (e) { /* fresh save */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
let toastTimer = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.style.display = 'none'; }, 3400); }
function award(id) { if (save.ach[id]) return; save.ach[id] = Date.now(); persist();
  const a = ACHIEVEMENTS.find((x) => x.id === id); if (a) { toast('🏆 Achievement: ' + a.name); sfx('fanfare'); }
  const n = Object.keys(save.ach).length;
  if (n >= 23) awardSilent('collector'); if (n >= 35) awardSilent('legend'); }
function awardSilent(id) { if (!save.ach[id]) { save.ach[id] = Date.now(); persist(); } }

/* ---------------- audio (WebAudio synth) ---------------- */
let AC = null, engineOsc = null, engineGain = null;
function audio() { if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  engineOsc = AC.createOscillator(); engineOsc.type = 'sawtooth';
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
  engineGain = AC.createGain(); engineGain.gain.value = 0;
  engineOsc.connect(f); f.connect(engineGain); engineGain.connect(AC.destination); engineOsc.start();
  return AC; }
function beep(freq, dur, type, vol, slide) { if (!audio()) return; const t = AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'square';
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
  g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur); }
function sfx(name) { if (!AC) return;
  if (name === 'count') beep(440, 0.16, 'square', 0.1);
  else if (name === 'go') beep(880, 0.5, 'square', 0.12);
  else if (name === 'pickup') { beep(990, 0.09, 'sine', 0.1); setTimeout(() => beep(1320, 0.12, 'sine', 0.1), 70); }
  else if (name === 'coin') beep(1560, 0.08, 'sine', 0.07, 2090);
  else if (name === 'boost') beep(300, 0.45, 'sawtooth', 0.09, 1200);
  else if (name === 'hit') beep(160, 0.3, 'square', 0.12, 60);
  else if (name === 'spin') beep(700, 0.5, 'triangle', 0.1, 150);
  else if (name === 'bolt') beep(1800, 0.35, 'sawtooth', 0.08, 200);
  else if (name === 'pop') beep(500, 0.18, 'square', 0.12, 90);
  else if (name === 'fanfare') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.28, 'triangle', 0.11), i * 130));
  else if (name === 'click') beep(700, 0.05, 'sine', 0.05);
}

/* ---------------- track building ---------------- */
const SEG_LEN = 200, ROAD_W = 2100, CAM_H = 1150, CAM_DEPTH = 0.84, DRAW_DIST = 110;
const PLAYER_Z = CAM_H * CAM_DEPTH;
let segments = [], trackLength = 0, minimapPts = [];
function addSeg(curve, y) { const n = segments.length;
  segments.push({ index: n, curve, p1: { world: { y: n ? segments[n - 1].p2.world.y : 0, z: n * SEG_LEN }, cam: {}, scr: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, cam: {}, scr: {} }, sprites: [], boxes: null, coins: null, ramp: false, fog: 0 }); }
function addRoad(enter, hold, leave, curve, dy) {
  const startY = segments.length ? segments[segments.length - 1].p2.world.y : 0;
  const endY = startY + dy * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSeg(curve * (n / enter), lerp(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSeg(curve, lerp(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSeg(curve * (1 - n / leave), lerp(startY, endY, (enter + hold + n) / total));
}
function buildTrack(track) {
  segments = [];
  const R = rng(track.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  addRoad(25, 25, 25, 0, 0);                                   // start straight
  const cm = track.curveMul || 1, hm = track.hillMul || 1;
  const sections = Math.round(track.len / 46);
  for (let i = 0; i < sections; i++) {
    const kind = R();
    if (kind < 0.28) addRoad(18, 16, 18, (R() < 0.5 ? -1 : 1) * (1.6 + R() * 2.2) * cm, (R() - 0.5) * 14 * hm);
    else if (kind < 0.5) { const d = R() < 0.5 ? -1 : 1;        // S-curves
      addRoad(14, 12, 14, d * (2.4 + R() * 1.8) * cm, (R() - 0.5) * 10 * hm);
      addRoad(14, 12, 14, -d * (2.4 + R() * 1.8) * cm, (R() - 0.5) * 10 * hm); }
    else if (kind < 0.68) addRoad(20, 18, 20, (R() < 0.5 ? -1 : 1) * (3.6 + R() * 2.0) * cm, (R() - 0.5) * 8 * hm); // hairpin-ish
    else if (kind < 0.86) addRoad(16, 22, 16, (R() - 0.5) * 1.4 * cm, (R() < 0.5 ? 1 : -1) * (16 + R() * 18) * hm); // hill
    else addRoad(12, 30, 12, 0, (R() - 0.5) * 6);               // blast straight
  }
  // flatten back to start height, then close the loop smoothly
  const lastY = segments[segments.length - 1].p2.world.y;
  addRoad(20, 10, 20, 0, -lastY / SEG_LEN);
  trackLength = segments.length * SEG_LEN;
  // scenery, item boxes, coins, ramps
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (i > 8 && i % 3 === 0) s.sprites.push({ type: R() < 0.72 ? track.prop : track.prop2,
      offset: (R() < 0.5 ? -1 : 1) * (1.7 + R() * 2.6), scale: 0.8 + R() * 0.9 });
    if (i > 8 && i % 7 === 0) s.sprites.push({ type: R() < 0.5 ? track.prop2 : track.prop,
      offset: (R() < 0.5 ? -1 : 1) * (3.4 + R() * 3.2), scale: 1.1 + R() * 1.1 });
    if (i > 30 && i < segments.length - 16 && i % 34 === 0)
      s.boxes = [-0.62, 0, 0.62].map((x) => ({ x, active: true, timer: 0 }));
    if (i > 20 && i < segments.length - 16 && i % 17 === 5)
      s.coins = [-0.45, 0, 0.45].map((x) => ({ x, active: true, timer: 0 }));
    if (i > 40 && i < segments.length - 20 && i % 88 === 40) s.ramp = true;
  }
  // minimap outline by integrating heading
  minimapPts = []; let mx = 0, my = 0, ang = -Math.PI / 2;
  for (let i = 0; i < segments.length; i += 2) { ang += segments[i].curve * 0.034;
    mx += Math.cos(ang) * 2; my += Math.sin(ang) * 2; minimapPts.push([mx, my]); }
  const xs = minimapPts.map((p) => p[0]), ys = minimapPts.map((p) => p[1]);
  const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
  const sc = Math.min(132 / Math.max(1, maxx - minx), 94 / Math.max(1, maxy - miny));
  minimapPts = minimapPts.map((p) => [9 + (p[0] - minx) * sc, 8 + (p[1] - miny) * sc]);
}
const segAt = (z) => segments[Math.floor(((z % trackLength) + trackLength) % trackLength / SEG_LEN) % segments.length];

/* ---------------- selection & race state ---------------- */
const sel = { mode: 'gp', cup: 'sunrise', track: 'coast', racer: 'pip', diff: 'pro',
  body: 'bolt', tires: 'grip', engine: 'sport', glider: 'wing', paint: 'factory', trail: 'rainbow' };
let screen = 'menu';            // menu | countdown | race | results | garage
let race = null;                // live race object
let cupState = null;            // {cup, raceIdx, points:{racerId:pts}}
const keys = {};
function buildStats(racer, body, tires, engine, glider) {
  const clampStat = (v) => clamp(Math.round(v), 1, 12);
  return { speed: clampStat(racer.speed + body.speed + tires.speed + engine.speed),
    accel: clampStat(racer.accel + body.accel + tires.accel + engine.accel),
    handling: clampStat(racer.handling + body.handling + tires.handling),
    weight: clampStat(racer.weight + body.weight + (tires.weight || 0)),
    grip: tires.grip, offroad: tires.offroad || 1, air: glider.air };
}
function playerBuild() { return buildStats(RACERS.find((r) => r.id === sel.racer),
  BODIES.find((b) => b.id === sel.body), TIRES.find((t) => t.id === sel.tires),
  ENGINES.find((e) => e.id === sel.engine), GLIDERS.find((g) => g.id === sel.glider)); }

function makeRacer(def, slot, isPlayer, diff) {
  const R = rng(slot * 977 + def.name.length * 131);
  const build = isPlayer ? playerBuild() : buildStats(def,
    BODIES[Math.floor(R() * BODIES.length)], TIRES[Math.floor(R() * TIRES.length)],
    ENGINES[Math.floor(R() * ENGINES.length)], GLIDERS[Math.floor(R() * GLIDERS.length)]);
  return { def, isPlayer, slot, build, progress: -slot * SEG_LEN * 2.2 - (slot % 2) * SEG_LEN,
    x: slot % 2 ? 0.42 : -0.42, speed: 0, lap: 1, lapStart: 0, bestLap: Infinity,
    finished: false, finishTime: 0, spinT: 0, starT: 0, shrinkT: 0, shield: false, boostT: 0,
    item: null, itemRollT: 0, coins: 0, coinScore: 0, balloons: 3, eliminated: false, hits: 0,
    driftScore: 0, aiDriftT: 0, aiDriftCd: 2 + R() * 4,
    trail: isPlayer ? sel.trail : TRAILS[1 + Math.floor(R() * (TRAILS.length - 1))].id,
    laneT: R() * 4, aiSkill: isPlayer ? 1 : diff.ai * (0.9 + R() * 0.14), itemTimer: 4 + R() * 8,
    worstPos: 12, spinCount: 0, airT: 0, driftDir: 0, megaT: 0, draftT: 0, color: isPlayer
      ? (PAINTS.find((x) => x.id === sel.paint).color ||
         BODIES.find((b) => b.id === sel.body).color || def.suit) : def.suit };
}
function startRace(trackId, modeId) {
  const track = TRACKS.find((t) => t.id === trackId);
  const diff = DIFFS.find((d) => d.id === sel.diff);
  buildTrack(track);
  // 12-kart grid drawn from the 20-racer roster, rotated per track for variety
  const pool = RACERS.filter((r) => r.id !== sel.racer);
  const rot = track.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % pool.length;
  const others = pool.slice(rot).concat(pool.slice(0, rot));
  const grid = [];
  let oi = 0;
  for (let slot = 0; slot < 12; slot++) {
    if (slot === 7) grid.push(makeRacer(RACERS.find((r) => r.id === sel.racer), slot, true, diff));
    else grid.push(makeRacer(others[oi++], slot, false, diff));
  }
  race = { track, mode: modeId, diff, racers: grid, player: grid[7], time: 0, countT: 3.6,
    countShown: 4, laps: ['battle', 'coinrush', 'drift'].includes(modeId) ? 99 : track.laps,
    hazards: [], projectiles: [],
    particles: [], msg: '', msgT: 0, koTimer: 25, battleTimer: 120, coinTimer: 75, driftTimer: 75,
    over: false, paused: false,
    ghost: modeId === 'tt' ? (save.ghosts[track.id] || null) : null, ghostRec: [], ghostT: 0,
    firstFinishT: 0, camX: 0, skyOff: 0, hillOff: 0 };
  if (modeId === 'tt') race.racers = [race.player];
  screen = 'countdown';
  $('menu').classList.remove('show'); $('results').classList.remove('show');
  $('garage').classList.remove('show'); $('hud').classList.add('show');
  save.tracksRaced[track.id] = 1; save.racersUsed[sel.racer] = 1;
  save.buildsUsed[sel.body + sel.tires + sel.engine + sel.glider + sel.paint + sel.trail] = 1;
  save.liveriesUsed[sel.paint] = 1; save.trailsUsed[sel.trail] = 1; persist();
  if (Object.keys(save.tracksRaced).length >= 10) award('all_tracks');
  if (Object.keys(save.tracksRaced).length >= 12) award('dozen_tracks');
  if (Object.keys(save.racersUsed).length >= 6) award('all_racers');
  if (Object.keys(save.racersUsed).length >= 12) award('every_racer');
  if (Object.keys(save.racersUsed).length >= 16) award('full_grid');
  if (Object.keys(save.buildsUsed).length >= 10) award('builder');
  if (Object.keys(save.buildsUsed).length >= 25) award('build_lab');
  if (Object.keys(save.buildsUsed).length >= 50) award('build_wizard');
  if (Object.keys(save.liveriesUsed).length >= 6) award('painter');
  if (Object.keys(save.trailsUsed).length >= 6) award('trail_blazer');
  say(modeId === 'battle' ? '🎈 Balloon Battle — pop them all!' :
      modeId === 'ko' ? '💥 Knockout — don’t be last!' :
      modeId === 'coinrush' ? '🪙 Coin Rush — grab every coin!' :
      modeId === 'drift' ? '🌀 Drift Challenge — slide for points!' :
      modeId === 'tt' ? '⏱ Time Trial — chase your ghost!' : '🏁 ' + track.name);
  updateHud(true);
}
function say(m) { if (race) { race.msg = m; race.msgT = 2.6; } }
function standings() { return [...race.racers].sort((a, b) =>
  (a.eliminated - b.eliminated) || (b.progress - a.progress)); }
function playerPos() { return standings().indexOf(race.player) + 1; }

/* ---------------- items ---------------- */
function rollItem(r) {
  const pos = race.racers.length > 1 ? standings().indexOf(r) + 1 : 1;
  const pool = pos <= 2 ? ['banana', 'oil', 'shield', 'mushroom', 'fakebox', 'magnet', 'horn', 'feather', 'gust', 'frost']
    : pos <= 6 ? ['mushroom', 'orb', 'banana', 'shield', 'bomb', 'magnet', 'triple', 'horn', 'boo', 'feather', 'bee', 'frost', 'clover']
    : ['triple', 'star', 'bolt', 'rocket', 'orb', 'bomb', 'mushroom', 'mega', 'boo', 'bee', 'gust', 'clover'];
  return pool[Math.floor(Math.random() * pool.length)];
}
function hitRacer(victim, byPlayer, kind) {
  if (victim.finished || victim.eliminated || victim.starT > 0 || victim.megaT > 0) return false;
  if (victim.shield) { victim.shield = false; burst(victim, '#7bf1ff', 10);
    if (victim.isPlayer) say('🫧 Shield blocked it!'); return false; }
  victim.spinT = Math.max(victim.spinT, 1.5); victim.speed *= 0.25; victim.spinCount++;
  burst(victim, '#ffd60a', 16);
  if (race.mode === 'battle' && victim.balloons > 0) { victim.balloons--; sfx('pop');
    if (byPlayer) { save.stats.balloonPops++; if (save.stats.balloonPops >= 15) award('balloon_baron'); }
    if (victim.balloons <= 0) { victim.eliminated = true;
      say(victim.isPlayer ? '🎈💥 Out of balloons!' : '🎈 ' + victim.def.name + ' is out!'); } }
  if (byPlayer && !victim.isPlayer) { save.stats.itemHits++;
    if (save.stats.itemHits >= 20) award('item_ace');
    if (save.stats.itemHits >= 50) award('item_menace'); persist(); }
  if (victim.isPlayer) { sfx('spin'); say(kind === 'banana' ? '🍌 Slipped on a peel!' : '💥 You got hit!'); }
  return true;
}
function burst(r, color, n) { for (let i = 0; i < n; i++) race.particles.push({
  z: r.progress, x: r.x, vx: (Math.random() - 0.5) * 2.4, vy: Math.random() * 2.2,
  h: 0.4 + Math.random(), life: 0.7 + Math.random() * 0.5, color }); }
function useItem(r) {
  if (!r.item || r.spinT > 0 || race.over) return;
  const id = r.item; r.item = null;
  const ahead = standings().filter((o) => o !== r && !o.eliminated && o.progress > r.progress);
  if (id === 'mushroom' || id === 'triple') { r.boostT = Math.max(r.boostT, id === 'triple' ? 2.6 : 1.4);
    if (r.isPlayer) sfx('boost'); burst(r, '#ff8c42', 12); }
  else if (id === 'banana' || id === 'oil' || id === 'fakebox')
    race.hazards.push({ z: r.progress - SEG_LEN * 1.5, x: r.x, type: id, owner: r, active: true });
  else if (id === 'orb') { const t = ahead[0];
    race.projectiles.push({ z: r.progress + SEG_LEN, x: r.x, speed: 15000, target: t || null,
      type: 'orb', owner: r, life: 6 }); if (r.isPlayer) say('🔮 Seeker Orb away!'); }
  else if (id === 'bomb') race.projectiles.push({ z: r.progress + SEG_LEN * 2, x: r.x,
    speed: 12500, target: null, type: 'bomb', owner: r, life: 1.1 });
  else if (id === 'star') { r.starT = 7; r.boostT = Math.max(r.boostT, 2);
    if (r.isPlayer) say('⭐ Comet Star!'); }
  else if (id === 'bolt') { let n = 0; for (const o of ahead) { if (o.starT <= 0) {
      o.shrinkT = 5; o.speed *= 0.55; n++; burst(o, '#ffe45e', 8); } }
    sfx('bolt'); if (r.isPlayer) { save.stats.bolts++; if (save.stats.bolts >= 10) award('bolt_rod');
      say('⚡ Storm Bolt shrank ' + n + ' rivals!'); persist(); } }
  else if (id === 'magnet') { r.magnetT = 6; if (r.isPlayer) say('🧲 Coin Magnet on!'); }
  else if (id === 'shield') { r.shield = true; if (r.isPlayer) say('🫧 Bubble Shield up!'); }
  else if (id === 'rocket') { r.rocketT = 3.2; r.boostT = Math.max(r.boostT, 3.2);
    if (r.isPlayer) { save.stats.rockets++; if (save.stats.rockets >= 10) award('rocket_rider');
      say('🚀 Rocket Ride!'); sfx('boost'); persist(); } }
  else if (id === 'mega') { r.megaT = 6; r.boostT = Math.max(r.boostT, 1.2);
    burst(r, '#ffd60a', 22); if (r.isPlayer) { say('👑 MEGA! Flatten them!'); sfx('boost'); } }
  else if (id === 'horn') { let n = 0; burst(r, '#7bf1ff', 30); sfx('hit');
    for (const o of race.racers) if (o !== r && !o.eliminated &&
        Math.abs(o.progress - r.progress) < SEG_LEN * 3.5 && Math.abs(o.x - r.x) < 1.15)
      if (hitRacer(o, r.isPlayer, 'horn')) n++;
    if (r.isPlayer) { save.stats.hornHits += n;
      if (save.stats.hornHits >= 5) award('horn_section');
      say('📯 Super Horn blasted ' + n + '!'); persist(); } }
  else if (id === 'feather') { r.airT = 0.95; r.boostT = Math.max(r.boostT, 0.9);
    burst(r, '#ffffff', 12); if (r.isPlayer) { say('🪶 Feather Hop!'); sfx('boost'); } }
  else if (id === 'boo') { const victims = standings().filter((o) => o !== r && o.item);
    const v = victims[0];
    if (v) { r.item = v.item; v.item = null;
      if (r.isPlayer) say('👻 Boo stole ' + v.def.name + '’s item!');
      else if (v.isPlayer) { say('👻 Boo stole your item!'); updateItemHud(); } }
    r.shield = true; burst(r, '#e0c3fc', 14);
    if (r.isPlayer && !v) say('👻 Boo shield up!'); }
  else if (id === 'frost') { race.projectiles.push({ z: r.progress + SEG_LEN, x: r.x,
      speed: 14500, target: null, type: 'frost', owner: r, life: 4 });
    if (r.isPlayer) say('❄️ Frostball away!'); }
  else if (id === 'bee') { race.projectiles.push({ z: r.progress + SEG_LEN, x: r.x,
      speed: 10800, target: ahead[0] || null, type: 'bee', owner: r, life: 8 });
    if (r.isPlayer) { save.stats.bees++; if (save.stats.bees >= 5) award('bee_keeper');
      say('🐝 Honeybee Swarm sent!'); persist(); } }
  else if (id === 'gust') { r.boostT = Math.max(r.boostT, 1.6); let n = 0;
    for (const o of race.racers) if (o !== r && !o.eliminated &&
        r.progress - o.progress > 0 && r.progress - o.progress < SEG_LEN * 7) {
      o.speed *= 0.55; o.x += (o.x >= r.x ? 1 : -1) * 0.35; burst(o, '#bfe9ff', 8); n++; }
    if (r.isPlayer) { say('🌬️ Tailwind Gust blew back ' + n + '!'); sfx('boost'); } }
  else if (id === 'clover') { r.coins = Math.min(10, r.coins + 3); r.coinScore += 3;
    r.item = rollItem(r); burst(r, '#7bf1a8', 16);
    if (r.isPlayer) { say('🍀 Lucky Clover: +3 coins, new item!'); sfx('pickup'); } }
  if (r.isPlayer) updateItemHud();
}
function explode(p) { burst({ progress: p.z, x: p.x }, '#ff8500', 30); sfx('hit');
  for (const o of race.racers) { let dz = o.progress - p.z;
    if (Math.abs(dz) < SEG_LEN * 4 && Math.abs(o.x - p.x) < 0.85 && o !== p.owner)
      hitRacer(o, p.owner.isPlayer, 'bomb'); } }

/* ---------------- simulation ---------------- */
const MAX_SPEED = 12000;
function topSpeed(r) { return MAX_SPEED * (0.86 + r.build.speed * 0.022) *
  (r.isPlayer ? 1 : r.aiSkill) * (r.shrinkT > 0 ? 0.62 : 1) * (r.megaT > 0 ? 1.12 : 1) *
  (1 + Math.min(10, r.coins) * 0.004); }
function update(dt) {
  if (!race || race.paused) return;
  const p = race.player;
  if (screen === 'countdown') {
    race.countT -= dt;
    const shown = Math.ceil(race.countT);
    if (shown !== race.countShown && shown >= 1 && shown <= 3) { race.countShown = shown; sfx('count'); }
    if (race.countT <= 0) { screen = 'race'; sfx('go'); say('GO! GO! GO!'); }
    updateHud(true);
    return;
  }
  if (screen !== 'race') return;
  race.time += dt;
  if (race.msgT > 0) race.msgT -= dt;
  const seg = segAt(p.progress + PLAYER_Z);
  const speedPct = p.speed / MAX_SPEED;
  // --- player driving ---
  const steer = (keys.ArrowLeft || keys.KeyA ? -1 : 0) + (keys.ArrowRight || keys.KeyD ? 1 : 0);
  const accelIn = keys.ArrowUp || keys.KeyW, brakeIn = keys.ArrowDown || keys.KeyS;
  const drifting = (keys.ShiftLeft || keys.ShiftRight) && steer !== 0 && p.speed > MAX_SPEED * 0.42 && p.spinT <= 0;
  if (drifting) { if (p.driftDir === 0) p.driftDir = steer;
    p.driftCharge = Math.min(2.2, (p.driftCharge || 0) + dt);
    if (race.mode === 'drift') p.driftScore += dt * (12 + p.driftCharge * 16);
    if (Math.random() < 0.85) race.particles.push({ z: p.progress, x: p.x + (Math.random() - 0.5) * 0.3,
      vx: -steer, vy: 0.6, h: 0.08, life: 0.55, smoke: true,
      color: p.driftCharge > 1.4 ? '#ffd60a' : p.driftCharge > 0.7 ? '#ff8fab' : 'rgba(255,255,255,.9)' });
  } else if (p.driftDir !== 0) { if (race.mode === 'drift' && (p.driftCharge || 0) > 0.65) {
      const bonus = Math.round(p.driftCharge * 18); p.driftScore += bonus;
      say('🌀 +' + bonus + ' drift pts — ' + Math.round(p.driftScore) + ' total!'); }
    if ((p.driftCharge || 0) > 0.65) { p.boostT = Math.max(p.boostT, 0.7 + p.driftCharge * 0.55);
      save.stats.drifts++; if (save.stats.drifts >= 25) award('drift_king');
      if (save.stats.drifts >= 100) award('drift_legend'); sfx('boost'); persist(); }
    p.driftDir = 0; p.driftCharge = 0; }
  const dx = dt * 2.1 * speedPct * (0.75 + p.build.handling * 0.045) * p.build.grip;
  if (p.spinT <= 0 && !p.rocketT) p.x += steer * dx * (drifting ? 1.35 : 1);
  if (p.rocketT > 0) { p.rocketT -= dt; const aheadSeg = segAt(p.progress + SEG_LEN * 14);
    p.x += clamp(-aheadSeg.curve * 0.12 - p.x, -1, 1) * dt * 2.2; }
  p.x -= dx * speedPct * seg.curve * 0.32;                    // centrifugal push
  p.x = clamp(p.x, -2.6, 2.6);
  let max = topSpeed(p) * (p.boostT > 0 ? 1.38 : 1);
  const offroad = Math.abs(p.x) > 1.02;
  if (offroad) max *= 0.42 / p.build.offroad > 0.85 ? 0.85 : 0.42 / p.build.offroad;
  if (p.spinT > 0) { p.spinT -= dt; p.speed = Math.max(0, p.speed - MAX_SPEED * dt * 1.4); }
  else if (accelIn || p.boostT > 0 || p.rocketT > 0)
    p.speed += MAX_SPEED * dt * (0.24 + p.build.accel * 0.028) * (p.speed < max ? 1 : -0.6);
  else if (brakeIn) p.speed -= MAX_SPEED * dt * 0.85;
  else p.speed -= MAX_SPEED * dt * 0.16;
  p.speed = clamp(p.speed, 0, MAX_SPEED * 1.45);
  if (p.speed > max && p.boostT <= 0) p.speed = Math.max(max, p.speed - MAX_SPEED * dt * 0.55);
  // slipstream: tuck in behind a rival to charge a draft boost
  let drafting = false;
  if (p.speed > MAX_SPEED * 0.55 && p.spinT <= 0) for (const r of race.racers) {
    if (r === p || r.eliminated) continue;
    const dz = r.progress - p.progress;
    if (dz > SEG_LEN * 1.1 && dz < SEG_LEN * 7 && Math.abs(r.x - p.x) < 0.36) { drafting = true; break; } }
  if (drafting) { p.draftT += dt;
    if (Math.random() < 0.8) race.particles.push({ z: p.progress + SEG_LEN * 2,
      x: p.x + (Math.random() - 0.5) * 0.7, vx: 0, vy: 0.3, h: 0.5, life: 0.3, color: '#bfe9ff' });
    if (p.draftT >= 1.6) { p.draftT = 0; p.boostT = Math.max(p.boostT, 1.5);
      save.stats.drafts++; if (save.stats.drafts >= 10) award('draft_king');
      say('💨 Slipstream boost!'); sfx('boost'); persist(); } }
  else p.draftT = Math.max(0, p.draftT - dt * 1.5);
  // exhaust puffs while accelerating / boosting
  if ((accelIn || p.boostT > 0) && p.speed > 800 && Math.random() < 0.55)
    race.particles.push({ z: p.progress - SEG_LEN * 0.4, x: p.x + (Math.random() - 0.5) * 0.24,
      vx: 0, vy: 0.4, h: 0.12, life: 0.5, smoke: true,
      color: p.boostT > 0 ? '#ffb703' : 'rgba(220,228,240,.85)' });
  advance(p, dt);
  // --- AI racers ---
  for (const r of race.racers) { if (r.isPlayer || r.finished || r.eliminated) continue;
    const rSeg = segAt(r.progress + SEG_LEN * 10);
    let target = topSpeed(r) * (1 - Math.min(0.34, Math.abs(rSeg.curve) * 0.045));
    // rubber-banding keeps the pack honest but beatable
    const gap = r.progress - p.progress;
    if (gap > SEG_LEN * 90) target *= 0.93; else if (gap < -SEG_LEN * 90) target *= 1.06;
    if (r.boostT > 0) target *= 1.36;
    if (r.rocketT > 0) { r.rocketT -= dt; target *= 1.4; }
    if (r.spinT > 0) { r.spinT -= dt; r.speed = Math.max(0, r.speed - MAX_SPEED * dt * 1.4); }
    else r.speed += clamp(target - r.speed, -MAX_SPEED * dt * 0.8,
      MAX_SPEED * dt * (0.2 + r.build.accel * 0.026));
    r.laneT -= dt;
    if (r.laneT <= 0) { r.laneT = 1.5 + Math.random() * 3;
      r.laneTarget = clamp(-rSeg.curve * 0.14 + (Math.random() - 0.5) * 1.1, -0.78, 0.78); }
    r.x += clamp((r.laneTarget || 0) - r.x, -dt * 0.9, dt * 0.9);
    if (race.mode === 'drift') { r.aiDriftCd -= dt;
      if (r.aiDriftT > 0) { r.aiDriftT -= dt; r.driftScore += dt * (13 + r.aiSkill * 9);
        r.x += Math.sin(race.time * 7 + r.slot * 2) * dt * 0.35;
        if (Math.random() < 0.5) race.particles.push({ z: r.progress, x: r.x,
          vx: 0, vy: 0.5, h: 0.08, life: 0.5, smoke: true, color: 'rgba(255,255,255,.9)' }); }
      else if (Math.abs(rSeg.curve) > 2.1 && r.aiDriftCd <= 0 && r.speed > MAX_SPEED * 0.5) {
        r.aiDriftT = 1.1 + Math.random() * 1.1; r.aiDriftCd = 2.5 + Math.random() * 3.5; } }
    // avoid hazards sometimes
    for (const hz of race.hazards) if (hz.active && hz.z > r.progress && hz.z - r.progress < SEG_LEN * 6
      && Math.abs(hz.x - r.x) < 0.4 && Math.random() < 0.75) r.laneTarget = hz.x > 0 ? -0.7 : 0.7;
    advance(r, dt);
    const rCoins = segAt(r.progress + PLAYER_Z).coins;
    if (rCoins) for (const c of rCoins) if (c.active && Math.abs(r.x - c.x) < 0.34) {
      c.active = false; c.timer = 4; r.coins = Math.min(10, r.coins + 1); r.coinScore++; }
    r.itemTimer -= dt * race.diff.itemRate;
    if (r.item && r.itemTimer <= 0) { useItem(r); r.itemTimer = 5 + Math.random() * 9; }
    if (!r.item && Math.random() < dt * 0.05 * race.diff.itemRate) r.item = rollItem(r);
  }
  // --- timers / effects on everyone ---
  for (const r of race.racers) { r.boostT = Math.max(0, r.boostT - dt);
    r.starT = Math.max(0, r.starT - dt); r.shrinkT = Math.max(0, r.shrinkT - dt);
    r.megaT = Math.max(0, r.megaT - dt);
    if (r.magnetT > 0) { r.magnetT -= dt;
      for (const o of race.racers) if (o !== r && Math.abs(o.progress - r.progress) < SEG_LEN * 8)
        o.x += clamp(r.x - o.x, -dt * 0.5, dt * 0.5); }
    if (r.airT > 0) r.airT -= dt;
    if (r.trail !== 'none' && r.speed > 5200 && !r.eliminated &&
        Math.random() < (r.isPlayer ? 0.92 : 0.5)) {
      const palette = ['#ff5964', '#ffb703', '#7bf1a8', '#00c2ff', '#c77dff', '#ff8fab'];
      const color = r.trail === 'rainbow'
        ? palette[Math.floor(race.time * 7 + r.slot) % palette.length]
        : TRAILS.find((x) => x.id === r.trail).color;
      race.particles.push({ z: r.progress - SEG_LEN * 0.5, x: r.x + (Math.random() - 0.5) * 0.22,
        vx: 0, vy: 0.25, h: 0.14, life: 0.55, smoke: true, color }); }
    if (r.itemRollT > 0) { r.itemRollT -= dt;
      if (r.itemRollT <= 0) { r.item = rollItem(r); if (r.isPlayer) { sfx('pickup'); updateItemHud(); } } }
  }
  // star contact + kart bumps
  for (const r of race.racers) { if (r === p || r.eliminated) continue;
    const dz = r.progress - p.progress;
    if (Math.abs(dz) < SEG_LEN * 0.9 && Math.abs(r.x - p.x) < 0.34) {
      if (p.starT > 0 && hitRacer(r, true, 'star')) { save.stats.starHits++;
        if (save.stats.starHits >= 5) award('star_power'); persist(); }
      else if (p.megaT > 0 && hitRacer(r, true, 'mega')) { save.stats.megaHits++;
        if (save.stats.megaHits >= 5) award('mega_crusher'); sfx('hit'); persist(); }
      else if (r.starT > 0 || r.megaT > 0) hitRacer(p, false, 'star');
      else { const push = (p.build.weight - r.build.weight) * 0.012;
        r.x += (r.x >= p.x ? 1 : -1) * (0.05 + Math.max(0, push));
        p.x -= (r.x >= p.x ? 1 : -1) * (0.05 + Math.max(0, -push));
        if (dz > 0) p.speed = Math.min(p.speed, r.speed + 900); }
    } }
  // hazards
  for (const hz of race.hazards) { if (!hz.active) continue;
    for (const r of race.racers) { if (r === hz.owner || r.eliminated || r.airT > 0.25) continue;
      if (Math.abs(r.progress - hz.z) < SEG_LEN * 0.55 && Math.abs(r.x - hz.x) < 0.3) {
        hz.active = false; hitRacer(r, hz.owner.isPlayer, hz.type); break; } } }
  race.hazards = race.hazards.filter((h) => h.active && p.progress - h.z < trackLength * 0.6);
  // projectiles
  for (const pr of race.projectiles) { pr.life -= dt; pr.z += pr.speed * dt;
    const strike = (o) => { if (hitRacer(o, pr.owner.isPlayer, pr.type) && pr.type === 'frost') {
        o.shrinkT = Math.max(o.shrinkT, 2.5); burst(o, '#bfe9ff', 14);
        if (pr.owner.isPlayer) { save.stats.frostHits++;
          if (save.stats.frostHits >= 5) award('frosty'); persist(); } } pr.life = 0; };
    if ((pr.type === 'orb' || pr.type === 'bee') && pr.target && !pr.target.eliminated) {
      pr.x += clamp(pr.target.x - pr.x, -dt * 2.4, dt * 2.4) +
        (pr.type === 'bee' ? Math.sin(race.time * 16) * dt * 0.7 : 0);
      if (pr.z >= pr.target.progress - SEG_LEN * 0.4) strike(pr.target); }
    else if (pr.type === 'bomb' && pr.life <= 0) explode(pr);
    if (pr.life > 0 && pr.type !== 'bomb') for (const o of race.racers)
      if (o !== pr.owner && !o.eliminated
      && Math.abs(o.progress - pr.z) < SEG_LEN * 0.6 && Math.abs(o.x - pr.x) < 0.3) {
        strike(o); break; } }
  race.projectiles = race.projectiles.filter((pr) => pr.life > 0);
  race.particles = race.particles.filter((pt) => (pt.life -= dt) > 0);
  // pickups on the player's segment
  const pSeg = segAt(p.progress + PLAYER_Z);
  if (pSeg.boxes && !p.item && p.itemRollT <= 0 && race.mode !== 'tt')
    for (const b of pSeg.boxes) if (b.active && Math.abs(p.x - b.x) < 0.36) {
      b.active = false; b.timer = 6; p.itemRollT = 0.85; updateItemHud(); break; }
  if (pSeg.coins) for (const c of pSeg.coins) if (c.active &&
      (Math.abs(p.x - c.x) < 0.34 || (p.magnetT > 0 && Math.abs(p.x - c.x) < 1.1))) {
      c.active = false; c.timer = 4; p.coins = Math.min(10, p.coins + 1); p.coinScore++;
      save.stats.coins++;
      if (save.stats.coins >= 100) award('coin_hog');
      if (save.stats.coins >= 300) award('coin_vault'); sfx('coin'); persist(); }
  for (const s of segments) { if (s.boxes) for (const b of s.boxes)
      if (!b.active && (b.timer -= dt) <= 0) b.active = true;
    if (s.coins) for (const c of s.coins)
      if (!c.active && (c.timer -= dt) <= 0) c.active = true; }
  // ramp jump
  if (pSeg.ramp && p.speed > MAX_SPEED * 0.55 && p.airT <= 0) {
    p.airT = 0.55 + p.build.air * 0.32; if (p.build.air >= 2) p.boostT = Math.max(p.boostT, 0.8);
    say(p.build.air ? '🪽 Gliding!' : '🚀 Airborne!'); }
  // ghost recording (time trial)
  if (race.mode === 'tt') { race.ghostT += dt;
    if (race.ghostT >= 0.12) { race.ghostT = 0; race.ghostRec.push([+race.time.toFixed(2),
      Math.round(p.progress), +p.x.toFixed(2)]); } }
  // mode clocks
  if (race.mode === 'ko' && !race.over) { race.koTimer -= dt;
    if (race.koTimer <= 0) { race.koTimer = 25;
      const alive = standings().filter((r) => !r.eliminated);
      const last = alive[alive.length - 1];
      if (last && alive.length > 1) { last.eliminated = true; burst(last, '#ff2e88', 24); sfx('pop');
        say(last.isPlayer ? '💥 Knocked out!' : '💥 ' + last.def.name + ' knocked out! ' + (alive.length - 1) + ' left');
        if (last.isPlayer || alive.length - 1 <= 1) endRace(); } } }
  if (race.mode === 'battle' && !race.over) { race.battleTimer -= dt;
    const alive = race.racers.filter((r) => !r.eliminated);
    if (p.eliminated || alive.length <= 1 || race.battleTimer <= 0) endRace(); }
  if (race.mode === 'coinrush' && !race.over) { race.coinTimer -= dt;
    if (race.coinTimer <= 0) endRace(); }
  if (race.mode === 'drift' && !race.over) { race.driftTimer -= dt;
    if (race.driftTimer <= 0) endRace(); }
  p.worstPos = Math.max(p.worstPos === 12 ? playerPos() : p.worstPos, playerPos());
  if (race.firstFinishT && race.time - race.firstFinishT > 35 && !race.over) endRace();
  race.skyOff += seg.curve * speedPct * dt * 6;
  race.hillOff += seg.curve * speedPct * dt * 22;
  if (engineGain) { engineGain.gain.value = screen === 'race' ? 0.016 + speedPct * 0.03 : 0;
    engineOsc.frequency.value = 55 + speedPct * 190 + (p.boostT > 0 ? 45 : 0); }
  updateHud();
}
function advance(r, dt) {
  const before = r.progress;
  r.progress += r.speed * dt;
  const lapLen = trackLength;
  const lapBefore = Math.floor(Math.max(0, before) / lapLen);
  const lapAfter = Math.floor(Math.max(0, r.progress) / lapLen);
  if (lapAfter > lapBefore && before > 0) {
    const lapTime = race.time - r.lapStart; r.lapStart = race.time;
    if (lapTime > 5) r.bestLap = Math.min(r.bestLap, lapTime);
    r.lap = lapAfter + 1;
    if (r.isPlayer && !['battle', 'coinrush', 'drift'].includes(race.mode)) {
      if (r.lap > race.laps) { r.finished = true; r.finishTime = race.time; endRace(); }
      else { say(r.lap === race.laps ? '🏁 FINAL LAP!' : 'Lap ' + r.lap + ' / ' + race.laps);
        sfx('pickup'); } }
    if (!r.isPlayer && r.lap > race.laps && !r.finished) { r.finished = true;
      r.finishTime = race.time; if (!race.firstFinishT) race.firstFinishT = race.time;
      say('🏁 ' + r.def.name + ' finished!'); }
  }
}

/* ---------------- results ---------------- */
function endRace() {
  if (race.over) return; race.over = true; screen = 'results';
  if (engineGain) engineGain.gain.value = 0;
  const p = race.player;
  let order;
  if (race.mode === 'battle') order = [...race.racers].sort((a, b) =>
    (b.balloons - a.balloons) || (b.hits - a.hits) || (b.progress - a.progress));
  else if (race.mode === 'coinrush') order = [...race.racers].sort((a, b) =>
    (b.coinScore - a.coinScore) || (b.progress - a.progress));
  else if (race.mode === 'drift') order = [...race.racers].sort((a, b) =>
    (b.driftScore - a.driftScore) || (b.progress - a.progress));
  else if (race.mode === 'ko') order = [...race.racers].sort((a, b) =>
    (a.eliminated - b.eliminated) || (b.progress - a.progress));
  else order = standings();
  const pos = order.indexOf(p) + 1;
  save.stats.races++;
  if (pos === 1) { save.stats.wins++; award('first_win');
    save.modesWon[race.mode] = 1;
    if (Object.keys(save.modesWon).length >= 6) award('grand_slam');
    if (p.worstPos >= 10) award('comeback');
    if (p.spinCount === 0 && race.mode !== 'tt') award('untouchable');
    if (race.diff.id === 'master' && race.mode !== 'tt') award('master_win');
    if (race.mode === 'ko') award('ko_survivor');
    if (race.mode === 'coinrush') award('coin_rush');
    if (race.mode === 'drift') award('drift_champ'); }
  if (race.mode === 'drift' && p.driftScore >= 600) award('drift_master');
  // confetti over the player kart behind the results sheet
  for (let i = 0; i < 90; i++) race.particles.push({ z: p.progress + (Math.random() - 0.5) * SEG_LEN * 6,
    x: p.x + (Math.random() - 0.5) * 1.6, vx: 0, vy: 0, h: 0.6 + Math.random() * 1.8,
    life: 1.6 + Math.random(), color: ['#ffd60a', '#ff2e88', '#00c2ff', '#7bf1a8', '#ff8500'][i % 5] });
  if (pos <= 3 && race.mode !== 'tt') { save.stats.podiums++;
    if (save.stats.podiums >= 5) award('podium'); }
  if (save.stats.races >= 25) award('century');
  if (p.bestLap < 45) award('perfect_lap');
  const prevBest = save.bestLap[race.track.id];
  if (p.bestLap < Infinity && (!prevBest || p.bestLap < prevBest)) save.bestLap[race.track.id] = +p.bestLap.toFixed(2);
  if (race.mode === 'tt') { const prev = save.ghosts[race.track.id];
    if (prev && race.time < prev.time) award('tt_ghost');
    if (!prev || race.time < prev.time) save.ghosts[race.track.id] = { time: +race.time.toFixed(2), pts: race.ghostRec }; }
  // grand prix points
  let cupLine = '';
  if (race.mode === 'gp' && cupState) { order.forEach((r, i) => {
      cupState.points[r.def.id] = (cupState.points[r.def.id] || 0) + POINTS[i]; });
    cupLine = ' · Cup race ' + (cupState.raceIdx + 1) + '/' + cupState.cup.tracks.length; }
  persist();
  const titles = { 1: '🏆 VICTORY!', 2: '🥈 2nd Place!', 3: '🥉 3rd Place!' };
  $('res-title').textContent = race.mode === 'tt' ? '⏱ ' + fmtTime(race.time)
    : (titles[pos] || '🏁 Finished ' + pos + ordinal(pos));
  $('res-sub').textContent = race.track.name + ' · ' + MODES.find((m) => m.id === race.mode).name +
    ' · ' + race.diff.name + ' · Best lap ' + fmtTime(p.bestLap) + ' · 🪙 ' + p.coins + cupLine;
  const rows = race.mode === 'gp' && cupState && cupState.raceIdx >= cupState.cup.tracks.length - 1
    ? [...race.racers].sort((a, b) => (cupState.points[b.def.id] || 0) - (cupState.points[a.def.id] || 0))
    : order;
  const cupDone = race.mode === 'gp' && cupState && cupState.raceIdx >= cupState.cup.tracks.length - 1;
  if (cupDone) { const champ = rows[0];
    $('res-title').textContent = champ.isPlayer ? '♛ CUP CHAMPION!' : '♛ ' + champ.def.name + ' takes the cup';
    if (champ.isPlayer) { save.cupsWon[cupState.cup.id] = 1; award('cup_champ');
      if (cupState.cup.id === 'allcup') award('grand_tour');
      if (Object.keys(save.cupsWon).length >= 3) award('cup_collector'); persist(); } }
  $('res-table').innerHTML = '<tr><th>#</th><th>Racer</th><th>' +
    (race.mode === 'battle' ? '🎈 Balloons' : race.mode === 'coinrush' ? '🪙 Coins'
      : race.mode === 'drift' ? '🌀 Drift pts' : race.mode === 'tt' ? 'Time' : 'Gap') + '</th><th>' +
    (cupState && race.mode === 'gp' ? 'Cup pts' : 'Best lap') + '</th></tr>' +
    rows.map((r, i) => '<tr class="' + (r.isPlayer ? 'me' : '') + '"><td>' + (i + 1) + '</td><td>' +
      '<span class="swatch" style="background:' + r.def.color + '"></span>' + r.def.name +
      ' <span style="color:#9fb6ff">the ' + r.def.species + '</span>' + (r.eliminated ? ' 💥' : '') +
      '</td><td>' + (race.mode === 'battle' ? '🎈'.repeat(Math.max(0, r.balloons))
        : race.mode === 'coinrush' ? '🪙 ' + r.coinScore
        : race.mode === 'drift' ? '🌀 ' + Math.round(r.driftScore)
        : r.isPlayer || race.mode === 'tt' ? fmtTime(race.time)
        : '+' + Math.max(0, (order[0].progress - r.progress) / MAX_SPEED).toFixed(1) + 's') +
      '</td><td>' + (cupState && race.mode === 'gp' ? (cupState.points[r.def.id] || 0)
        : fmtTime(r.bestLap)) + '</td></tr>').join('');
  $('btn-next').textContent = race.mode === 'gp' && cupState && !cupDone ? 'Next Race ▶' : '🏁 Race Again';
  $('hud').classList.remove('show'); $('results').classList.add('show');
  sfx('fanfare');
}
const ordinal = (n) => n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';

/* ---------------- rendering ---------------- */
function project(p, camX, camY, camZ) {
  p.cam.x = (p.world.x || 0) - camX; p.cam.y = p.world.y - camY; p.cam.z = p.world.z - camZ;
  p.scr.scale = CAM_DEPTH / Math.max(1, p.cam.z);
  p.scr.x = Math.round(W / 2 + p.scr.scale * p.cam.x * W / 2);
  p.scr.y = Math.round(H / 2 - p.scr.scale * p.cam.y * H / 2);
  p.scr.w = Math.round(p.scr.scale * ROAD_W * W / 2);
}
function poly(x1, y1, x2, y2, x3, y3, x4, y4, color) { ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill(); }
function drawSky(track, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, track.sky[0]); g.addColorStop(0.62, track.sky[1]);
  g.addColorStop(1, shade(track.sky[1], 26));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // warm horizon glow band behind the far silhouette
  const hg = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.58);
  hg.addColorStop(0, 'rgba(255,240,200,0)'); hg.addColorStop(1, 'rgba(255,240,200,.34)');
  ctx.fillStyle = hg; ctx.fillRect(0, H * 0.34, W, H * 0.24);
  const night = ['neon', 'space', 'magma', 'frost', 'crystal', 'castle'].includes(track.theme);
  if (night) { const R = rng(42); ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 130; i++) { const x = (R() * W - race.skyOff * 0.4 % W + W) % W;
      ctx.globalAlpha = 0.35 + R() * 0.65; ctx.fillRect(x, R() * H * 0.42, 2, 2); } ctx.globalAlpha = 1; }
  if (track.theme === 'frost') { for (let b = 0; b < 3; b++) { ctx.beginPath();
      for (let x = 0; x <= W; x += 16) { const y = 60 + b * 34 + Math.sin(x * 0.008 + t * 0.4 + b * 2) * 26;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.strokeStyle = ['rgba(0,255,170,.4)', 'rgba(0,200,255,.32)', 'rgba(180,120,255,.3)'][b];
      ctx.lineWidth = 17 - b * 4; ctx.stroke(); } }
  if (track.theme === 'space') { const ex = W * 0.8 - (race.skyOff * 0.2 % 300), ey = 128;
    const eg = ctx.createRadialGradient(ex - 22, ey - 22, 8, ex, ey, 74);
    eg.addColorStop(0, '#bfe9ff'); eg.addColorStop(0.55, '#3a86ff'); eg.addColorStop(1, '#123a7a');
    ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 72, 0, 7); ctx.fill();
    ctx.fillStyle = '#57cc99'; ctx.beginPath(); ctx.ellipse(ex - 18, ey - 8, 30, 17, 0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(ex + 24, ey + 26, 22, 12, -0.4, 0, 7); ctx.fill(); }
  // sun / moon
  const sx = W * 0.72 - (race.skyOff * 0.55 % (W + 240)) + 120, sy = track.theme === 'neon' ? 92 : 118;
  const sunR = night ? 58 : track.theme === 'reef' ? 66 : 108;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, sunR);
  sg.addColorStop(0, track.sun); sg.addColorStop(0.58, track.sun); sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, 7); ctx.fill();
  if (night && track.theme !== 'space') { ctx.fillStyle = track.sky[0];
    ctx.beginPath(); ctx.arc(sx + 16, sy - 8, 30, 0, 7); ctx.fill(); }
  if (track.theme === 'reef') { ctx.fillStyle = 'rgba(216,255,244,.13)';
    for (let i = 0; i < 5; i++) { const rx = ((i * 337 - race.skyOff * 0.7) % (W + 400) + W + 400) % (W + 400) - 200;
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 90, 0);
      ctx.lineTo(rx + 260, H * 0.58); ctx.lineTo(rx + 60, H * 0.58); ctx.closePath(); ctx.fill(); }
    for (let i = 0; i < 9; i++) { const fx = ((i * 281 - race.skyOff * 1.6 - t * 26) % (W + 240) + W + 240) % (W + 240) - 120;
      const fy = 80 + (i * 53) % 210 + Math.sin(t * 2 + i * 2.1) * 9;
      ctx.fillStyle = ['rgba(255,150,90,.85)', 'rgba(255,214,10,.8)', 'rgba(255,120,170,.8)'][i % 3];
      ctx.beginPath(); ctx.ellipse(fx, fy, 17, 8, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(fx + 15, fy); ctx.lineTo(fx + 28, fy - 9);
      ctx.lineTo(fx + 28, fy + 9); ctx.closePath(); ctx.fill(); } }
  if (!night && track.theme !== 'reef') { ctx.fillStyle = 'rgba(255,255,255,.92)';
    for (let i = 0; i < 7; i++) { const cx = ((i * 263 - race.skyOff * 1.4) % (W + 320) + W + 320) % (W + 320) - 160;
      const cy = 56 + (i * 47) % 150; cloud(cx, cy, 0.8 + (i % 3) * 0.35); }
    // distant birds wheeling over the horizon
    ctx.strokeStyle = 'rgba(30,40,70,.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const bx = ((i * 311 - race.skyOff * 2.2 - t * 14) % (W + 200) + W + 200) % (W + 200) - 100;
      const by = 92 + (i * 61) % 130 + Math.sin(t * 1.7 + i * 2) * 7, flap = Math.sin(t * 9 + i * 1.6) * 5;
      ctx.beginPath(); ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap); ctx.stroke(); }
    // hot-air balloons drifting over the horizon
    for (let i = 0; i < 3; i++) { const bx = ((i * 521 - race.skyOff * 0.9) % (W + 360) + W + 360) % (W + 360) - 180;
      const by = 104 + i * 52 + Math.sin(t * 0.7 + i * 2.4) * 8;
      const cols = [['#ff5964', '#ffd60a'], ['#00c2ff', '#ffffff'], ['#c77dff', '#ff8fab']][i];
      for (let k = 0; k < 4; k++) { ctx.fillStyle = cols[k % 2]; ctx.beginPath();
        ctx.ellipse(bx, by, 30 - Math.abs(k - 1.5) * 9, 36, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(60,40,20,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx - 13, by + 30); ctx.lineTo(bx - 8, by + 46);
      ctx.moveTo(bx + 13, by + 30); ctx.lineTo(bx + 8, by + 46); ctx.stroke();
      ctx.fillStyle = '#8a5a44'; ctx.fillRect(bx - 9, by + 46, 18, 13); } }
  // far silhouette, then a nearer darker ridge for parallax depth
  const ridge = (off, base, amp, seed, color) => {
    const R = rng(seed); const peaks = [];
    for (let i = 0; i <= 18; i++) peaks.push(base - R() * amp);
    ctx.fillStyle = color;
    if (['neon', 'space', 'castle'].includes(track.theme)) {   // skyline / castle-wall blocks
      const bw = (W + 180) / 18;
      for (let i = 0; i <= 18; i++) { const x = i * bw - 90 - (off % bw);
        const bh = H * amp * (0.45 + ((i * 37 + seed) % 10) / 13);
        ctx.fillRect(x, H * 0.58 - bh, bw * 0.86, bh);
        if (track.theme === 'castle') for (let k = 0; k < 3; k++)
          ctx.fillRect(x + k * bw * 0.32, H * 0.58 - bh - 9, bw * 0.17, 10); }
      return; }
    ctx.beginPath(); ctx.moveTo(-90, H * 0.58);
    for (let i = 0; i <= 18; i++) { const x = i / 18 * (W + 180) - 90 - (off % ((W + 180) / 18));
      ctx.lineTo(x, H * (track.theme === 'crystal'
        ? 0.58 - (i % 2 ? amp * (0.6 + (i * 37 % 10) / 14) : amp * 0.22) : peaks[i])); }
    ctx.lineTo(W + 90, H * 0.58); ctx.closePath(); ctx.fill(); };
  ridge(race.hillOff * 0.55, 0.52, 0.22, track.id.length * 91 + 5, shade(track.far, 34));
  ridge(race.hillOff, 0.58, 0.17, track.id.length * 57 + 11, track.far);
  if (track.theme === 'neon' || track.theme === 'castle') { ctx.fillStyle = '#ffe45e';
    for (let i = 0; i < 90; i++) ctx.fillRect((i * 149 - race.hillOff * 0.9 % W + W) % W,
      H * 0.36 + (i * 53) % 130, 3, 4); }
  if (track.theme === 'crystal') { ctx.fillStyle = '#e0c3fc';
    for (let i = 0; i < 46; i++) { const x = (i * 197 - race.hillOff * 0.8 % W + W) % W;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i * 2.4);
      ctx.fillRect(x, H * 0.34 + (i * 71) % 150, 3, 3); } ctx.globalAlpha = 1; }
}
function cloud(x, y, s) { ctx.beginPath();
  ctx.ellipse(x, y, 52 * s, 20 * s, 0, 0, 7); ctx.ellipse(x - 34 * s, y + 6 * s, 34 * s, 15 * s, 0, 0, 7);
  ctx.ellipse(x + 36 * s, y + 6 * s, 38 * s, 16 * s, 0, 0, 7); ctx.fill(); }
// screen-space weather / ambience per theme (deterministic, time-driven)
function drawAmbient(track, t) {
  const th = track.theme;
  const conf = { snow: [90, '#ffffff', 46], volcano: [60, '#ffb703', -38], neon: [110, '#9fd8ff', 340],
    candy: [46, '#ff8fab', 30], bamboo: [46, '#ffd9a0', 26], forest: [40, '#ffe45e', 12],
    desert: [60, '#ffe3b3', 60], coast: [36, '#ffffff', 16], crystal: [56, '#e0c3fc', -14],
    space: [50, '#caf0f8', 22], reef: [70, '#d8fff4', -58], castle: [44, '#ffb703', -20] }[th];
  if (!conf) return;
  const [n, color, fall] = conf;
  for (let i = 0; i < n; i++) {
    const seed = i * 137.5;
    const drift = Math.sin(t * 0.9 + seed) * 26 - race.skyOff * 0.35;
    const x = ((seed * 7.3 + drift) % W + W) % W;
    const y = (((seed * 3.1 + t * fall) % H) + H) % H;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(seed + t * 1.3));
    ctx.fillStyle = color;
    if (th === 'neon') ctx.fillRect(x, y, 1.6, 15);                    // rain streaks
    else if (th === 'desert') ctx.fillRect(x, y, 13, 1.8);            // blown sand
    else if (th === 'reef') { ctx.strokeStyle = color; ctx.lineWidth = 1.6;   // bubbles
      ctx.beginPath(); ctx.arc(x, y, 3 + (i % 4), 0, 7); ctx.stroke(); }
    else if (th === 'candy' || th === 'bamboo') {                     // petals
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2 + seed);
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, 7); ctx.fill(); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(x, y, th === 'snow' ? 2.8 : 2.2, 0, 7); ctx.fill(); } }
  ctx.globalAlpha = 1;
}

function drawProp(type, x, y, s, t) {  // s = pixel height unit
  ctx.save(); ctx.translate(x, y);
  const u = s / 100;
  ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.beginPath();      // ground shadow
  ctx.ellipse(6 * u, 2 * u, 40 * u, 8 * u, 0, 0, 7); ctx.fill();
  if (type === 'palm' || type === 'snowpine' || type === 'pine') {
    ctx.fillStyle = type === 'palm' ? '#8a5a44' : '#5d4037';
    ctx.fillRect(-4 * u, -62 * u, 8 * u, 62 * u);
    if (type === 'palm') { ctx.strokeStyle = '#2a9d5f'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const a = -0.3 - i * 0.5; ctx.beginPath(); ctx.moveTo(0, -62 * u);
        ctx.quadraticCurveTo(Math.cos(a) * 34 * u, -62 * u + Math.sin(a) * 30 * u - 12 * u,
          Math.cos(a) * 52 * u, -62 * u + Math.sin(a) * 34 * u + 16 * u); ctx.stroke(); }
      ctx.fillStyle = '#6f4e37'; ctx.beginPath(); ctx.arc(-6 * u, -58 * u, 6 * u, 0, 7); ctx.arc(7 * u, -57 * u, 6 * u, 0, 7); ctx.fill();
    } else { const c = type === 'snowpine' ? '#dceef5' : '#1f6b43', c2 = type === 'snowpine' ? '#a8c8dc' : '#175636';
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? c2 : c; ctx.beginPath();
        const wdt = (46 - i * 11) * u, top = -(58 + i * 30) * u, bot = -(26 + i * 26) * u;
        ctx.moveTo(-wdt, bot); ctx.lineTo(0, top); ctx.lineTo(wdt, bot); ctx.closePath(); ctx.fill(); } }
  } else if (type === 'umbrella') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -52 * u); ctx.stroke();
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#ff5964' : '#ffffff'; ctx.beginPath();
      ctx.moveTo(0, -66 * u); ctx.arc(0, -52 * u, 46 * u, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      ctx.closePath(); ctx.fill(); }
  } else if (type === 'cactus') { ctx.fillStyle = '#2e8b57';
    const rr = (a, b, w, h) => { ctx.beginPath(); ctx.roundRect(a, b, w, h, 8 * u); ctx.fill(); };
    rr(-9 * u, -78 * u, 18 * u, 78 * u); rr(-30 * u, -58 * u, 12 * u, 30 * u); rr(18 * u, -66 * u, 12 * u, 36 * u);
    ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(0, -82 * u, 7 * u, 0, 7); ctx.fill();
  } else if (type === 'mesa' || type === 'obsidian') { ctx.fillStyle = type === 'mesa' ? '#c96f4a' : '#241d26';
    ctx.beginPath(); ctx.moveTo(-52 * u, 0); ctx.lineTo(-34 * u, -58 * u); ctx.lineTo(30 * u, -58 * u);
    ctx.lineTo(52 * u, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = type === 'mesa' ? '#e08a5f' : '#3a2f42'; ctx.fillRect(-34 * u, -58 * u, 64 * u, 9 * u);
  } else if (type === 'mushroom') { ctx.fillStyle = '#fff3e0'; ctx.fillRect(-8 * u, -34 * u, 16 * u, 34 * u);
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(0, -34 * u, 34 * u, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff'; [[-16, -48], [8, -58], [20, -42]].forEach(([a, b]) => {
      ctx.beginPath(); ctx.arc(a * u, b * u, 6 * u, 0, 7); ctx.fill(); });
  } else if (type === 'lollipop') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -64 * u); ctx.stroke();
    const cols = ['#ff2e88', '#ffd60a', '#00c2ff', '#7bf1a8'];
    for (let i = 3; i >= 0; i--) { ctx.fillStyle = cols[i]; ctx.beginPath();
      ctx.arc(0, -82 * u, (12 + i * 9) * u, 0, 7); ctx.fill(); }
  } else if (type === 'cupcake') { ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.moveTo(-26 * u, 0); ctx.lineTo(-18 * u, -34 * u); ctx.lineTo(18 * u, -34 * u);
    ctx.lineTo(26 * u, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -42 * u, 28 * u, 16 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(0, -58 * u, 8 * u, 0, 7); ctx.fill();
  } else if (type === 'sign') { ctx.fillStyle = '#1a1a33'; ctx.fillRect(-4 * u, -70 * u, 8 * u, 70 * u);
    const cols = ['#ff2e88', '#00e5ff', '#ffd60a', '#7bf1a8'];
    const c = cols[Math.floor(Math.abs(x)) % 4];
    ctx.globalAlpha = 0.35; ctx.fillStyle = c;
    ctx.beginPath(); ctx.roundRect(-33 * u, -106 * u, 66 * u, 48 * u, 9 * u); ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.roundRect(-27 * u, -100 * u, 54 * u, 36 * u, 6 * u); ctx.fill();
    ctx.fillStyle = '#10102a'; ctx.font = '900 ' + Math.max(6, 19 * u) + 'px Trebuchet MS';
    ctx.textAlign = 'center'; ctx.fillText(['KART', 'GO!', '★', 'TURBO'][Math.floor(Math.abs(x)) % 4], 0, -74 * u);
  } else if (type === 'lamp' || type === 'antenna') { ctx.strokeStyle = '#9fb6ff'; ctx.lineWidth = 4 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -84 * u); ctx.stroke();
    ctx.globalAlpha = 0.32; ctx.fillStyle = '#ffe45e';
    ctx.beginPath(); ctx.arc(0, -88 * u, 19 * u, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(0, -88 * u, 8 * u, 0, 7); ctx.fill();
    if (type === 'antenna') { ctx.strokeStyle = '#5a6b9e'; ctx.beginPath();
      ctx.arc(0, -70 * u, 22 * u, 0.4, 2.6); ctx.stroke(); }
  } else if (type === 'snowman') { ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, -18 * u, 20 * u, 0, 7); ctx.arc(0, -48 * u, 14 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8500'; ctx.beginPath(); ctx.moveTo(0, -48 * u);
    ctx.lineTo(18 * u, -45 * u); ctx.lineTo(0, -42 * u); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-5 * u, -52 * u, 2.4 * u, 0, 7);
    ctx.arc(5 * u, -52 * u, 2.4 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.fillRect(-12 * u, -38 * u, 24 * u, 6 * u);
  } else if (type === 'ember') { ctx.globalAlpha = 0.3; ctx.fillStyle = '#ff8500'; ctx.beginPath(); ctx.ellipse(0, -24 * u, 26 * u, 34 * u, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#ff6d00';
    ctx.beginPath(); ctx.moveTo(0, -52 * u); ctx.quadraticCurveTo(20 * u, -18 * u, 12 * u, 0);
    ctx.lineTo(-12 * u, 0); ctx.quadraticCurveTo(-20 * u, -18 * u, 0, -52 * u); ctx.fill();
    ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.ellipse(0, -14 * u, 7 * u, 14 * u, 0, 0, 7); ctx.fill();
  } else if (type === 'crate') { ctx.fillStyle = '#5a6b9e'; ctx.fillRect(-26 * u, -42 * u, 52 * u, 42 * u);
    ctx.strokeStyle = '#caf0f8'; ctx.lineWidth = 3 * u; ctx.strokeRect(-26 * u, -42 * u, 52 * u, 42 * u);
    ctx.beginPath(); ctx.moveTo(-26 * u, -42 * u); ctx.lineTo(26 * u, 0);
    ctx.moveTo(26 * u, -42 * u); ctx.lineTo(-26 * u, 0); ctx.stroke();
  } else if (type === 'bamboo') {
    for (const [bx, bh, lean] of [[-20, 118, -4], [0, 138, 2], [19, 106, 6]]) {
      ctx.strokeStyle = '#3f9e4d'; ctx.lineWidth = 9 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx * u, 0); ctx.lineTo((bx + lean) * u, -bh * u); ctx.stroke();
      ctx.strokeStyle = '#2c7a3a'; ctx.lineWidth = 3 * u;
      for (let j = 1; j < 5; j++) { ctx.beginPath();
        ctx.moveTo((bx + lean * j / 5 - 5) * u, -bh * j / 5 * u);
        ctx.lineTo((bx + lean * j / 5 + 5) * u, -bh * j / 5 * u); ctx.stroke(); }
      ctx.fillStyle = '#57cc7a';
      for (let j = 0; j < 4; j++) { const a = -0.6 - j * 0.55;
        ctx.beginPath(); ctx.ellipse((bx + lean) * u + Math.cos(a) * 24 * u,
          -bh * u + Math.sin(a) * 12 * u, 20 * u, 6 * u, a, 0, 7); ctx.fill(); } }
  } else if (type === 'lantern') { ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -86 * u); ctx.lineTo(24 * u, -86 * u); ctx.stroke();
    const sway = Math.sin(t * 2.2 + x * 0.02) * 4 * u;
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2.4 * u;
    ctx.beginPath(); ctx.moveTo(24 * u, -86 * u); ctx.lineTo(24 * u + sway, -72 * u); ctx.stroke();
    ctx.globalAlpha = 0.3; ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(24 * u + sway, -58 * u, 27 * u, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        const lg = ctx.createRadialGradient(24 * u + sway, -58 * u, 2 * u, 24 * u + sway, -58 * u, 17 * u);
    lg.addColorStop(0, '#fff3b0'); lg.addColorStop(1, '#ff8500'); ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(24 * u + sway, -58 * u, 14 * u, 17 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c1121f';
    ctx.fillRect((17 + sway / u) * u, -77 * u, 14 * u, 5 * u);
    ctx.fillRect((17 + sway / u) * u, -44 * u, 14 * u, 5 * u);
  } else if (type === 'crystal') {
    const shard = (bx, bh, bw, lean, col) => { ctx.fillStyle = col; ctx.beginPath();
      ctx.moveTo((bx - bw) * u, 0); ctx.lineTo((bx + lean) * u, -bh * u); ctx.lineTo((bx + bw) * u, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath();
      ctx.moveTo((bx + lean) * u, -bh * u); ctx.lineTo((bx + bw * 0.3) * u, 0);
      ctx.lineTo(bx * u, 0); ctx.closePath(); ctx.fill(); };
    ctx.globalAlpha = 0.26; ctx.fillStyle = '#c77dff'; ctx.beginPath(); ctx.ellipse(2 * u, -48 * u, 46 * u, 58 * u, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    shard(-18, 74, 15, -8, '#7b2cbf'); shard(4, 112, 19, 4, '#9d4edd'); shard(24, 62, 13, 10, '#c77dff');
  } else if (type === 'coral') {
    ctx.globalAlpha = 0.22; ctx.fillStyle = '#ff8fab'; ctx.beginPath();
    ctx.ellipse(0, -42 * u, 48 * u, 52 * u, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    const branch = (bx, bh, lean, col, wdt) => { ctx.strokeStyle = col;
      ctx.lineWidth = wdt * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx * u, 0);
      ctx.quadraticCurveTo((bx + lean * 0.4) * u, -bh * 0.55 * u, (bx + lean) * u, -bh * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((bx + lean * 0.55) * u, -bh * 0.6 * u);
      ctx.lineTo((bx + lean + 17) * u, -bh * 0.86 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((bx + lean * 0.35) * u, -bh * 0.42 * u);
      ctx.lineTo((bx + lean - 16) * u, -bh * 0.68 * u); ctx.stroke(); };
    branch(-20, 66, -12, '#ff7b6b', 11); branch(2, 92, 6, '#ff5d8f', 13);
    branch(24, 58, 14, '#ffb703', 10);
    ctx.fillStyle = '#ffe5ec';
    [[-32, -66], [8, -92], [38, -58], [-4, -52]].forEach(([a, b]) => {
      ctx.beginPath(); ctx.arc(a * u, b * u, 5.5 * u, 0, 7); ctx.fill(); });
  } else if (type === 'kelp') {
    for (const [bx, bh, col] of [[-18, 104, '#2a9d5f'], [0, 132, '#37b24d'], [18, 92, '#1f7a45']]) {
      ctx.strokeStyle = col; ctx.lineWidth = 10 * u; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(bx * u, 0);
      for (let j = 1; j <= 4; j++) ctx.lineTo((bx + Math.sin(t * 1.8 + j * 1.4 + bx) * 9) * u, -bh * j / 4 * u);
      ctx.stroke();
      ctx.fillStyle = col;
      for (let j = 1; j <= 3; j++) { ctx.beginPath();
        ctx.ellipse((bx + Math.sin(t * 1.8 + j * 1.4 + bx) * 9 + 12) * u, -bh * j / 4 * u,
          13 * u, 5 * u, -0.6, 0, 7); ctx.fill(); } }
  } else if (type === 'tower') {
    ctx.fillStyle = '#6b6480'; ctx.fillRect(-24 * u, -92 * u, 48 * u, 92 * u);
    ctx.fillStyle = '#57506b';
    for (let j = 0; j < 4; j++) ctx.fillRect(-24 * u, (-92 + j * 24) * u, 48 * u, 4 * u);
    ctx.fillStyle = '#7b2cbf'; ctx.beginPath();
    ctx.moveTo(-32 * u, -92 * u); ctx.lineTo(0, -138 * u); ctx.lineTo(32 * u, -92 * u);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(0, -138 * u); ctx.lineTo(0, -154 * u); ctx.stroke();
    ctx.fillStyle = '#e63946'; ctx.beginPath();
    ctx.moveTo(0, -154 * u); ctx.lineTo(24 * u, -148 * u); ctx.lineTo(0, -141 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe45e'; ctx.beginPath(); ctx.roundRect(-8 * u, -76 * u, 16 * u, 24 * u, 7 * u); ctx.fill();
    ctx.fillStyle = '#2b1b4d'; ctx.beginPath(); ctx.roundRect(-9 * u, -34 * u, 18 * u, 34 * u, 8 * u); ctx.fill();
  } else if (type === 'torch') { ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 6 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62 * u); ctx.stroke();
    ctx.fillStyle = '#6c757d'; ctx.beginPath();
    ctx.moveTo(-11 * u, -62 * u); ctx.lineTo(11 * u, -62 * u); ctx.lineTo(6 * u, -48 * u);
    ctx.lineTo(-6 * u, -48 * u); ctx.closePath(); ctx.fill();
    const fl = Math.sin(t * 13 + x * 0.05) * 3 * u;
    ctx.globalAlpha = 0.3; ctx.fillStyle = '#ffb703'; ctx.beginPath();
    ctx.arc(fl, -76 * u, 30 * u, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#ff8500'; ctx.beginPath();
    ctx.moveTo(fl, -96 * u); ctx.quadraticCurveTo(13 * u, -72 * u, 8 * u, -60 * u);
    ctx.lineTo(-8 * u, -60 * u); ctx.quadraticCurveTo(-13 * u, -72 * u, fl, -96 * u); ctx.fill();
    ctx.fillStyle = '#ffd60a'; ctx.beginPath();
    ctx.ellipse(fl, -70 * u, 5.5 * u, 11 * u, 0, 0, 7); ctx.fill();
  } else if (type === 'glowshroom') { ctx.fillStyle = '#e0c3fc';
    ctx.fillRect(-6 * u, -30 * u, 12 * u, 30 * u); ctx.fillRect(12 * u, -18 * u, 8 * u, 18 * u);
    ctx.globalAlpha = 0.28; ctx.fillStyle = '#00e5ff'; ctx.beginPath(); ctx.arc(0, -34 * u, 38 * u, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#48cae4';
    ctx.beginPath(); ctx.arc(0, -30 * u, 27 * u, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c77dff'; ctx.beginPath(); ctx.arc(16 * u, -18 * u, 16 * u, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    [[-12, -42], [6, -50], [16, -28]].forEach(([a, b]) => {
      ctx.beginPath(); ctx.arc(a * u, b * u, 3.6 * u, 0, 7); ctx.fill(); });
  }
  ctx.restore();
}
function drawKart(r, x, y, w, t, steerVis) {
  // w = kart width px; origin at ground centre under kart
  const shrink = r.megaT > 0 ? 1.42 : r.shrinkT > 0 ? 0.55 : 1;
  const air = r.airT > 0 ? Math.sin(clamp(r.airT, 0, 1) * Math.PI) * w * 0.34 : 0;
  ctx.save(); ctx.translate(x, y);
  if (r.megaT > 0) { ctx.strokeStyle = 'rgba(255,214,10,.75)'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.ellipse(0, -w * 0.52, w * 0.78, w * 0.72, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.52 * shrink, w * 0.11, 0, 0, 7); ctx.fill();
  ctx.translate(0, -air);
  ctx.scale(shrink, shrink);
  if (r.spinT > 0) ctx.rotate(Math.sin(t * 22) * 0.5);
  else ctx.rotate((steerVis || 0) * 0.06);
  const u = w / 100;
  const body = r.color, suit = r.def.suit, fur = r.def.color;
  // exhaust flames
  if (r.boostT > 0 || r.rocketT > 0) for (const s of [-1, 1]) {
    const fl = (16 + Math.random() * 16) * u;
    const fg = ctx.createLinearGradient(s * 20 * u, -12 * u, s * 20 * u, -12 * u + fl);
    fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.4, '#ff8500'); fg.addColorStop(1, 'rgba(255,46,136,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(s * 14 * u, -12 * u);
    ctx.lineTo(s * 27 * u, -12 * u); ctx.lineTo(s * 20 * u, -12 * u + fl); ctx.closePath(); ctx.fill(); }
  // wheels
  for (const [wx, wy, wr] of [[-40, -13, 15], [40, -13, 15], [-33, -30, 11], [33, -30, 11]]) {
    ctx.fillStyle = '#1b1b22'; ctx.beginPath(); ctx.ellipse(wx * u, wy * u, wr * 0.72 * u, wr * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.ellipse(wx * u, wy * u, wr * 0.34 * u, wr * 0.48 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(wx * u, wy * u, wr * 0.16 * u, wr * 0.22 * u, 0, 0, 7); ctx.fill(); }
  // body shell
  const bg = ctx.createLinearGradient(0, -58 * u, 0, -6 * u);
  bg.addColorStop(0, body); bg.addColorStop(1, shade(body, -38));
  ctx.fillStyle = bg; ctx.beginPath();
  ctx.moveTo(-42 * u, -10 * u); ctx.quadraticCurveTo(-46 * u, -34 * u, -30 * u, -40 * u);
  ctx.lineTo(-17 * u, -46 * u); ctx.lineTo(17 * u, -46 * u); ctx.lineTo(30 * u, -40 * u);
  ctx.quadraticCurveTo(46 * u, -34 * u, 42 * u, -10 * u); ctx.quadraticCurveTo(0, -2 * u, -42 * u, -10 * u);
  ctx.fill(); ctx.strokeStyle = 'rgba(10,10,30,.35)'; ctx.lineWidth = 2 * u; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath();   // racing stripe
  ctx.moveTo(-7 * u, -46 * u); ctx.lineTo(7 * u, -46 * u); ctx.lineTo(10 * u, -8 * u);
  ctx.lineTo(-10 * u, -8 * u); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#22222e'; ctx.beginPath(); ctx.roundRect(-19 * u, -50 * u, 38 * u, 16 * u, 6 * u); ctx.fill(); // seat
  // spoiler
  ctx.fillStyle = shade(body, -18); ctx.fillRect(-40 * u, -64 * u, 80 * u, 8 * u);
  ctx.fillRect(-34 * u, -58 * u, 7 * u, 16 * u); ctx.fillRect(27 * u, -58 * u, 7 * u, 16 * u);
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '900 ' + Math.max(5, 9 * u) + 'px Trebuchet MS';
  ctx.textAlign = 'center'; if (w > 60) ctx.fillText(r.def.name.toUpperCase(), 0, -57.5 * u);
  // driver + fluttering scarf
  ctx.fillStyle = shade(suit, 46);
  for (const s of [-1, 1]) { const wav = Math.sin(t * 11 + r.slot * 2 + s) * 5 * u;
    ctx.beginPath(); ctx.moveTo(s * 6 * u, -68 * u);
    ctx.quadraticCurveTo(s * 22 * u, -62 * u + wav, s * 30 * u, -48 * u + wav * 1.6);
    ctx.lineTo(s * 20 * u, -44 * u + wav); ctx.quadraticCurveTo(s * 12 * u, -54 * u, s * 4 * u, -58 * u);
    ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = suit; ctx.beginPath(); ctx.ellipse(0, -56 * u, 17 * u, 15 * u, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = suit; ctx.lineWidth = 9 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14 * u, -58 * u); ctx.lineTo(-24 * u, -44 * u);
  ctx.moveTo(14 * u, -58 * u); ctx.lineTo(24 * u, -44 * u); ctx.stroke();
  ctx.strokeStyle = '#22222e'; ctx.lineWidth = 5 * u;                       // steering wheel
  ctx.beginPath(); ctx.ellipse(0, -46 * u, 15 * u, 6 * u, 0, 0, 7); ctx.stroke();
  // head + helmet + species ears
  ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(0, -80 * u, 17 * u, 0, 7); ctx.fill();
  const sp = r.def.species;
  for (const s of [-1, 1]) {
    if (sp === 'Rabbit') { ctx.beginPath();
      ctx.ellipse(s * 9 * u, -112 * u, 6 * u, 20 * u, s * 0.18, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb6c9'; ctx.beginPath();
      ctx.ellipse(s * 9 * u, -112 * u, 3 * u, 14 * u, s * 0.18, 0, 7); ctx.fill(); ctx.fillStyle = fur; }
    else if (sp === 'Panda' || sp === 'Bear' || sp === 'Koala' || sp === 'Hippo') {
      ctx.fillStyle = sp === 'Panda' ? '#212529' : fur; ctx.beginPath();
      ctx.arc(s * 14 * u, -94 * u, (sp === 'Koala' ? 9 : 7.5) * u, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb6c9'; ctx.beginPath(); ctx.arc(s * 14 * u, -94 * u, 3.6 * u, 0, 7); ctx.fill();
      ctx.fillStyle = fur; }
    else if (sp === 'Giraffe') { ctx.strokeStyle = fur; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * 8 * u, -94 * u); ctx.lineTo(s * 11 * u, -108 * u); ctx.stroke();
      ctx.fillStyle = '#9d4edd'; ctx.beginPath(); ctx.arc(s * 11 * u, -110 * u, 4.6 * u, 0, 7); ctx.fill();
      ctx.fillStyle = fur; }
    else if (sp === 'Robot') { ctx.strokeStyle = '#6c757d'; ctx.lineWidth = 3.4 * u;
      ctx.beginPath(); ctx.moveTo(0, -96 * u); ctx.lineTo(0, -112 * u); ctx.stroke();
      ctx.fillStyle = '#ff2e88';
      ctx.beginPath(); ctx.arc(0, -115 * u, 4.4 * u, 0, 7); ctx.fill();
      ctx.fillStyle = fur; break; }
    else if (sp === 'Hedgehog') { ctx.fillStyle = '#6f4e37';
      for (let k = 0; k < 5; k++) { const a = Math.PI * (0.08 + k * 0.21);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 13 * u, -80 * u - Math.sin(a) * 13 * u);
        ctx.lineTo(Math.cos(a) * 27 * u, -80 * u - Math.sin(a) * 27 * u);
        ctx.lineTo(Math.cos(a + 0.24) * 14 * u, -80 * u - Math.sin(a + 0.24) * 14 * u);
        ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = fur; break; }
    else if (sp === 'Elephant') { ctx.fillStyle = fur; ctx.beginPath();
      ctx.ellipse(s * 19 * u, -78 * u, 10 * u, 15 * u, s * 0.25, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb6c9'; ctx.beginPath();
      ctx.ellipse(s * 20 * u, -78 * u, 5.5 * u, 10 * u, s * 0.25, 0, 7); ctx.fill();
      ctx.fillStyle = fur; }
    else if (sp === 'Shark') { ctx.fillStyle = fur; ctx.beginPath();
      ctx.moveTo(-4 * u, -95 * u); ctx.quadraticCurveTo(2 * u, -118 * u, 14 * u, -108 * u);
      ctx.quadraticCurveTo(6 * u, -100 * u, 6 * u, -94 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8f4fc'; ctx.beginPath(); ctx.ellipse(0, -72 * u, 10 * u, 6 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = fur; break; }
    else if (sp === 'Axolotl') { ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 4.4 * u;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) { ctx.beginPath();
        ctx.moveTo(s * 14 * u, (-88 + k * 8) * u);
        ctx.quadraticCurveTo(s * 26 * u, (-92 + k * 9) * u, s * 30 * u, (-84 + k * 10) * u);
        ctx.stroke(); }
      ctx.fillStyle = fur; }
    else if (sp === 'Penguin' || sp === 'Frog') { /* smooth heads */ }
    else { ctx.beginPath();                                                // pointy ears
      ctx.moveTo(s * 8 * u, -93 * u); ctx.lineTo(s * 15 * u, -110 * u); ctx.lineTo(s * 18 * u, -90 * u);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb6c9'; ctx.beginPath(); ctx.moveTo(s * 11 * u, -94 * u);
      ctx.lineTo(s * 14.5 * u, -104 * u); ctx.lineTo(s * 16 * u, -92 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = fur; } }
  const hg = ctx.createLinearGradient(0, -100 * u, 0, -72 * u);
  hg.addColorStop(0, suit); hg.addColorStop(1, shade(suit, -30));
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, -82 * u, 18.5 * u, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(-3.5 * u, -101 * u, 7 * u, 15 * u);
  ctx.fillStyle = '#22222e'; ctx.beginPath();                              // eyes (back of head: goggle strap)
  ctx.fillRect(-17 * u, -84 * u, 34 * u, 5 * u);
  if (r.starT > 0) { ctx.fillStyle = '#ffd60a';
    for (let i = 0; i < 7; i++) { const a = t * 6 + i * 0.9;
      star(Math.cos(a) * 52 * u, -48 * u + Math.sin(a) * 34 * u, 7 * u); } }
  if (r.shield) { ctx.strokeStyle = 'rgba(123,241,255,.85)'; ctx.lineWidth = 3.5 * u;
    ctx.fillStyle = 'rgba(123,241,255,.16)'; ctx.beginPath();
    ctx.ellipse(0, -52 * u, 56 * u, 58 * u, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  if (race && race.mode === 'battle') for (let i = 0; i < r.balloons; i++) {
    const bx = (i - 1) * 24 * u, by = -128 * u + Math.sin(t * 3 + i * 2) * 4 * u;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.moveTo(0, -70 * u); ctx.lineTo(bx, by + 14 * u); ctx.stroke();
    ctx.fillStyle = ['#ff2e88', '#00c2ff', '#ffd60a'][i]; ctx.beginPath();
    ctx.ellipse(bx, by, 13 * u, 16 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath();
    ctx.ellipse(bx - 4 * u, by - 6 * u, 4 * u, 6 * u, -0.4, 0, 7); ctx.fill(); }
  ctx.restore();
}
function star(x, y, r) { ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.closePath(); ctx.fill(); }
function shade(hex, amt) { const n = parseInt(hex.slice(1), 16);
  const f = (v) => clamp(v + amt, 0, 255);
  return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }

function render(t) {
  if (!race) return;
  const track = race.track, p = race.player;
  drawSky(track, t);
  const camPos = ((p.progress % trackLength) + trackLength) % trackLength;
  const camZ = camPos - PLAYER_Z;
  const baseSeg = segAt(camPos);
  const basePct = (camPos % SEG_LEN) / SEG_LEN;
  const playerSeg = segAt(p.progress + PLAYER_Z);
  const playerPct = (((p.progress + PLAYER_Z) % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  let maxy = H, x = 0, dx = -(baseSeg.curve * basePct);
  const camX = p.x * ROAD_W;
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    const looped = seg.index < baseSeg.index;
    const fog = Math.pow(n / DRAW_DIST, 2.2) * 0.82;
    seg.looped = looped; seg.fog = fog;
    const zOff = looped ? trackLength : 0;
    project(seg.p1, camX - x, playerY + CAM_H, camZ - zOff);
    project(seg.p2, camX - x - dx, playerY + CAM_H, camZ - zOff);
    x += dx; dx += seg.curve;
    seg.clip = maxy;
    if (seg.p1.cam.z <= CAM_DEPTH || seg.p2.scr.y >= seg.p1.scr.y || seg.p2.scr.y >= maxy) continue;
    drawn.push(seg);
    const alt = Math.floor(seg.index / 3) % 2 === 0;
    const ground = alt ? track.ground : track.ground2;
    ctx.fillStyle = ground; ctx.fillRect(0, seg.p2.scr.y, W, seg.p1.scr.y - seg.p2.scr.y);
    const r1 = seg.p1.scr.w / 7, r2 = seg.p2.scr.w / 7;
    poly(seg.p1.scr.x - seg.p1.scr.w - r1, seg.p1.scr.y, seg.p1.scr.x - seg.p1.scr.w, seg.p1.scr.y,
      seg.p2.scr.x - seg.p2.scr.w, seg.p2.scr.y, seg.p2.scr.x - seg.p2.scr.w - r2, seg.p2.scr.y,
      track.rumble[alt ? 0 : 1]);
    poly(seg.p1.scr.x + seg.p1.scr.w + r1, seg.p1.scr.y, seg.p1.scr.x + seg.p1.scr.w, seg.p1.scr.y,
      seg.p2.scr.x + seg.p2.scr.w, seg.p2.scr.y, seg.p2.scr.x + seg.p2.scr.w + r2, seg.p2.scr.y,
      track.rumble[alt ? 0 : 1]);
    const isStart = seg.index < 2;
    poly(seg.p1.scr.x - seg.p1.scr.w, seg.p1.scr.y, seg.p1.scr.x + seg.p1.scr.w, seg.p1.scr.y,
      seg.p2.scr.x + seg.p2.scr.w, seg.p2.scr.y, seg.p2.scr.x - seg.p2.scr.w, seg.p2.scr.y,
      isStart ? '#f8f9fa' : alt ? track.road : track.road2);
    // bright edge lines + asphalt/ground speckle texture (deterministic per segment)
    const segH = seg.p1.scr.y - seg.p2.scr.y;
    if (!isStart && segH > 3) { const ew1 = Math.max(1, seg.p1.scr.w * 0.016), ew2 = Math.max(1, seg.p2.scr.w * 0.016);
      for (const side of [-1, 1])
        poly(seg.p1.scr.x + side * seg.p1.scr.w * 0.965 - ew1, seg.p1.scr.y,
          seg.p1.scr.x + side * seg.p1.scr.w * 0.965 + ew1, seg.p1.scr.y,
          seg.p2.scr.x + side * seg.p2.scr.w * 0.965 + ew2, seg.p2.scr.y,
          seg.p2.scr.x + side * seg.p2.scr.w * 0.965 - ew2, seg.p2.scr.y, 'rgba(255,255,255,.75)'); }
    if (segH > 12) { const hh = (seg.index * 2654435761) >>> 0;
      ctx.fillStyle = 'rgba(0,0,0,.16)';
      for (let k = 0; k < 3; k++) { const fx = ((hh >> (k * 7)) & 127) / 127 - 0.5;
        const fy = ((hh >> (k * 5 + 3)) & 63) / 63;
        const yy = seg.p2.scr.y + segH * fy, ww = lerp(seg.p2.scr.w, seg.p1.scr.w, fy);
        ctx.fillRect(lerp(seg.p2.scr.x, seg.p1.scr.x, fy) + fx * 1.7 * ww, yy,
          Math.max(1.5, ww * 0.03), Math.max(1, segH * 0.16)); }
      ctx.fillStyle = 'rgba(255,255,255,.13)';
      for (let k = 0; k < 2; k++) { const fx = ((hh >> (k * 9 + 2)) & 127) / 127 - 0.5;
        const fy = ((hh >> (k * 6 + 1)) & 63) / 63;
        const yy = seg.p2.scr.y + segH * fy, ww = lerp(seg.p2.scr.w, seg.p1.scr.w, fy);
        ctx.fillRect(lerp(seg.p2.scr.x, seg.p1.scr.x, fy) + fx * 1.8 * ww, yy,
          Math.max(1.5, ww * 0.035), Math.max(1, segH * 0.14)); } }
    if (isStart) { for (let i = 0; i < 8; i++) if ((i + seg.index) % 2 === 0) {
        const fx1 = seg.p1.scr.x - seg.p1.scr.w + i * seg.p1.scr.w / 4;
        const fx2 = seg.p2.scr.x - seg.p2.scr.w + i * seg.p2.scr.w / 4;
        poly(fx1, seg.p1.scr.y, fx1 + seg.p1.scr.w / 4, seg.p1.scr.y,
          fx2 + seg.p2.scr.w / 4, seg.p2.scr.y, fx2, seg.p2.scr.y, '#15151f'); } }
    else if (alt) { const lw1 = seg.p1.scr.w * 0.018, lw2 = seg.p2.scr.w * 0.018;
      for (const lane of [-0.5, 0, 0.5])
        poly(seg.p1.scr.x + lane * seg.p1.scr.w - lw1, seg.p1.scr.y,
          seg.p1.scr.x + lane * seg.p1.scr.w + lw1, seg.p1.scr.y,
          seg.p2.scr.x + lane * seg.p2.scr.w + lw2, seg.p2.scr.y,
          seg.p2.scr.x + lane * seg.p2.scr.w - lw2, seg.p2.scr.y, track.lane); }
    if (seg.ramp) { ctx.fillStyle = '#ffd60a';
      poly(seg.p1.scr.x - seg.p1.scr.w * 0.5, seg.p1.scr.y, seg.p1.scr.x + seg.p1.scr.w * 0.5, seg.p1.scr.y,
        seg.p2.scr.x + seg.p2.scr.w * 0.5, seg.p2.scr.y, seg.p2.scr.x - seg.p2.scr.w * 0.5, seg.p2.scr.y, '#ffb703');
      ctx.fillStyle = '#15151f'; ctx.font = '900 ' + Math.max(4, seg.p1.scr.w * 0.09) + 'px Trebuchet MS';
      ctx.textAlign = 'center'; ctx.fillText('▲▲▲', seg.p1.scr.x, seg.p1.scr.y); }
    if (fog > 0.02) { ctx.fillStyle = 'rgba(' + hexRgb(track.sky[1]) + ',' + fog.toFixed(3) + ')';
      ctx.fillRect(0, seg.p2.scr.y, W, seg.p1.scr.y - seg.p2.scr.y); }
    maxy = seg.p1.scr.y;
  }
  // sprites / pickups / racers, far to near
  const ghost = ghostAt();
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const scale = seg.p1.scr.scale;
    if (seg.index === 4 && seg.p1.scr.w > 30) {          // start/finish gantry arch
      const gw = seg.p1.scr.w, gx = seg.p1.scr.x, gy = seg.p1.scr.y, gh = gw * 0.92;
      for (const side of [-1, 1]) { const px = gx + side * gw * 1.18;
        ctx.fillStyle = '#22222e'; ctx.fillRect(px - gw * 0.045, gy - gh, gw * 0.09, gh);
        ctx.fillStyle = '#ffd60a'; ctx.fillRect(px - gw * 0.045, gy - gh, gw * 0.09, gh * 0.1);
        ctx.beginPath(); ctx.arc(px, gy - gh - gw * 0.05, gw * 0.07, 0, 7); ctx.fill(); }
      const by = gy - gh, bh = gw * 0.21;
      ctx.fillStyle = '#14213d'; ctx.fillRect(gx - gw * 1.24, by, gw * 2.48, bh);
      const sq = bh / 2;
      for (let i = 0; i < Math.floor(gw * 2.48 / sq); i++) for (let j = 0; j < 2; j++)
        if ((i + j) % 2 === 0) { ctx.fillStyle = '#f8f9fa';
          ctx.fillRect(gx - gw * 1.24 + i * sq, by + j * sq, sq, sq); }
      if (gw > 90) { ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#14213d'; ctx.lineWidth = bh * 0.14;
        ctx.font = '900 italic ' + bh * 0.62 + 'px Trebuchet MS'; ctx.textAlign = 'center';
        ctx.strokeText('TURBO TUMBLE KART', gx, by + bh * 0.72);
        ctx.fillText('TURBO TUMBLE KART', gx, by + bh * 0.72); } }
    for (const spr of seg.sprites) {
      const sx = seg.p1.scr.x + scale * spr.offset * ROAD_W * W / 2;
      const size = scale * W / 2 * 950 * spr.scale;
      if (size > 4 && sx > -size && sx < W + size) drawProp(spr.type, sx, seg.p1.scr.y, size, t);
    }
    if (seg.boxes) for (const b of seg.boxes) if (b.active) {
      const bx = seg.p1.scr.x + scale * b.x * ROAD_W * W / 2;
      const s = scale * W / 2 * 400;
      if (s > 5 && s < 150) drawItemBox(bx, seg.p1.scr.y - s * 0.55 + Math.sin(t * 4 + seg.index) * s * 0.08, s, t);
    }
    if (seg.coins) for (const c of seg.coins) if (c.active) {
      const cxp = seg.p1.scr.x + scale * c.x * ROAD_W * W / 2;
      const s = scale * W / 2 * 230;
      if (s > 4 && s < 95) { ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#e09f00'; ctx.lineWidth = Math.max(1, s * 0.08);
        ctx.beginPath(); ctx.ellipse(cxp, seg.p1.scr.y - s * 0.5, Math.abs(Math.cos(t * 5 + seg.index)) * s * 0.42 + s * 0.08, s * 0.5, 0, 0, 7);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#b25f00'; ctx.font = '900 ' + Math.max(5, s * 0.62) + 'px Trebuchet MS';
        ctx.textAlign = 'center'; ctx.fillText('★', cxp, seg.p1.scr.y - s * 0.28); } }
    for (const hz of race.hazards) if (hz.active && segAt(hz.z) === seg) {
      const hx = seg.p1.scr.x + scale * hz.x * ROAD_W * W / 2, s = scale * W / 2 * 350;
      if (s > 5) { ctx.font = Math.max(6, s) + 'px serif'; ctx.textAlign = 'center';
        ctx.fillText(hz.type === 'banana' ? '🍌' : hz.type === 'oil' ? '🖤' : '🎁', hx, seg.p1.scr.y); } }
    for (const pr of race.projectiles) if (segAt(pr.z) === seg) {
      const px = seg.p1.scr.x + scale * pr.x * ROAD_W * W / 2, s = scale * W / 2 * 440;
      if (s > 5) { ctx.font = Math.max(6, s) + 'px serif'; ctx.textAlign = 'center';
        ctx.fillText({ orb: '🔮', bomb: '💣', bee: '🐝', frost: '❄️' }[pr.type], px,
          seg.p1.scr.y - s * 0.4 + (pr.type === 'bee' ? Math.sin(t * 18) * s * 0.12 : 0)); } }
    for (const r of race.racers) { if (r.isPlayer || r.eliminated) continue;
      const rel = r.progress - p.progress;
      if (rel > -SEG_LEN * 1.5 && rel < SEG_LEN * DRAW_DIST && segAt(r.progress) === seg) {
        const rx = seg.p1.scr.x + scale * r.x * ROAD_W * W / 2;
        const kw = scale * W / 2 * 640;
        if (kw > 7) { drawKart(r, rx, seg.p1.scr.y, kw, t, 0);
          if (kw > 46 && screen !== 'menu') { ctx.font = '900 ' + clamp(kw * 0.17, 10, 19) + 'px Trebuchet MS';
            ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.65)';
            const label = (standings().indexOf(r) + 1) + ' ' + r.def.name;
            ctx.strokeText(label, rx, seg.p1.scr.y - kw * 1.32);
            ctx.fillStyle = '#fff'; ctx.fillText(label, rx, seg.p1.scr.y - kw * 1.32); } } } }
    if (ghost && segAt(ghost.progress) === seg) {
      const gx = seg.p1.scr.x + scale * ghost.x * ROAD_W * W / 2;
      const kw = scale * W / 2 * 640;
      if (kw > 7) { ctx.globalAlpha = 0.42;
        drawKart({ ...p, color: '#caf0f8', spinT: 0, starT: 0, shield: false, boostT: 0,
          shrinkT: 0, airT: 0, balloons: 0 }, gx, seg.p1.scr.y, kw, t, 0);
        ctx.globalAlpha = 1; } }
  }
  // particles
  for (const pt of race.particles) { const seg = segAt(pt.z);
    if (!drawn.includes(seg)) continue;
    const scale = seg.p1.scr.scale;
    const px = seg.p1.scr.x + scale * pt.x * ROAD_W * W / 2;
    const s = scale * W / 2 * 300;
    ctx.globalAlpha = clamp(pt.life, 0, 1) * (pt.smoke ? 0.55 : 1); ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(px, seg.p1.scr.y - s * pt.h,
      Math.max(1.5, s * (pt.smoke ? 0.30 : 0.16)), 0, 7); ctx.fill();
    ctx.globalAlpha = 1; }
  drawAmbient(track, t);
  // player kart, big and centred
  const steerVis = (keys.ArrowLeft || keys.KeyA ? -1 : 0) + (keys.ArrowRight || keys.KeyD ? 1 : 0);
  const bounce = Math.sin(t * 26) * (p.speed / MAX_SPEED) * 3;
  drawKart(p, W / 2 + steerVis * 14, H - 22 + bounce, 362, t, steerVis);
  if (p.boostT > 0 || p.rocketT > 0 || p.speed > MAX_SPEED * 1.02) {
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + t * 2;
      const r1 = 300 + (i * 67 % 160), r2 = r1 + 90;
      ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2 * 0.62); ctx.stroke(); } }
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,20,.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
function hexRgb(hex) { const n = parseInt(hex.slice(1), 16);
  return (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255); }
function drawItemBox(x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 3.2) * 0.14);
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(0,229,255,.92)'); g.addColorStop(0.5, 'rgba(123,241,168,.92)');
  g.addColorStop(1, 'rgba(255,214,10,.92)');
  ctx.fillStyle = g; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#14213d'; ctx.font = '900 ' + s * 0.72 + 'px Trebuchet MS';
  ctx.textAlign = 'center'; ctx.fillText('?', 0, s * 0.27);
  ctx.restore();
}
function ghostAt() { if (!race || race.mode !== 'tt' || !race.ghost) return null;
  const pts = race.ghost.pts; if (!pts.length) return null;
  let lo = 0, hi = pts.length - 1;
  if (race.time > pts[hi][0]) return null;
  while (lo < hi) { const mid = (lo + hi) >> 1; pts[mid][0] < race.time ? lo = mid + 1 : hi = mid; }
  return { progress: pts[lo][1], x: pts[lo][2] }; }

/* ---------------- HUD ---------------- */
let hudTick = 0;
function updateItemHud() { const p = race && race.player;
  const box = $('hud-item');
  if (!p) return;
  if (p.itemRollT > 0) { box.classList.add('rolling'); box.classList.remove('held');
    $('item-icon').textContent = ITEMS[Math.floor(Math.random() * ITEMS.length)].icon;
    $('item-name').textContent = 'ROLLING…'; }
  else if (p.item) { box.classList.remove('rolling'); box.classList.add('held');
    const it = ITEMS.find((i) => i.id === p.item);
    $('item-icon').textContent = it.icon; $('item-name').textContent = it.name + ' · SPACE'; }
  else { box.classList.remove('rolling'); box.classList.remove('held'); $('item-icon').textContent = '◇';
    $('item-name').textContent = race.mode === 'tt' ? 'NO ITEMS' : 'GET A ? BOX'; } }
function updateHud(force) {
  if (!race) return;
  const p = race.player;
  if (screen === 'countdown') $('hud-count').textContent =
    race.countT > 0.35 ? Math.ceil(race.countT - 0.35) : 'GO!';
  else $('hud-count').textContent = '';
  if (!force && (++hudTick % 3)) { if (p.itemRollT > 0) updateItemHud(); return; }
  const order = race.mode === 'battle'
    ? [...race.racers].sort((a, b) => (b.balloons - a.balloons) || (b.progress - a.progress))
    : race.mode === 'coinrush'
    ? [...race.racers].sort((a, b) => (b.coinScore - a.coinScore) || (b.progress - a.progress))
    : race.mode === 'drift'
    ? [...race.racers].sort((a, b) => (b.driftScore - a.driftScore) || (b.progress - a.progress))
    : standings();
  const pos = order.indexOf(p) + 1;
  $('hud-pos').innerHTML = pos + '<small>' + ordinal(pos) + ' / ' + race.racers.length + '</small>';
  $('hud-lap').firstChild.textContent = race.mode === 'battle'
    ? '🎈 ' + p.balloons + ' · ' + Math.max(0, race.battleTimer).toFixed(0) + 's'
    : race.mode === 'coinrush'
    ? '🪙 ' + p.coinScore + ' · ' + Math.max(0, race.coinTimer).toFixed(0) + 's'
    : race.mode === 'drift'
    ? '🌀 ' + Math.round(p.driftScore) + ' pts · ' + Math.max(0, race.driftTimer).toFixed(0) + 's'
    : race.mode === 'ko' ? '💥 KO in ' + Math.max(0, race.koTimer).toFixed(0) + 's'
    : 'LAP ' + Math.min(p.lap, race.laps) + '/' + race.laps;
  $('hud-time').textContent = fmtTime(race.time) + ' · best ' + fmtTime(p.bestLap);
  $('hud-speed').innerHTML = Math.round(p.speed / MAX_SPEED * 148) + '<small> km/h</small>';
  $('hud-coins').textContent = '🪙 ' + p.coins + '/10';
  $('driftfill').style.width = clamp((p.driftCharge || 0) / 2.2 * 100, 0, 100) + '%';
  $('hud-msg').textContent = race.msgT > 0 ? race.msg : '';
  $('hud-tower').innerHTML = order.map((r, i) =>
    '<div class="' + (r.isPlayer ? 'me' : r.eliminated ? 'out' : '') + '">' + (i + 1) + '. ' +
    r.def.name + (race.mode === 'battle' ? ' ' + '🎈'.repeat(Math.max(0, r.balloons))
      : race.mode === 'coinrush' ? ' 🪙' + r.coinScore
      : race.mode === 'drift' ? ' 🌀' + Math.round(r.driftScore) : '') +
    (r.starT > 0 ? ' ⭐' : '') + (r.megaT > 0 ? ' 👑' : '') + (r.shrinkT > 0 ? ' ⚡' : '') + '</div>').join('');
  if (p.itemRollT > 0) updateItemHud();
  drawMinimap(order);
}
function drawMinimap(order) {
  const c = $('minimap').getContext('2d');
  c.clearRect(0, 0, 150, 110);
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5; c.lineJoin = 'round';
  c.beginPath(); minimapPts.forEach((pt, i) => i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]));
  c.closePath(); c.stroke();
  c.strokeStyle = '#3a4a7a'; c.lineWidth = 2.4; c.stroke();
  for (const r of race.racers) { if (r.eliminated) continue;
    const frac = ((r.progress % trackLength) + trackLength) % trackLength / trackLength;
    const pt = minimapPts[Math.floor(frac * minimapPts.length) % minimapPts.length];
    c.fillStyle = r.isPlayer ? '#ffd60a' : r.def.color;
    c.beginPath(); c.arc(pt[0], pt[1], r.isPlayer ? 4.6 : 3, 0, 7); c.fill();
    if (r.isPlayer) { c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke(); } }
}

/* ---------------- menu wiring ---------------- */
function cardBtn(parent, id, title, sub, group, onclick) {
  const b = document.createElement('button'); b.className = 'card'; b.dataset.id = id;
  b.innerHTML = '<div class="t">' + title + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '');
  b.onclick = () => { audio(); sfx('click'); onclick(id); refreshMenu(); };
  parent.appendChild(b); return b;
}
function statBars(el, stats) {
  el.innerHTML = [['Speed', stats.speed], ['Accel', stats.accel], ['Handling', stats.handling],
    ['Weight', stats.weight]].map(([n, v]) =>
    '<div class="statbar"><span>' + n + '</span><span class="bar"><i style="width:' +
    clamp(v / 12 * 100, 4, 100) + '%"></i></span><span>' + v + '</span></div>').join('');
}
function buildMenu() {
  $('counts').innerHTML = '<b>12</b> tracks × <b>20</b> racers × <b>' + BUILD_COUNT.toLocaleString() +
    '</b> kart builds × <b>6</b> modes × <b>3</b> difficulties = <b>' +
    SETUP_COUNT.toLocaleString() + ' race setups</b> · 20 items · 3 cups · 44 achievements';
  const mc = $('mode-cards'); mc.innerHTML = '';
  for (const m of MODES) cardBtn(mc, m.id, m.icon + ' ' + m.name, m.blurb, 'mode', (id) => { sel.mode = id; });
  const cc = $('cup-cards'); cc.innerHTML = '';
  for (const c of CUPS) cardBtn(cc, c.id, c.icon + ' ' + c.name,
    c.tracks.length + ' races' + (save.cupsWon[c.id] ? ' · ♛ won!' : ''), 'cup',
    (id) => { sel.cup = id; sel.mode = 'gp'; sel.track = CUPS.find((x) => x.id === id).tracks[0]; });
  const tc = $('track-cards'); tc.innerHTML = '';
  for (const t of TRACKS) cardBtn(tc, t.id,
    '<span class="swatch" style="background:' + t.sky[0] + '"></span>' + t.name,
    t.cup.replace(' Cup', '') + ' · ' + t.laps + ' laps' + (save.bestLap[t.id] ? ' · best ' + fmtTime(save.bestLap[t.id]) : ''),
    'track', (id) => { sel.track = id; });
  const rc = $('racer-cards'); rc.innerHTML = '';
  for (const r of RACERS) cardBtn(rc, r.id,
    '<span class="swatch" style="background:' + r.color + '"></span>' + r.name,
    r.species, 'racer', (id) => { sel.racer = id; });
  const dc = $('diff-cards'); dc.innerHTML = '';
  for (const d of DIFFS) cardBtn(dc, d.id, d.name, d.blurb, 'diff', (id) => { sel.diff = id; });
  const fill = (el, list) => { el.innerHTML = list.map((x) =>
    '<option value="' + x.id + '">' + x.name + '</option>').join(''); };
  fill($('sel-body'), BODIES); fill($('sel-tires'), TIRES);
  fill($('sel-engine'), ENGINES); fill($('sel-glider'), GLIDERS);
  fill($('sel-paint'), PAINTS); fill($('sel-trail'), TRAILS);
  $('sel-body').value = sel.body; $('sel-tires').value = sel.tires;
  $('sel-engine').value = sel.engine; $('sel-glider').value = sel.glider;
  $('sel-paint').value = sel.paint; $('sel-trail').value = sel.trail;
  $('sel-body').onchange = (e) => { sel.body = e.target.value; refreshMenu(); };
  $('sel-tires').onchange = (e) => { sel.tires = e.target.value; refreshMenu(); };
  $('sel-engine').onchange = (e) => { sel.engine = e.target.value; refreshMenu(); };
  $('sel-glider').onchange = (e) => { sel.glider = e.target.value; refreshMenu(); };
  $('sel-paint').onchange = (e) => { sel.paint = e.target.value; refreshMenu(); };
  $('sel-trail').onchange = (e) => { sel.trail = e.target.value; refreshMenu(); };
  refreshMenu();
}
function markSel(parentId, id) { for (const b of $(parentId).children)
  b.classList.toggle('sel', b.dataset.id === id); }
function refreshMenu() {
  markSel('mode-cards', sel.mode); markSel('cup-cards', sel.cup);
  markSel('track-cards', sel.track); markSel('racer-cards', sel.racer); markSel('diff-cards', sel.diff);
  const track = TRACKS.find((t) => t.id === sel.track);
  $('track-blurb').textContent = '🏁 ' + track.name + ' — ' + track.blurb;
  const racer = RACERS.find((r) => r.id === sel.racer);
  statBars($('racer-stats'), racer);
  $('racer-quote').textContent = racer.name + ' the ' + racer.species + ': “' + racer.quote + '”';
  const stats = playerBuild();
  statBars($('build-stats'), stats);
  const parts = [BODIES.find((b) => b.id === sel.body), TIRES.find((t) => t.id === sel.tires),
    ENGINES.find((e) => e.id === sel.engine), GLIDERS.find((g) => g.id === sel.glider),
    PAINTS.find((x) => x.id === sel.paint), TRAILS.find((x) => x.id === sel.trail)];
  $('build-blurb').textContent = parts.map((x) => x.name).join(' · ') +
    ' — ' + parts[5].blurb;
  const achN = Object.keys(save.ach).length;
  $('trophyline').textContent = '🏆 ' + achN + '/' + ACHIEVEMENTS.length + ' achievements · ' + save.stats.wins +
    ' wins · ' + save.stats.races + ' races · ' + save.stats.coins + ' coins';
  if (screen === 'menu') startAttract(track.id);
}
function startAttract(trackId) {  // menu backdrop: autopilot demo race
  const keepMode = sel.mode;
  startRace(trackId, 'gp');
  screen = 'menu'; race.countT = 0; race.attract = true;
  race.player.speed = MAX_SPEED * 0.8;
  race.racers.forEach((r, i) => { r.progress = i * SEG_LEN * 7; r.speed = MAX_SPEED * 0.78; });
  $('hud').classList.remove('show'); $('menu').classList.add('show');
  sel.mode = keepMode;
}
function openGarage() {
  $('garage-sub').textContent = Object.keys(save.ach).length + '/' + ACHIEVEMENTS.length + ' achievements · ' +
    save.stats.wins + ' wins · ' + save.stats.podiums + ' podiums · ' + save.stats.drifts +
    ' drift boosts · ' + save.stats.itemHits + ' item hits · best laps: ' +
    TRACKS.map((t) => t.name.split(' ')[0] + ' ' + fmtTime(save.bestLap[t.id] || Infinity)).join(' · ');
  $('ach-grid').innerHTML = ACHIEVEMENTS.map((a) =>
    '<div class="ach' + (save.ach[a.id] ? '' : ' locked') + '"><b>' +
    (save.ach[a.id] ? '🏆 ' : '🔒 ') + a.name + '</b><div class="d">' + a.desc + '</div></div>').join('');
  $('garage').classList.add('show');
}
function toMenu() { screen = 'menu'; cupState = null;
  $('results').classList.remove('show'); $('hud').classList.remove('show');
  $('menu').classList.add('show'); buildMenu(); }
$('btn-start').onclick = () => { audio(); sfx('click');
  if (sel.mode === 'gp') { const cup = CUPS.find((c) => c.id === sel.cup);
    cupState = { cup, raceIdx: 0, points: {} };
    startRace(cup.tracks[0], 'gp'); }
  else { cupState = null; startRace(sel.track, sel.mode); } };
$('btn-garage').onclick = () => { audio(); openGarage(); };
$('btn-garage-close').onclick = () => $('garage').classList.remove('show');
$('btn-menu').onclick = toMenu;
$('btn-again').onclick = () => { if (sel.mode === 'gp') $('btn-start').onclick();
  else startRace(sel.track, sel.mode); };
$('btn-next').onclick = () => {
  if (race.mode === 'gp' && cupState && cupState.raceIdx < cupState.cup.tracks.length - 1) {
    cupState.raceIdx++; startRace(cupState.cup.tracks[cupState.raceIdx], 'gp'); }
  else $('btn-again').onclick(); };

/* ---------------- input & main loop ---------------- */
addEventListener('keydown', (e) => { keys[e.code] = true; audio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space' && screen === 'race' && race) useItem(race.player);
  if (e.code === 'KeyP' && race && (screen === 'race' || screen === 'countdown')) {
    race.paused = !race.paused; say(race.paused ? '⏸ Paused' : '▶ Go!'); }
  if (e.code === 'Escape' && screen !== 'menu') toMenu();
  if (e.code === 'Enter' && screen === 'menu') $('btn-start').onclick();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastT) / 1000, 0, 0.1); lastT = now;
  const t = now / 1000;
  if (screen === 'menu' && race && race.attract) {
    // autopilot: cruise the demo track behind the menu
    const p = race.player, seg = segAt(p.progress + SEG_LEN * 12);
    p.x += clamp(-seg.curve * 0.13 - p.x, -dt, dt);
    p.progress += p.speed * dt;
    for (const r of race.racers) if (!r.isPlayer) {
      r.progress += r.speed * dt;
      if (r.progress - p.progress > SEG_LEN * 130) r.progress = p.progress - SEG_LEN * 20;
      if (p.progress - r.progress > SEG_LEN * 60) r.progress = p.progress + SEG_LEN * 40; }
    race.skyOff += seg.curve * dt * 5; race.hillOff += seg.curve * dt * 18;
    race.particles = race.particles.filter((pt) => (pt.life -= dt) > 0);
    for (const r of race.racers) if (r.trail !== 'none' && Math.random() < 0.6) {
      const palette = ['#ff5964', '#ffb703', '#7bf1a8', '#00c2ff', '#c77dff', '#ff8fab'];
      race.particles.push({ z: r.progress - SEG_LEN * 0.5, x: r.x + (Math.random() - 0.5) * 0.22,
        vx: 0, vy: 0.25, h: 0.14, life: 0.55, smoke: true,
        color: r.trail === 'rainbow' ? palette[Math.floor(t * 7 + r.slot) % palette.length]
          : TRAILS.find((x) => x.id === r.trail).color }); }
  } else if (dt > 0.04) { update(dt / 2); update(dt / 2); }   // substep on slow frames
  else update(dt);
  render(t);
}
buildMenu();
requestAnimationFrame(frame);

/* hooks for automated play-testing */
window.__kart = { get state() { return { screen, sel: { ...sel },
    counts: { tracks: TRACKS.length, racers: RACERS.length, builds: BUILD_COUNT,
      items: ITEMS.length, modes: MODES.length, diffs: DIFFS.length, trails: TRAILS.length,
      achievements: ACHIEVEMENTS.length, setups: SETUP_COUNT },
    race: race ? { mode: race.mode, track: race.track.id, time: race.time, over: race.over,
      pos: race.racers.length ? playerPos() : 0, lap: race.player.lap, laps: race.laps,
      speed: race.player.speed, item: race.player.item, coins: race.player.coins,
      coinScore: race.player.coinScore, coinTimer: race.coinTimer,
      driftScore: race.player.driftScore, driftTimer: race.driftTimer,
      balloons: race.player.balloons, progress: race.player.progress,
      racers: race.racers.length, hazards: race.hazards.length,
      projectiles: race.projectiles.length } : null,
    achievements: Object.keys(save.ach).length }; },
  start(mode, track, cup) { if (mode) sel.mode = mode; if (track) sel.track = track;
    if (cup) sel.cup = cup; $('btn-start').onclick(); },
  skipCountdown() { if (race) race.countT = 0; },
  expireMode() { if (race) { race.driftTimer = 0.01; race.coinTimer = 0.01; race.battleTimer = 0.01; } },
  giveItem(id) { race.player.item = id; race.player.itemRollT = 0; updateItemHud(); },
  useItem() { useItem(race.player); },
  warp(frac) { const target = trackLength * frac;
    race.racers.forEach((r, i) => { r.progress = target + (r.isPlayer ? 0
      : (i - 5) * SEG_LEN * 2.4); r.speed = Math.max(r.speed, MAX_SPEED * 0.95);
      r.x = r.isPlayer ? 0 : ((i % 3) - 1) * 0.45; });
    race.player.lap = Math.floor(target / trackLength) + 1; },
  setLap(n) { race.player.progress = trackLength * (n - 1) + SEG_LEN * 10; race.player.lap = n; },
  finish() { race.player.progress = trackLength * race.laps - SEG_LEN * 6;
    race.player.speed = MAX_SPEED; race.player.lap = race.laps; },
  openGarage, toMenu };
