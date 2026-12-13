// Kitefall Pond — a kite-fishing game.
// Your rod does not cast: a big diamond kite drags the lure across the pond on a second line.
// Steer the kite against readable wind gusts, drop the lure into a target ring on the water,
// and the fish under that ring leaps out and takes it. Catches are counted, logged by species,
// and spent in a small shop (bigger kite, glowing lure, longer day).
// Controls: mouse or A/D/W/S steer the kite · SPACE / click drop & hook · 1/2/3 buy · P pause.
// ?seed=N fixes the pond. ?shot=start|play|end stages a screenshot scene (real game state).

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280, H = 720, WATER = 452;

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 7) >>> 0;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const SPECIES = [
  { name: 'Glass Minnow', coins: 4,  body: '#bfe8ff', fin: '#5aa7d6', size: 0.62 },
  { name: 'Ribbon Trout', coins: 7,  body: '#ffb3c8', fin: '#e05a8a', size: 0.85 },
  { name: 'Moon Carp',    coins: 9,  body: '#ffe9a8', fin: '#e0a83c', size: 1.0 },
  { name: 'Ember Koi',    coins: 12, body: '#ff9d5c', fin: '#d84f2a', size: 1.1 },
  { name: 'King Sturgeon',coins: 30, body: '#ffe45c', fin: '#b8860b', size: 1.45 },
];

const S = {
  mode: 'title', t: 0, day: 90, coins: 18, caught: 0, log: [],
  kite: { x: 830, y: 150, vx: 0, vy: 0 }, lure: { x: 800, y: 330, state: 'hang', vy: 0 },
  wind: 0.4, windT: 0, rings: [], fish: [], splashes: [], banner: '', bannerT: 0,
  shop: { kite: 0, glow: 0, day: 0 }, mouse: null, keys: {}, hookFish: null, hookT: 0,
  msg: 'Steer the kite. Drop the lure into a ring.',
};

function newRing() {
  const rare = rnd() < 0.08;
  const sp = rare ? 4 : Math.floor(rnd() * 4);
  return { x: 330 + rnd() * 820, y: WATER + 46 + rnd() * 150, r: 44 + rnd() * 16, sp, phase: rnd() * 6.28 };
}
function newFish() {
  return { x: 300 + rnd() * 900, y: WATER + 60 + rnd() * 190, sp: Math.floor(rnd() * 4),
           dir: rnd() < 0.5 ? -1 : 1, speed: 14 + rnd() * 26, phase: rnd() * 6.28 };
}
for (let i = 0; i < 4; i++) S.rings.push(newRing());
for (let i = 0; i < 9; i++) S.fish.push(newFish());

let audio = null;
function blip(f, d = 0.12, type = 'sine', g = 0.05) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), gn = audio.createGain();
    o.type = type; o.frequency.value = f;
    gn.gain.setValueAtTime(g, audio.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d);
    o.connect(gn).connect(audio.destination); o.start(); o.stop(audio.currentTime + d);
  } catch (e) { /* sound is optional */ }
}
function say(s) { S.msg = s; if (statusEl) statusEl.textContent = s; }

function dropLure() {
  if (S.mode === 'title') { S.mode = 'play'; say('Drop the lure into a ring!'); return; }
  if (S.mode !== 'play' || S.lure.state !== 'hang') return;
  S.lure.state = 'fall'; S.lure.vy = 60; blip(660, 0.08, 'triangle');
}
function buy(n) {
  const costs = [25, 20, 15], keys = ['kite', 'glow', 'day'];
  const k = keys[n - 1];
  if (!k || S.shop[k] >= 3 || S.coins < costs[n - 1]) { blip(180, 0.1, 'square', 0.03); return; }
  S.coins -= costs[n - 1]; S.shop[k]++;
  if (k === 'day') S.day += 15;
  say(['Bigger kite: wider rings count.', 'Glowing lure: fish leap from farther.', 'Longer day: +15 seconds.'][n - 1]);
  blip(880, 0.15, 'triangle');
}

addEventListener('keydown', e => {
  S.keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') { e.preventDefault(); dropLure(); }
  if (e.key === '1' || e.key === '2' || e.key === '3') buy(Number(e.key));
  if (e.key.toLowerCase() === 'p' && (S.mode === 'play' || S.mode === 'pause'))
    S.mode = S.mode === 'play' ? 'pause' : 'play';
  if (e.key.toLowerCase() === 'r' && S.mode === 'end') location.reload();
});
addEventListener('keyup', e => { S.keys[e.key.toLowerCase()] = false; });
cv.addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect();
  S.mouse = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
});
cv.addEventListener('pointerdown', dropLure);

function resolveDrop() {
  const tol = 1 + S.shop.kite * 0.22 + S.shop.glow * 0.12;
  let best = null, bestD = 1e9;
  for (const ring of S.rings) {
    const d = Math.hypot(S.lure.x - ring.x, (S.lure.y - ring.y) * 1.7);
    if (d < ring.r * tol && d < bestD) { best = ring; bestD = d; }
  }
  S.splashes.push({ x: S.lure.x, y: S.lure.y, r: 6, a: 0.9 });
  if (best) {
    const sp = SPECIES[best.sp];
    S.hookFish = { sp: best.sp, x: best.x, y: best.y, t: 0, fromX: best.x, fromY: best.y };
    S.lure.state = 'hooked'; S.hookT = 0;
    S.rings.splice(S.rings.indexOf(best), 1); S.rings.push(newRing());
    say(sp.name + ' took the lure!');
    blip(520, 0.12, 'triangle'); setTimeout(() => blip(780, 0.16, 'triangle'), 110);
  } else {
    S.lure.state = 'reel';
    say('Missed the ring — the fish stay shy. Reel up and try again.');
    blip(240, 0.14, 'sine', 0.04);
  }
}

function step(dt) {
  S.t += dt;
  // wind gusts, readable and slow
  S.windT -= dt;
  if (S.windT <= 0) { S.windT = 3 + rnd() * 3; S.windTarget = -1 + rnd() * 2; }
  S.wind = lerp(S.wind, S.windTarget ?? 0.4, dt * 0.5);

  if (S.mode === 'play') {
    S.day -= dt;
    if (S.day <= 0) { S.day = 0; S.mode = 'end'; say('Day over. Press R to fish again.'); }
  }
  // kite steering
  const k = S.kite;
  let ax = S.wind * 55, ay = Math.sin(S.t * 1.7) * 14;
  if (S.keys['a'] || S.keys['arrowleft']) ax -= 340;
  if (S.keys['d'] || S.keys['arrowright']) ax += 340;
  if (S.keys['w'] || S.keys['arrowup']) ay -= 260;
  if (S.keys['s'] || S.keys['arrowdown']) ay += 260;
  if (S.mouse && S.mode === 'play') { ax += (S.mouse.x - k.x) * 2.2; ay += (S.mouse.y - k.y) * 2.2; }
  k.vx = clamp((k.vx + ax * dt) * 0.94, -260, 260);
  k.vy = clamp((k.vy + ay * dt) * 0.94, -190, 190);
  k.x = clamp(k.x + k.vx * dt, 300, 1170);
  k.y = clamp(k.y + k.vy * dt, 70, 300);

  // lure pendulum under the kite
  const L = S.lure, hangX = k.x - 26 - S.wind * 46, hangY = k.y + 196;
  if (L.state === 'hang') { L.x = lerp(L.x, hangX, dt * 5); L.y = lerp(L.y, hangY, dt * 5); }
  else if (L.state === 'fall') {
    L.vy += 900 * dt; L.y += L.vy * dt; L.x += S.wind * 30 * dt;
    if (L.y >= WATER + 58) { L.y = WATER + 58; resolveDrop(); }
  } else if (L.state === 'reel') {
    L.x = lerp(L.x, hangX, dt * 3.2); L.y = lerp(L.y, hangY, dt * 3.2);
    if (Math.hypot(L.x - hangX, L.y - hangY) < 14) L.state = 'hang';
  } else if (L.state === 'hooked' && S.hookFish) {
    S.hookT += dt;
    const f = S.hookFish, p = clamp(S.hookT / 1.15, 0, 1);
    // fish arcs from the ring up to the dock bucket
    f.x = lerp(f.fromX, 196, p);
    f.y = lerp(f.fromY, WATER - 26, p) - Math.sin(p * Math.PI) * 190;
    L.x = f.x; L.y = f.y - 16;
    if (p >= 1) {
      const sp = SPECIES[f.sp];
      S.caught++; S.coins += sp.coins;
      S.log.unshift({ name: sp.name, coins: sp.coins, sp: f.sp });
      S.banner = sp.name + '  +' + sp.coins + ' coins'; S.bannerT = 2.2;
      S.splashes.push({ x: 196, y: WATER - 10, r: 8, a: 0.9 });
      say('Caught ' + S.caught + ': ' + sp.name + ' for ' + sp.coins + ' coins.');
      S.hookFish = null; L.state = 'reel'; blip(1040, 0.2, 'triangle');
    }
  }
  for (const f of S.fish) {
    f.x += f.dir * f.speed * dt;
    if (f.x < 290) f.dir = 1; if (f.x > 1230) f.dir = -1;
  }
  for (const s of S.splashes) { s.r += 46 * dt; s.a -= dt * 0.9; }
  S.splashes = S.splashes.filter(s => s.a > 0);
  if (S.bannerT > 0) S.bannerT -= dt;
}

// ---------- drawing ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function drawFish(x, y, sp, dir, scale = 1, leap = 0) {
  const s = SPECIES[sp], L = 54 * s.size * scale;
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(leap);
  ctx.fillStyle = s.fin;
  ctx.beginPath(); ctx.moveTo(-L * 0.42, 0); ctx.lineTo(-L * 0.78, -L * 0.34); ctx.lineTo(-L * 0.78, L * 0.34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = s.body;
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.52, L * 0.27, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = s.fin;
  ctx.beginPath(); ctx.ellipse(-L * 0.05, -L * 0.24, L * 0.2, L * 0.13, -0.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(L * 0.08, L * 0.1, L * 0.3, L * 0.13, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#17233d';
  ctx.beginPath(); ctx.arc(L * 0.34, -L * 0.07, Math.max(2.4, L * 0.055), 0, 6.29); ctx.fill();
  ctx.restore();
}
function draw() {
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, WATER);
  sky.addColorStop(0, '#2b3a6e'); sky.addColorStop(0.55, '#7a5a9e'); sky.addColorStop(1, '#f2a65a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, WATER);
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(1058, 356, 52, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,217,138,.28)'; ctx.beginPath(); ctx.arc(1058, 356, 84, 0, 6.29); ctx.fill();
  // hills + reeds silhouette
  ctx.fillStyle = '#3d4a7a';
  ctx.beginPath(); ctx.moveTo(0, WATER);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, WATER - 46 - Math.sin(x * 0.008 + 2) * 30);
  ctx.lineTo(W, WATER); ctx.closePath(); ctx.fill();
  // wind ribbons
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const y = 66 + i * 52, off = ((S.t * (60 + S.wind * 90) + i * 300) % 1500) - 120;
    ctx.beginPath();
    for (let x = 0; x <= 150; x += 15) ctx.lineTo(off + x, y + Math.sin(x * 0.05 + S.t * 3 + i) * 6);
    ctx.stroke();
  }
  // water
  const wat = ctx.createLinearGradient(0, WATER, 0, H);
  wat.addColorStop(0, '#2e7fa8'); wat.addColorStop(0.35, '#1d5f8a'); wat.addColorStop(1, '#123a5e');
  ctx.fillStyle = wat; ctx.fillRect(0, WATER, W, H - WATER);
  ctx.fillStyle = 'rgba(255,190,110,.35)';
  for (let i = 0; i < 26; i++) {
    const y = WATER + 14 + i * 10, w = 40 + Math.sin(i * 7.3) * 22;
    ctx.fillRect(1058 - w / 2 + Math.sin(S.t * 2 + i) * 9, y, w, 3);
  }
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const y = WATER + 26 + i * 16, x = (i * 173 + Math.sin(S.t + i) * 18) % W;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 64, y); ctx.stroke();
  }
  // fish under the surface
  for (const f of S.fish)
    drawFish(f.x, f.y + Math.sin(S.t * 2 + f.phase) * 5, f.sp, f.dir, 0.92);
  // target rings
  for (const ring of S.rings) {
    const pulse = 1 + Math.sin(S.t * 3 + ring.phase) * 0.06;
    ctx.strokeStyle = ring.sp === 4 ? '#ffe45c' : 'rgba(255,255,255,.9)';
    ctx.lineWidth = ring.sp === 4 ? 5 : 3.5;
    ctx.beginPath(); ctx.ellipse(ring.x, ring.y, ring.r * pulse, ring.r * 0.42 * pulse, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(ring.x, ring.y, ring.r * 0.62, ring.r * 0.26, 0, 0, 6.29); ctx.stroke();
    drawFish(ring.x, ring.y - 4, ring.sp, 1, 0.72);
  }
  for (const s of S.splashes) {
    ctx.strokeStyle = 'rgba(255,255,255,' + clamp(s.a, 0, 1) + ')'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.4, 0, 0, 6.29); ctx.stroke();
  }
  // dock + angler + bucket
  ctx.fillStyle = '#6b4632'; ctx.fillRect(0, WATER - 18, 252, 16);
  ctx.fillStyle = '#54382a';
  for (let x = 8; x < 250; x += 34) ctx.fillRect(x, WATER - 18, 5, 16);
  ctx.fillRect(36, WATER - 2, 14, 74); ctx.fillRect(206, WATER - 2, 14, 74);
  const ax = 150, ay = WATER - 18;
  ctx.strokeStyle = '#22304f'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax - 14, ay); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax + 18, ay); ctx.stroke();
  ctx.strokeStyle = '#e05a8a'; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(ax, ay - 96); ctx.lineTo(ax, ay - 50); ctx.stroke();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(ax + 3, ay - 112, 16, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.ellipse(ax + 3, ay - 124, 27, 8, 0, 0, 6.29); ctx.fill();
  ctx.fillRect(ax - 12, ay - 140, 30, 17);
  // rod up toward the kite
  const rodTip = { x: ax + 96, y: ay - 150 };
  ctx.strokeStyle = '#22304f'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(ax + 8, ay - 84); ctx.lineTo(rodTip.x, rodTip.y); ctx.stroke();
  ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(ax + 4, ay - 88); ctx.lineTo(ax + 42, ay - 106); ctx.stroke();
  // bucket with caught fish tails
  ctx.fillStyle = '#2e7fa8'; ctx.beginPath();
  ctx.moveTo(178, WATER - 46); ctx.lineTo(222, WATER - 46); ctx.lineTo(214, WATER - 16); ctx.lineTo(186, WATER - 16); ctx.closePath(); ctx.fill();
  if (S.caught > 0) drawFish(200, WATER - 50, S.log[0] ? S.log[0].sp : 2, -1, 0.62, -0.7);

  // lines: rod -> kite -> lure
  const k = S.kite, L = S.lure;
  ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(rodTip.x, rodTip.y);
  ctx.quadraticCurveTo((rodTip.x + k.x) / 2, Math.min(rodTip.y, k.y) - 46, k.x, k.y + 34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(k.x, k.y + 40);
  ctx.quadraticCurveTo((k.x + L.x) / 2 + S.wind * 22, (k.y + L.y) / 2, L.x, L.y); ctx.stroke();

  // the kite
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(clamp(k.vx * 0.0009 + S.wind * 0.1, -0.4, 0.4));
  const ks = 1 + S.shop.kite * 0.14;
  ctx.scale(ks, ks);
  const kiteCols = ['#ff5c7a', '#ffb84d', '#4dc9ff', '#7be495'];
  const pts = [[0, -86], [64, 0], [0, 92], [-64, 0]];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = kiteCols[i];
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[(i + 1) % 4][0], pts[(i + 1) % 4][1]);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(23,35,61,.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(64, 0); ctx.lineTo(0, 92); ctx.lineTo(-64, 0); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -86); ctx.lineTo(0, 92); ctx.moveTo(-64, 0); ctx.lineTo(64, 0); ctx.stroke();
  // tail bows
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, 92);
  for (let i = 1; i <= 6; i++) ctx.lineTo(Math.sin(S.t * 4 + i * 1.2) * 16 - S.wind * i * 7, 92 + i * 27);
  ctx.stroke();
  for (let i = 1; i <= 6; i++) {
    ctx.fillStyle = kiteCols[i % 4];
    const tx = Math.sin(S.t * 4 + i * 1.2) * 16 - S.wind * i * 7, ty = 92 + i * 27;
    ctx.beginPath(); ctx.moveTo(tx - 11, ty - 7); ctx.lineTo(tx + 11, ty - 7); ctx.lineTo(tx, ty + 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // lure
  if (S.shop.glow > 0) {
    ctx.fillStyle = 'rgba(255,228,92,.35)';
    ctx.beginPath(); ctx.arc(L.x, L.y, 22 + S.shop.glow * 7, 0, 6.29); ctx.fill();
  }
  // guide: dashed drop line + landing ring on the water directly under the lure
  if (L.state === 'hang' || L.state === 'fall') {
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.moveTo(L.x, L.y + 18); ctx.lineTo(L.x, WATER + 58); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffe45c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(L.x, WATER + 58, 34, 14, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = '#ff5c7a'; ctx.beginPath(); ctx.arc(L.x, L.y, 17, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L.x, L.y - 6, 17, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#22304f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(L.x, L.y, 17, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.arc(L.x + 5, L.y + 26, 12, 0.4, 4.4); ctx.stroke();

  // hooked fish leaping on the line
  if (S.hookFish) {
    const f = S.hookFish;
    drawFish(f.x, f.y, f.sp, -1, 1.25, clamp((f.y - WATER) * 0.004, -0.7, 0.7));
  }

  drawHud();
  if (S.bannerT > 0) {
    ctx.fillStyle = 'rgba(23,35,61,.82)'; rr(300, 116, 400, 54, 16); ctx.fill();
    text(S.banner, 500, 152, 27, '#ffe45c', 'center');
  }
  if (S.mode === 'title') overlay('KITEFALL POND',
    ['The kite drags your lure. You steer the kite.',
     'Mouse / A D W S — steer against the wind',
     'SPACE / click — drop the lure into a ring',
     '1 / 2 / 3 — shop: bigger kite · glow lure · longer day',
     '', 'Press SPACE to start the day']);
  if (S.mode === 'pause') overlay('PAUSED', ['Press P to keep fishing']);
  if (S.mode === 'end') overlay('DAY OVER — ' + S.caught + ' FISH',
    ['Coins earned today: ' + S.coins,
     ...S.log.slice(0, 5).map(e => e.name + '  +' + e.coins),
     '', 'Press R to fish another day']);
}
function overlay(title, lines) {
  ctx.fillStyle = 'rgba(18,26,52,.62)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,251,240,.97)'; rr(70, 150, 600, 118 + lines.length * 36, 22); ctx.fill();
  text(title, 370, 218, 46, '#22304f', 'center', 900);
  lines.forEach((s, i) => text(s, 370, 268 + i * 36, 23, '#40506e', 'center', 600));
}
function drawHud() {
  ctx.fillStyle = 'rgba(18,26,52,.78)'; rr(18, 16, 430, 86, 16); ctx.fill();
  text('KITEFALL POND', 38, 52, 27, '#fff', 'left', 900);
  text('Caught: ' + S.caught + '    Coins: ' + S.coins + '    Day: ' + Math.ceil(S.day) + 's',
       38, 86, 22, '#ffe9a8');
  // wind gauge
  ctx.fillStyle = 'rgba(18,26,52,.78)'; rr(470, 16, 300, 86, 16); ctx.fill();
  text('WIND', 620, 46, 19, '#bfe8ff', 'center');
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(500, 74); ctx.lineTo(740, 74); ctx.stroke();
  ctx.fillStyle = '#ffe45c';
  ctx.beginPath(); ctx.arc(620 + S.wind * 105, 74, 10, 0, 6.29); ctx.fill();
  text(S.wind < -0.25 ? '◀◀' : S.wind > 0.25 ? '▶▶' : '·', 620 + S.wind * 105, 66, 18, '#ffe45c', 'center');
  // catch log + shop panel
  ctx.fillStyle = 'rgba(18,26,52,.82)'; rr(1006, 16, 256, 336, 16); ctx.fill();
  text('CATCH LOG', 1026, 50, 21, '#fff', 'left', 900);
  if (!S.log.length) text('No fish yet — drop\nthe lure in a ring.', 1026, 84, 19, '#bfe8ff', 'left', 600);
  S.log.slice(0, 5).forEach((e, i) => {
    drawFish(1052, 82 + i * 34, e.sp, 1, 0.55);
    text(e.name, 1092, 80 + i * 34, 18, '#fff', 'left', 600);
    text('+' + e.coins, 1242, 80 + i * 34, 18, '#ffe45c', 'right');
  });
  text('SHOP  (keys 1·2·3)', 1026, 268, 19, '#fff', 'left', 900);
  const shopLines = ['1 Bigger kite  25c  ' + '●'.repeat(S.shop.kite),
                     '2 Glow lure    20c  ' + '●'.repeat(S.shop.glow),
                     '3 Longer day   15c  ' + '●'.repeat(S.shop.day)];
  shopLines.forEach((s, i) => text(s, 1026, 294 + i * 22, 17, '#ffe9a8', 'left', 600));
  text(S.msg, 640, 700, 21, 'rgba(255,255,255,.92)', 'center', 600);
}

// ---------- screenshot staging: real state, posed ----------
const shot = params.get('shot');
if (shot) {
  S.mode = 'play'; S.t = 4.2; S.wind = 0.55; S.windTarget = 0.55;
  S.kite.x = 800; S.kite.y = 158; S.lure.x = 742; S.lure.y = 356;
  S.rings = [
    { x: 742, y: WATER + 96, r: 52, sp: 3, phase: 1 },
    { x: 470, y: WATER + 150, r: 46, sp: 1, phase: 3 },
    { x: 1030, y: WATER + 120, r: 48, sp: 2, phase: 5 },
    { x: 900, y: WATER + 190, r: 44, sp: 4, phase: 2 },
  ];
  if (shot === 'start') { S.mode = 'title'; S.coins = 18; }
  if (shot === 'play' || shot === 'end') {
    S.caught = 7; S.coins = 64; S.day = shot === 'end' ? 0 : 47;
    S.log = [
      { name: 'Ember Koi', coins: 12, sp: 3 }, { name: 'Moon Carp', coins: 9, sp: 2 },
      { name: 'Ribbon Trout', coins: 7, sp: 1 }, { name: 'Glass Minnow', coins: 4, sp: 0 },
      { name: 'Moon Carp', coins: 9, sp: 2 },
    ];
    S.shop.kite = 1; S.shop.glow = 1;
    if (shot === 'play') {
      S.hookFish = { sp: 3, x: 742, y: WATER - 62, fromX: 742, fromY: WATER + 96 };
      S.lure.x = 742; S.lure.y = WATER - 118; S.lure.state = 'hooked';
      S.banner = 'Ember Koi took the lure!'; S.bannerT = 2;
      say('Caught: 7 — drop the lure into a ring to hook the next fish.');
    } else S.mode = 'end';
  }
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
}
addEventListener('resize', resize); resize();

let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  if (!shot && S.mode !== 'pause') while (acc > 1 / 60) { step(1 / 60); acc -= 1 / 60; }
  const sx = cv.width / W, sy = cv.height / H, s = Math.min(sx, sy);
  ctx.setTransform(s, 0, 0, s, (cv.width - W * s) / 2, (cv.height - H * s) / 2);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
