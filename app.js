/* Reaktionsbanan — lyktan i skogen tänds och slocknar.
   Barnet trycker var som helst på skärmen så fort lyktan lyser. Ju snabbare svar, desto
   större fest — men ingenting kan gå förlorat: en tidig tryckning bara vinkar av, och en
   missad lykta tänds igen. Kotten följer med längs stigen mot kojan.
   Tränar: reaktionstid, öga–hand och att vänta på sin tur (impulskontroll). */
'use strict';

/* Skolappars kodsnutt: rapportera omgångar */
function skolStart() { try { window.skolappar?.event('round_start'); } catch (e) {} }
function skolKlar(pct) { try { window.skolappar?.event('round_done', Math.max(0, Math.min(100, Math.round(pct)))); } catch (e) {} }
function skolNiva(n) { try { window.skolappar?.event('level', Math.max(1, Math.min(50, Math.round(n)))); } catch (e) {} }

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');

/* ---------------- palett ---------------- */
const COL = {
  skyTop: '#8fbfe8', skyBot: '#dcecf3',
  grass: '#8ecf72', grassD: '#66ab4e', grassL: '#a8dd8e',
  path: '#e3c99b', pathD: '#c9a86f',
  ink: '#3f3a34', dim: '#7d766c', cream: '#fffaf3',
  metal: '#8b939b', metalD: '#66707a', metalL: '#c3ccd3',
  glassOff: '#5d6b74', glassOffL: '#93a5af',
  glassOn: '#ffe08a', glow: '#ffd166', flame: '#fff8d8',
  star: '#f7c948', starD: '#dfa616',
  leaf: '#5f9c4a', leafD: '#3f7a34',
  wood: '#b57b45', woodD: '#8a5a2f', woodDD: '#6b4423',
  mint: '#7bcbb6', mintD: '#4fae94',
  pine: '#4f8a5c', pineD: '#3b6c47'
};

const RUNDOR = 6;                       // lyktor att tända innan banan är klar

/* ---------------- hjälp ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rr(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(cx, cy, rx, ry, col) {
  ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
}
function ci(cx, cy, r, col) {
  ctx.beginPath(); ctx.arc(cx, cy, Math.abs(r), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
}
function text(str, x, y, size, col, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}
function mw(str, size, weight) {
  ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  return ctx.measureText(str).width;
}
function star(cx, cy, r, col, col2) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.46 : r;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = col2 || col; ctx.stroke();
  ctx.restore();
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.05, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  light: () => { tone(880, 0.10, 'sine', 0.05); tone(1320, 0.14, 'sine', 0.045, 0.07); },
  hit: () => { [660, 880, 1175].forEach((f, i) => tone(f, 0.15, 'triangle', 0.05, i * 0.055)); },
  fast: () => { [784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.14, 'triangle', 0.05, i * 0.05)); },
  early: () => tone(300, 0.13, 'sine', 0.045, 0, 230),
  miss: () => { tone(420, 0.14, 'sine', 0.035, 0, 300); tone(300, 0.16, 'sine', 0.03, 0.13, 210); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.12)); },
  tick: () => tone(1200, 0.05, 'sine', 0.025)
};

/* ---------------- röst ---------------- */
let voice = null, voiceTried = false;
function speak(str) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}

/* ---------------- spara ---------------- */
function loadSaved() {
  try {
    G.klarade = parseInt(localStorage.getItem('reaktionsbanan-klarade') || '0', 10) || 0;
    G.snabbast = parseFloat(localStorage.getItem('reaktionsbanan-snabbast') || '0') || 0;
  } catch (e) { G.klarade = 0; G.snabbast = 0; }
}
function saveSaved() {
  try {
    localStorage.setItem('reaktionsbanan-klarade', String(G.klarade));
    localStorage.setItem('reaktionsbanan-snabbast', String(G.snabbast));
  } catch (e) { /* privat läge */ }
}

/* ---------------- layout ---------------- */
const L = {
  pad: 0, topH: 0, horizon: 0, pathY: 0, pathH: 0, landscape: true,
  lamp: { x: 0, y: 0, r: 0 }, kottenS: 0, x0: 0, x1: 0,
  koja: { x: 0, y: 0 }, home: null, starBox: null, play: null, igen: null
};
function layout() {
  const pad = Math.max(8, Math.min(W, H) * 0.026);
  L.pad = pad;
  L.topH = clamp(H * 0.105, 54, 96);
  L.landscape = W >= H;
  L.horizon = L.topH + (H - L.topH) * 0.60;
  L.pathY = L.horizon + (H - L.horizon) * 0.44;
  L.pathH = clamp(H * 0.11, 42, 96);
  L.lamp = { x: W / 2, y: L.topH + (L.horizon - L.topH) * 0.44, r: clamp(Math.min(W, H) * 0.135, 34, 105) };
  L.kottenS = clamp(Math.min(W, H) * 0.15, 50, 138);
  L.x0 = W * 0.17;
  L.x1 = W * 0.66;
  L.koja = { x: W * 0.86, y: L.pathY };

  const hr = clamp(L.topH * 0.26, 18, 30);
  L.home = { x: W - pad - hr, y: L.topH / 2, r: hr };
  L.starBox = { x: W - pad - hr * 2 - 16, y: L.topH / 2 };

  const cr = clamp(Math.min(W, H) * 0.085, 38, 64);
  L.play = { x: W / 2, y: H * 0.72, r: cr };
  L.igen = { x: W / 2, y: H * 0.72, r: cr };
}

/* ---------------- speltillstånd ---------------- */
const G = {
  screen: 'intro',                 // intro | spel | klar
  phase: 'vanta',                  // vanta | tand | hit | tidig | miss
  ptimer: 0, litAt: 0, blink: 0,
  hits: 0, stars: 0, runs: 0, kvar: 0,
  t: 0, last: 0,
  hop: 0, wiggle: 0, bubble: null,
  lastRt: 0, fastT: 0, rtList: [],
  klarade: 0, snabbast: 0,
  sparks: [], confetti: [],
  hits_ui: []
};

let W = 0, H = 0, DPR = 1;

/* ---------------- svårighet ---------------- */
function waitFor(h) {                 // tid innan lyktan tänds
  const base = h < 2 ? 1.15 : h < 4 ? 0.9 : 0.7;
  const span = h < 2 ? 1.6 : h < 4 ? 1.2 : 0.9;
  return base + Math.random() * span;
}
function windowFor(h) {               // hur länge lyktan lyser
  return h < 2 ? 2.3 : h < 4 ? 1.8 : 1.5;
}

/* ---------------- rita mark och skog ---------------- */
function drawTree(x, baseY, h) {
  const w = h * 0.52;
  rr(x - w * 0.06, baseY - h * 0.22, w * 0.12, h * 0.24, 3);
  ctx.fillStyle = COL.woodD; ctx.fill();
  for (let i = 0; i < 3; i++) {
    const t = i / 3;
    const y0 = baseY - h * (0.18 + t * 0.26);
    const hh = h * 0.30;
    const ww = w * (1 - t * 0.22);
    ctx.beginPath();
    ctx.moveTo(x, y0 - hh);
    ctx.lineTo(x + ww / 2, y0);
    ctx.lineTo(x - ww / 2, y0);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? COL.pineD : COL.pine; ctx.fill();
  }
}
function drawGround() {
  // himmel
  const sg = ctx.createLinearGradient(0, 0, 0, L.horizon);
  sg.addColorStop(0, COL.skyTop); sg.addColorStop(1, COL.skyBot);
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, L.horizon);
  // sol/måne i himlen, en bit från rubriken och träden
  ci(W * 0.12, L.topH + (L.horizon - L.topH) * 0.45, clamp(H * 0.035, 16, 40), 'rgba(255,250,243,.75)');
  // träd på horisonten
  drawTree(W * 0.10, L.horizon + 4, clamp(H * 0.20, 70, 190));
  drawTree(W * 0.24, L.horizon + 6, clamp(H * 0.16, 56, 150));
  drawTree(W * 0.78, L.horizon + 5, clamp(H * 0.17, 60, 160));
  drawTree(W * 0.92, L.horizon + 7, clamp(H * 0.21, 74, 200));
  // gräs
  const gg = ctx.createLinearGradient(0, L.horizon, 0, H);
  gg.addColorStop(0, COL.grassL); gg.addColorStop(0.35, COL.grass); gg.addColorStop(1, COL.grassD);
  ctx.fillStyle = gg; ctx.fillRect(0, L.horizon, W, H - L.horizon);
  ctx.fillStyle = 'rgba(63,122,52,.18)';
  ctx.fillRect(0, L.horizon, W, Math.max(2, H * 0.006));
  // stigen
  const ph = L.pathH;
  rr(W * 0.02, L.pathY - ph / 2, W * 0.96, ph, ph / 2);
  ctx.fillStyle = COL.path; ctx.fill();
  ctx.strokeStyle = COL.pathD; ctx.lineWidth = Math.max(2, ph * 0.07); ctx.stroke();
  ctx.fillStyle = 'rgba(201,168,111,.45)';
  for (let i = 0; i < 9; i++) {
    const x = W * 0.08 + i * W * 0.10;
    ci(x, L.pathY + (i % 2 ? ph * 0.16 : -ph * 0.14), Math.max(2, ph * 0.05), 'rgba(201,168,111,.5)');
  }
}

/* ---------------- rita kojan (målet) ---------------- */
function drawKoja(cx, footY, s) {
  const u = s / 100;
  const X = x => cx + (x - 50) * u;
  const Y = y => footY + (y - 100) * u;
  el(cx, footY + 3 * u, 50 * u, 7 * u, 'rgba(63,122,52,.20)');
  rr(X(24), Y(52), 52 * u, 48 * u, 4 * u); ctx.fillStyle = COL.wood; ctx.fill();
  ctx.strokeStyle = COL.woodD; ctx.lineWidth = Math.max(1, 2 * u);
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X(24 + i * 13), Y(52)); ctx.lineTo(X(24 + i * 13), Y(100)); ctx.stroke(); }
  ctx.beginPath();
  ctx.moveTo(X(10), Y(58)); ctx.lineTo(X(50), Y(14)); ctx.lineTo(X(90), Y(58));
  ctx.closePath(); ctx.fillStyle = COL.leaf; ctx.fill();
  ctx.strokeStyle = COL.leafD; ctx.lineWidth = Math.max(1.5, 3 * u); ctx.stroke();
  rr(X(42), Y(74), 16 * u, 26 * u, 3 * u); ctx.fillStyle = COL.woodDD; ctx.fill();
  ci(X(69), Y(64), 4.2 * u, COL.glassOn);
  ctx.strokeStyle = COL.woodDD; ctx.lineWidth = Math.max(1, 1.6 * u);
  ctx.beginPath(); ctx.arc(X(69), Y(64), 4.2 * u, 0, Math.PI * 2); ctx.stroke();
}

/* ---------------- rita lyktan ---------------- */
function drawLamp() {
  const l = L.lamp;
  const lit = G.phase === 'tand' || G.phase === 'hit';
  let x = l.x, y = l.y, r = l.r;
  if (G.wiggle > 0) x += Math.sin(G.t * 26) * r * 0.07;
  if (G.blink > 0) {                       // mjuk andning precis när den tänds
    const k = clamp(1 - G.blink / 0.25, 0, 1);
    r *= 1 + 0.06 * Math.sin(k * Math.PI);
  }

  // glöd runt lyktan
  if (lit) {
    const gl = r * (2.7 + 0.12 * Math.sin(G.t * 3.4));
    const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, gl);
    g.addColorStop(0, 'rgba(255,209,102,.55)');
    g.addColorStop(0.5, 'rgba(255,209,102,.22)');
    g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, gl, 0, Math.PI * 2); ctx.fill();
  }

  // snöre uppåt (bara hela vägen upp under spelet – annars korsar det rubriken)
  const cordTop = (G.screen === 'spel') ? 0 : y - r * 1.45;
  ctx.strokeStyle = 'rgba(63,58,52,.55)'; ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.beginPath(); ctx.moveTo(x, cordTop); ctx.lineTo(x, y - r * 1.02); ctx.stroke();
  if (cordTop > 0) ci(x, cordTop, Math.max(2.5, r * 0.09), 'rgba(63,58,52,.65)');

  // bygel och topplock
  // a ring handle to carry the lantern by
  ctx.strokeStyle = COL.metalD; ctx.lineWidth = Math.max(2.5, r * 0.09);
  ctx.beginPath(); ctx.arc(x, y - r * 1.16, r * 0.20, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.58, y - r * 0.62); ctx.lineTo(x + r * 0.58, y - r * 0.62);
  ctx.lineTo(x + r * 0.36, y - r * 0.98); ctx.lineTo(x - r * 0.36, y - r * 0.98);
  ctx.closePath(); ctx.fillStyle = COL.metal; ctx.fill();
  ctx.strokeStyle = COL.metalL; ctx.lineWidth = Math.max(1, r * 0.04); ctx.stroke();

  // glaset
  ci(x, y, r * 0.92, lit ? COL.glassOn : COL.glassOff);
  if (lit) {
    const fg = ctx.createRadialGradient(x - r * 0.1, y + r * 0.1, r * 0.05, x, y, r * 0.92);
    fg.addColorStop(0, COL.flame); fg.addColorStop(0.55, COL.glow); fg.addColorStop(1, '#f0a83c');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.30, r * 0.20, r * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  }
  // the candle inside, with its wick (and its flame when lit)
  rr(x - r * 0.15, y + r * 0.02, r * 0.30, r * 0.66, r * 0.06);
  ctx.fillStyle = '#f6eedd'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,58,52,.75)'; ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.beginPath(); ctx.moveTo(x, y + r * 0.02); ctx.lineTo(x, y - r * 0.12); ctx.stroke();
  if (lit) {
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.52);
    ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.22, x, y - r * 0.10);
    ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.22, x, y - r * 0.52);
    ctx.fill();
  } else {
    ci(x - r * 0.44, y - r * 0.34, r * 0.16, COL.glassOffL);
    ci(x - r * 0.36, y - r * 0.50, r * 0.07, 'rgba(255,255,255,.35)');
  }
  // the frame: two bars down the glass
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = COL.metal;
  ctx.fillRect(x - r * 0.62, y - r, r * 0.09, r * 2);
  ctx.fillRect(x + r * 0.53, y - r, r * 0.09, r * 2);
  ctx.restore();
  // ram
  ctx.lineWidth = Math.max(3, r * 0.11); ctx.strokeStyle = COL.metal;
  ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, Math.PI * 2); ctx.stroke();
  // bottenplatta
  rr(x - r * 0.52, y + r * 0.74, r * 1.04, r * 0.24, r * 0.09);
  ctx.fillStyle = COL.metalD; ctx.fill();

  // ringen som visar hur länge ljuset räcker
  if (G.phase === 'tand') {
    const frac = clamp(G.ptimer / windowFor(G.hits), 0, 1);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.lineWidth = Math.max(4, r * 0.11);
    ctx.lineCap = 'round';
    ctx.strokeStyle = frac > 0.35 ? COL.mint : '#f2913f';
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  // "tryck här"-puls i första rundan
  if (G.phase === 'tand' && G.hits === 0) {
    const p = 1 + 0.05 * Math.sin(G.t * 8);
    ctx.beginPath(); ctx.arc(x, y, r * 1.34 * p, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2, r * 0.05); ctx.strokeStyle = 'rgba(255,250,243,.75)'; ctx.stroke();
  }
}

/* ---------------- rita Kotten ---------------- */
function kottenX() { return L.x0 + (L.x1 - L.x0) * (G.hits / RUNDOR); }
function drawKottenOnPath() {
  const x = kottenX();
  const s = L.kottenS;
  const bob = Math.sin(G.t * 5.2) * s * 0.02;
  const lift = G.hop > 0 ? Math.sin(Math.PI * clamp(G.hop / 0.7, 0, 1)) * s * 0.5 : 0;
  const feet = L.pathY - lift + bob;
  el(x, L.pathY + s * 0.04, s * 0.30, s * 0.09, 'rgba(63,122,52,.22)');
  KOTTEN.drawAtFeet(ctx, x, feet, s, { wave: G.screen === 'intro' ? 0.55 : 0.12 });
}

/* ---------------- skärmar ---------------- */
function frame(now) {
  const dt = Math.min(0.05, (now - (G.last || now)) / 1000);
  G.last = now;
  G.t += dt;
  update(dt);

  ctx.fillStyle = COL.skyBot;
  ctx.fillRect(0, 0, W, H);
  G.hits_ui = [];

  drawGround();
  drawKoja(L.koja.x, L.koja.y, L.kottenS * 1.05);
  if (G.screen === 'spel') drawSpelHud();      // markeringar längs stigen, bakom Kotten
  if (G.screen !== 'intro') drawKottenOnPath();
  drawLamp();

  if (G.screen === 'intro') drawIntro();
  else if (G.screen === 'klar') drawKlar();
  else drawSpelHud();

  drawHeader();
  drawBubble();
  drawParticles();
}

function drawHeader() {
  /* Kotten ligger 12–68 px från hörnet: rubriken börjar först vid 88 px, och på smala
     skärmar får stjärnraden en egen rad under rubriken i stället för att krocka med den */
  const narrow = W < 560;
  const size = narrow ? clamp(L.topH * 0.28, 15, 24) : clamp(L.topH * 0.36, 14, 30);
  text('Reaktionsbanan', 88, narrow ? L.topH * 0.42 : L.topH / 2, size, COL.ink, 'left');
  // stjärnrad
  const sr = clamp(L.topH * 0.13, 9, 15);
  const starY = narrow ? L.topH * 0.80 : L.starBox.y;
  const gap = sr * 2.5;
  for (let i = 0; i < RUNDOR; i++) {
    const x = L.starBox.x - (RUNDOR - 1 - i) * gap;
    if (i < G.stars) star(x, starY, sr, COL.star, COL.starD);
    else {
      ci(x, starY, sr * 0.82, 'rgba(255,250,243,.75)');
      ctx.strokeStyle = 'rgba(63,58,52,.20)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, starY, sr * 0.82, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // hemknapp
  const h = L.home;
  ci(h.x, h.y, h.r, 'rgba(255,250,243,.88)');
  ctx.strokeStyle = 'rgba(63,58,52,.18)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
  const s = h.r;
  ctx.fillStyle = COL.ink;
  ctx.beginPath();
  ctx.moveTo(h.x - s * 0.52, h.y + s * 0.02);
  ctx.lineTo(h.x, h.y - s * 0.45);
  ctx.lineTo(h.x + s * 0.52, h.y + s * 0.02);
  ctx.closePath(); ctx.fill();
  rr(h.x - s * 0.36, h.y - s * 0.02, s * 0.72, s * 0.46, s * 0.08); ctx.fill();
  G.hits_ui.push({ id: 'hem', x: h.x, y: h.y, w: h.r * 2.6, h: h.r * 2.6 });
}

function drawBigButton(b, id, col, colD, pulse) {
  const r = b.r * (pulse || 1);
  el(b.x, b.y + r * 0.16, r * 0.95, r * 0.22, 'rgba(63,58,52,.14)');
  ci(b.x, b.y, r, colD);
  ci(b.x, b.y, r * 0.93, col);
  ctx.beginPath();
  ctx.moveTo(b.x - r * 0.22, b.y - r * 0.34);
  ctx.lineTo(b.x + r * 0.38, b.y);
  ctx.lineTo(b.x - r * 0.22, b.y + r * 0.34);
  ctx.closePath();
  ctx.fillStyle = '#fff'; ctx.fill();
  G.hits_ui.push({ id: id, x: b.x, y: b.y, w: r * 2.3, h: r * 2.3 });
}

function drawIntro() {
  /* rubriken ovanför snörets fäste, så att snöre och ring inte går genom texten */
  const tfs = clamp(Math.min(W, H) * 0.062, 22, 44);
  const ty = L.lamp.y - L.lamp.r * 1.5 - tfs * 0.62 - 6;
  text('Tänd lyktan!', W / 2, ty, tfs, COL.ink);
  text('Tryck så fort lyktan lyser', W / 2, L.lamp.y + L.lamp.r * 1.15, clamp(Math.min(W, H) * 0.034, 12, 20), COL.dim, 'center', 'normal');
  // Kotten vinkar på stigen
  const x = L.x0 + (L.x1 - L.x0) * 0.12;
  el(x, L.pathY + L.kottenS * 0.04, L.kottenS * 0.30, L.kottenS * 0.09, 'rgba(63,122,52,.22)');
  KOTTEN.drawAtFeet(ctx, x, L.pathY + Math.sin(G.t * 5) * L.kottenS * 0.02, L.kottenS, { wave: 0.55 });
  drawBigButton(L.play, 'play', COL.mint, COL.mintD, 1 + 0.03 * Math.sin(G.t * 4));
  text('SPELA', W / 2, L.play.y + L.play.r + 24, clamp(L.play.r * 0.42, 13, 19), COL.ink);
  if (G.klarade > 0) {
    text('Du har klarat banan ' + G.klarade + (G.klarade === 1 ? ' gång' : ' gånger'),
      W / 2, L.play.y + L.play.r + 24 + clamp(H * 0.045, 18, 30), clamp(H * 0.022, 11, 16), COL.dim, 'center', 'normal');
  }
}

function drawKlar() {
  const ty = L.lamp.y - L.lamp.r * 1.6;
  text('Du klarade banan!', W / 2, ty, clamp(Math.min(W, H) * 0.062, 22, 44), COL.ink);
  // stjärnrad stor
  const sr = clamp(Math.min(W, H) * 0.035, 13, 26);
  const gap = sr * 2.6;
  const x0 = W / 2 - (RUNDOR - 1) * gap / 2;
  const sy = L.lamp.y + L.lamp.r * 1.6;
  for (let i = 0; i < RUNDOR; i++) {
    const bob = Math.sin(G.t * 2.4 + i * 0.5) * sr * 0.14;
    star(x0 + i * gap, sy + bob, sr, COL.star, COL.starD);
  }
  if (G.snabbast > 0) {
    text('Snabbaste svar: ' + Math.max(0.1, G.snabbast).toFixed(1).replace('.', ',') + ' sek',
      W / 2, sy + clamp(H * 0.05, 24, 40), clamp(H * 0.024, 12, 18), COL.dim, 'center', 'normal');
  }
  drawBigButton(L.igen, 'igen', COL.mint, COL.mintD, 1 + 0.03 * Math.sin(G.t * 4));
  text('IGEN', W / 2, L.igen.y + L.igen.r + 24, clamp(L.igen.r * 0.40, 13, 18), COL.ink);
}

function drawSpelHud() {
  // stenar längs stigen: en för varje lykta, guldfärgade när de är klara
  for (let i = 0; i <= RUNDOR; i++) {
    const x = L.x0 + (L.x1 - L.x0) * (i / RUNDOR);
    const y = L.pathY - L.pathH * 0.30;
    const r = Math.max(4, L.pathH * 0.085);
    const on = i <= G.hits;
    ci(x, y, r, on ? COL.star : 'rgba(255,250,243,.88)');
    ctx.strokeStyle = on ? COL.starD : COL.pathD;
    ctx.lineWidth = Math.max(1.5, r * 0.28);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  }
}

/* ---------------- bubbla och partiklar ---------------- */
function drawBubble() {
  if (!G.bubble || G.bubble.t <= 0) return;
  const b = G.bubble;
  const a = clamp(b.t / 0.4, 0, 1);
  const fs = clamp(Math.min(W, H) * 0.032, 12, 20);
  const tw = Math.min(W - 20, mw(b.text, fs) + 34);
  const x = clamp(W / 2 - tw / 2, 8, W - tw - 8);
  const y = L.lamp.y + L.lamp.r * 1.75;
  ctx.save();
  ctx.globalAlpha = a;
  rr(x, y, tw, fs * 2.2, fs * 1.0);
  ctx.fillStyle = 'rgba(255,250,243,.97)'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,58,52,.16)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 12, y); ctx.lineTo(W / 2, y - fs * 0.7); ctx.lineTo(W / 2 + 12, y);
  ctx.closePath(); ctx.fillStyle = 'rgba(255,250,243,.97)'; ctx.fill();
  text(b.text, x + tw / 2, y + fs * 1.1, fs, COL.ink, 'center', 'bold');
  ctx.restore();
}
function say(str, sec) { G.bubble = { text: str, t: sec || 2.2 }; }

function drawParticles() {
  G.sparks.forEach(p => {
    const a = clamp(1 - p.t / p.life, 0, 1);
    ctx.globalAlpha = a;
    if (p.star) star(p.x, p.y, p.r, COL.star, COL.starD);
    else ci(p.x, p.y, p.r * 0.6, p.col || COL.cream);
    ctx.globalAlpha = 1;
  });
  G.confetti.forEach(p => {
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.globalAlpha = clamp(p.life - p.t, 0, 1);
    ctx.fillStyle = p.col;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
    ctx.globalAlpha = 1;
  });
}

function burstAtLamp(n, fast) {
  const l = L.lamp;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 220;
    G.sparks.push({
      x: l.x + Math.cos(a) * l.r * 0.5, y: l.y + Math.sin(a) * l.r * 0.5,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      r: (fast ? 9 : 7) + Math.random() * 8, life: 1.0, t: 0,
      star: i % 3 === 0, col: COL.glow
    });
  }
}
function burstConfetti() {
  const cols = [COL.mint, COL.star, COL.leaf, '#ef9a9a', COL.glow, '#9ec7f2'];
  for (let i = 0; i < 80; i++) {
    G.confetti.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
      vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 90,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 5,
      w: 6 + Math.random() * 8, h: 8 + Math.random() * 10,
      col: cols[i % cols.length], life: 4, t: 0
    });
  }
}

/* ---------------- spelet ---------------- */
function newRound() {
  G.phase = 'vanta';
  G.ptimer = waitFor(G.hits);
}
function lightUp() {
  G.phase = 'tand';
  G.litAt = G.t;
  G.ptimer = windowFor(G.hits);
  G.blink = 0.25;
  sfx.light();
}
function hitNow() {
  const rt = G.t - G.litAt;
  const fast = rt < 0.55;
  G.lastRt = rt;
  if (G.snabbast === 0 || rt < G.snabbast) { G.snabbast = rt; saveSaved(); }
  G.hits = Math.min(RUNDOR, G.hits + 1);
  G.stars = G.hits;
  G.hop = 0.0001;
  G.phase = 'hit';
  G.ptimer = 0.75;
  (fast ? sfx.fast : sfx.hit)();
  burstAtLamp(fast ? 14 : 9, fast);
  G.fastT = fast ? 0.9 : 0;
  if (fast) { say('Snabbt!', 0.9); speak('Snabbt!'); }
  else { say('Bra!', 0.9); speak('Bra!'); }
  if (G.hits >= RUNDOR) G.ptimer = 1.0;      // liten paus innan festen
}
function earlyNow() {
  G.phase = 'tidig';
  G.ptimer = 1.0;
  G.wiggle = 1.0;
  sfx.early();
  say('Vänta på ljuset!', 1.6);
  speak('Vänta på ljuset');
}
function missNow() {
  G.phase = 'miss';
  G.ptimer = 1.2;
  G.wiggle = 1.0;
  sfx.miss();
  say('Oj, den slocknade – igen!', 1.8);
  speak('Oj, den slocknade. Igen!');
}
function finish() {
  G.screen = 'klar';
  skolKlar(G.hits / RUNDOR * 100);
  G.runs++;
  G.klarade++;
  saveSaved();
  G.confetti = [];
  burstConfetti();
  sfx.win();
  speak('Du klarade banan!');
}

function update(dt) {
  if (G.bubble) { G.bubble.t -= dt; if (G.bubble.t <= 0) G.bubble = null; }
  if (G.wiggle > 0) G.wiggle -= dt;
  if (G.blink > 0) G.blink -= dt;
  if (G.hop > 0) { G.hop += dt; if (G.hop > 0.7) G.hop = 0; }
  if (G.fastT > 0) G.fastT -= dt;

  G.sparks.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; });
  G.sparks = G.sparks.filter(p => p.t < p.life);
  G.confetti.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt; p.rot += p.vr * dt; });
  G.confetti = G.confetti.filter(p => p.t < p.life && p.y < H + 40);

  if (G.screen !== 'spel') return;
  switch (G.phase) {
    case 'vanta':
      G.ptimer -= dt;
      if (G.ptimer <= 0) lightUp();
      break;
    case 'tand':
      G.ptimer -= dt;
      if (G.ptimer <= 0) missNow();
      break;
    case 'hit':
      G.ptimer -= dt;
      if (G.ptimer <= 0) {
        if (G.hits >= RUNDOR) finish();
        else newRound();
      }
      break;
    case 'tidig':
    case 'miss':
      G.ptimer -= dt;
      if (G.ptimer <= 0) newRound();
      break;
  }
}

/* ---------------- händelser ---------------- */
function tapNow() {
  if (G.screen !== 'spel') return;
  if (G.phase === 'tand') hitNow();
  else if (G.phase === 'vanta') earlyNow();
}

function startGame() {
  G.screen = 'spel';
  skolStart();
  G.hits = 0; G.stars = 0; G.rtList = [];
  G.sparks = []; G.confetti = []; G.hop = 0; G.wiggle = 0; G.lastRt = 0;
  newRound();
  say('Tryck när lyktan lyser!', 3.2);
  speak('Tryck när lyktan lyser');
}

function doHit(h) {
  if (h.id === 'hem') { if (window.__rostStopp) window.__rostStopp(); G.screen = 'intro'; G.sparks = []; G.confetti = []; return; }
  if (h.id === 'play' || h.id === 'igen') { startGame(); return; }
}
function hitAt(p) {
  for (let i = G.hits_ui.length - 1; i >= 0; i--) {
    const h = G.hits_ui[i];
    if (p.x >= h.x - h.w / 2 && p.x <= h.x + h.w / 2 && p.y >= h.y - h.h / 2 && p.y <= h.y + h.h / 2) return h;
  }
  return null;
}

/* ---------------- pekare ---------------- */
function pt(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  const p = pt(e);
  const h = hitAt(p);
  if (h) { doHit(h); return; }
  tapNow();
});
window.addEventListener('contextmenu', e => e.preventDefault());

/* ---------------- storlek ---------------- */
function resize() {
  DPR = Math.min(2.5, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(300, window.innerHeight);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layout();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));

/* ---------------- loop ---------------- */
window.__errs = [];
function draw(now) {
  requestAnimationFrame(draw);
  if (Math.abs(window.innerWidth - W) > 1 || Math.abs(window.innerHeight - H) > 1) resize();
  try { frame(now); }
  catch (e) { window.__errs.push(String(e && e.stack || e)); }
}

/* ---------------- testkrok ---------------- */
window.__rb = {
  state: () => ({
    screen: G.screen, phase: G.phase, hits: G.hits, stars: G.stars,
    ptimer: +G.ptimer.toFixed(2), lit: G.phase === 'tand',
    window: windowFor(G.hits), lastRt: +G.lastRt.toFixed(2),
    snabbast: +G.snabbast.toFixed(2), klarade: G.klarade,
    hits_ui: G.hits_ui.map(h => h.id), errs: window.__errs.length,
    W, H, landscape: L.landscape, lamp: L.lamp, pathY: L.pathY
  }),
  tap: tapNow,
  start: startGame,
  light: () => { if (G.screen === 'spel') lightUp(); },
  soon: (ms) => { G.ptimer = ms / 1000; },
  force: (ph) => { if (G.screen === 'spel') { G.phase = ph; G.ptimer = 1.0; } },
  hit: () => { if (G.screen === 'spel' && G.phase !== 'tand') { G.hits = Math.min(RUNDOR - 1, G.hits); lightUp(); hitNow(); } },
  clear: () => { G.klarade = 0; G.snabbast = 0; saveSaved(); },
  layout: () => ({ lamp: L.lamp, pathY: L.pathY, pathH: L.pathH, horizon: L.horizon, kottenS: L.kottenS, play: L.play, igen: L.igen, home: L.home })
};

/* ---------------- start ---------------- */
loadSaved();
resize();
requestAnimationFrame(draw);

// Service worker bara över https – på localhost ska testet alltid se färsk kod
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
