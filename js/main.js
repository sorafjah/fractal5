import * as T from 'three';
import { CFG, VERSION } from './cfg.js?v=20261229a';
import { SHAPES } from './shapes.js?v=20261229a';
import { View, ease } from './view.js?v=20261229a';
import { rb } from './text.js?v=20261229a';
import { shapeIcon, ic, how, swipe } from './icons.js?v=20261229a';
import { sfx, wake, sound } from './sfx.js?v=20261229a';

const $ = s => document.querySelector(s), INF = 5, clamp = T.MathUtils.clamp;
const cv = $('#view'), v = new View(cv);
const st = { shape: 0, level: INF, depth: 0, stack: [], auto: true, paused: true, anim: null, vel: [0, 0], step: 0, busy: false, playing: false, hold: 0 };
const target = l => l === INF ? v.S.inf : l;
const wrap = (el, s) => { el.innerHTML = rb(s); };

// ---- 画面の部品 ----
$('#shapes').innerHTML = SHAPES.map((s, i) => `<button data-i="${i}" aria-label="${s.name.replace(/《.*?》/g, '')}">${shapeIcon[s.id]}</button>`).join('');
$('#zin').innerHTML = ic.in + '<span>ちかく</span>'; $('#zout').innerHTML = ic.out + '<span>とおく</span>'; $('#reset').innerHTML = ic.home + '<span>もとに<wbr> もどす</span>'; $('#auto').innerHTML = ic.auto + '<span>じどうで まわる</span>';
$('#dive').innerHTML = ic.dive + `<span>${rb('中《なか》へ もぐる')}</span>`; $('#up').innerHTML = ic.up + `<span>${rb('ひとつ 外《そと》へ')}</span>`;
$('#levels .row').innerHTML = `<button id="play" aria-label="じゅんばんに見る"></button>` + [0, 1, 2, 3, 4].map(n => `<button class="lv" data-l="${n}">${n}</button>`).join('') + `<button class="lv inf" data-l="${INF}">ずっと</button>`;
$('#ver').textContent = VERSION;

function count(n) { const c = Math.round(v.S.count(n)); return c < 10000 ? c.toLocaleString() : `${Math.floor(c / 10000)}万《まん》${c % 10000 ? (c % 10000).toLocaleString() : ''}`; }
function paintUI() {
  if (!v.S) return; const S = v.S;
  wrap($('#title h1'), S.name); wrap($('#now'), message());
  document.querySelectorAll('#shapes button').forEach((b, i) => { b.classList.toggle('on', i === st.shape); b.setAttribute('aria-pressed', i === st.shape); });
  document.querySelectorAll('.lv').forEach(b => { b.classList.toggle('on', +b.dataset.l === st.level); b.setAttribute('aria-pressed', +b.dataset.l === st.level); });
  const n = st.level, u = S.unit;
  wrap($('#levels .cap'), `<b>段階《だんかい》</b><span>${n === INF ? `${u}が 数《かぞ》えきれない` : n === 0 ? 'はじめの 形《かたち》' : `${u}が <strong>${count(n)}</strong>${{ ball: '個《こ》', tree: n % 4 === 0 ? '本《ぽん》' : n === 1 ? '本《ぼん》' : '本《ほん》' }[S.id] || '個《こ》'}`}</span>`);
  $('#play').innerHTML = st.playing ? ic.stop : ic.play; $('#play').classList.toggle('on', st.playing); $('#play').setAttribute('aria-label', st.playing ? 'とめる' : 'じゅんばんに見る');
  $('#auto').classList.toggle('on', st.auto); $('#auto').setAttribute('aria-pressed', st.auto);
  $('#up').hidden = !st.depth; $('#dive').disabled = $('#up').disabled = st.busy; $('#ui').classList.toggle('busy', st.busy);
  $('#mute').innerHTML = sound.on ? ic.sound : ic.mute; $('#mute').setAttribute('aria-label', sound.on ? '音を消す' : '音を出す');
  document.documentElement.style.setProperty('--ac', S.ac || S.pal[1]); document.documentElement.style.setProperty('--bg', S.bg[1]);
}
function sizeText() { // もとの何分の何か。わり切れない図形は、近い分数で「やく」をつける
  const x = v.S.s ** st.depth, whole = Math.abs(v.S.s - 1 / 3) < 1e-9 || v.S.s === .5; let a = 1, b = Math.round(1 / x);
  if (!whole && x > .22) { let e = 9; for (let q = 2; q <= 5; q++) for (let p = 1; p < q; p++) if (Math.abs(p / q - x) < e - 1e-9) { e = Math.abs(p / q - x); a = p; b = q; } }
  return `もとの <strong>${whole ? '' : 'やく '}${b.toLocaleString()}分《ぶん》の${a}</strong>`;
}
function message() {
  if (st.anim?.kind === 'mark') return 'この 小《ちい》さい 部分《ぶぶん》に 近《ちか》づきます。形《かたち》を よく 見《み》ていてね。';
  if (st.anim?.kind === 'dive') return st.anim.up ? 'ひとつ 外《そと》へ もどっています。' : 'どんどん 近《ちか》づいています。';
  if (st.depth) return `${st.depth}回《かい》 もぐりました。いまの 大《おお》きさは ${sizeText()}。それでも 同《おな》じ形《かたち》です。`;
  return v.S.rule;
}

// ---- 動き ----
const lerpAnim = (kind, sec, on, done) => { st.anim = { kind, t: 0, sec, on, done }; };
function setLevel(l, quiet) {
  if (st.busy) return; st.level = l; const a = v.lv, b = target(l); v.endless = l === INF && a === b;
  if (a !== b) lerpAnim('level', CFG.growSec * Math.max(1, Math.min(2.4, Math.abs(b - a) * .55)), t => { v.lv = a + (b - a) * ease(t); }, () => { v.endless = l === INF; v.dirty = true; });
  if (!quiet) sfx.level(l); hideCmp(); paintUI();
}
function stopPlay() { if (st.playing) { st.playing = false; paintUI(); } }
function play() { if (st.playing) return stopPlay(); if (st.busy) return; st.playing = true; st.next = 0; st.wait = 0; st.auto = true; }
async function setShape(i, first) {
  if (st.busy || i === st.shape && !first) return; st.playing = false; st.busy = true; st.depth = 0; st.stack = []; st.anim = null; hideCmp();
  document.querySelectorAll('#shapes button').forEach((b, j) => b.classList.toggle('on', j === i)); if (!first) { v.freeze(); sfx.shape(); }
  await v.shape(i); st.shape = i; if (!first) v.mix = 1; v.lv = target(st.level); v.endless = st.level === INF; st.busy = false; layout(); paintUI();
}
// 向きはそのままで、全体が見える所へもどす
function goHome(done) {
  if (Math.abs(v.z - 1) < .002 && v.tg.distanceTo(v.c0) < .002) return done?.();
  const z0 = Math.log(v.z), g0 = v.tg.clone();
  lerpAnim('home', CFG.homeSec, t => { const k = ease(t); v.z = Math.exp(z0 * (1 - k)); v.tg.lerpVectors(g0, v.c0, z0 < 0 ? 1 - (1 - k) * v.z : k); }, () => { v.z = 1; v.tg.copy(v.c0); done?.(); });
}
function dive() {
  if (st.busy) return; stopPlay(); hideCmp(); tipDone(2); st.busy = true; st.auto = false; st.vel = [0, 0];
  const go = () => {
    const kid = v.bestKid(); v.startDive(kid, 0); v.endless = false;
    lerpAnim('mark', CFG.markSec, t => { v.hi = Math.min(1, t * 5) * (.8 + .2 * Math.cos(t * 12.6)); ring(kid); }, () => {
      shoot(); sfx.dive(false); ring(null);
      lerpAnim('dive', CFG.diveSec, t => { v.dive.t = ease(t); v.hi = clamp(1 - t * 3, 0, 1); }, () => {
        v.dive.t = 1; v.draw(16); v.freeze(); v.dive = null; v.hi = 0; st.stack.push(kid); st.depth++; v.endless = st.level === INF; st.busy = false; sfx.same(); showCmp(); paintUI();
      }); paintUI();
    }); paintUI();
  };
  if (st.level === 0) { st.busy = false; setLevel(INF, true); const a = st.anim, d = a.done; st.busy = true; a.done = () => { d(); goHome(go); }; } else { if (st.anim?.kind === 'level') { v.lv = target(st.level); st.anim = null; } goHome(go); }
  paintUI();
}
function rise() {
  if (st.busy || !st.depth) return; stopPlay(); hideCmp(); st.busy = true; st.auto = false; st.vel = [0, 0];
  if (st.anim?.kind === 'level') { v.lv = target(st.level); st.anim = null; }
  goHome(() => {
    const kid = st.stack.pop(); v.draw(16); v.freeze(); v.startDive(kid, 1); v.endless = false; sfx.dive(true);
    lerpAnim('dive', CFG.diveSec * .8, t => { v.dive.t = 1 - ease(t); }, () => { v.dive = null; st.depth--; v.endless = st.level === INF; st.busy = false; paintUI(); }); st.anim.up = true; paintUI();
  }); paintUI();
}
// もぐる前の絵をとっておいて、あとでくらべる
const cc = $('#cmp canvas'), cx = cc.getContext('2d'); let cmpT = 0;
function shoot() {
  v.hi = .9; v.dirty = true; const px = v.px; v.px = Math.max(px, 420e3); v.wasMoving = false; v.draw(16); v.px = px;
  const f = free(), s = Math.min(f.w, f.h) * 1.04, x = f.x + f.w / 2 - s / 2, y = f.y + f.h / 2 - s / 2, q = cv.width / v.W; cx.drawImage(cv, x * q, y * q, s * q, s * q, 0, 0, 320, 320);
  v.hi = 0;
}
function showCmp() { $('#cmp p').innerHTML = rb('<b>もぐる前《まえ》</b>黄色《きいろ》い ところが、いまの 形《かたち》です。くらべてみよう。'); $('#cmp').hidden = false; }
function hideCmp() { $('#cmp').hidden = true; }
$('#cmp').onclick = hideCmp;
function ring(k) { const m = $('#mark'); m.style.opacity = k ? 1 : 0; if (!k) return; const p = v.project(k), c = m.firstElementChild; c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.setAttribute('r', p.r * .92); }

// ---- 最初の一言（1つずつ） ----
const TIPS = [swipe + `<p>${rb('ゆびで なぞって、回《まわ》してみよう')}</p>`, `<p>${rb('さわった ところに 近《ちか》づけるよ')}</p>`, `<p>${rb('「中《なか》へ もぐる」を おしてみよう')}</p>`];
function tip(i) { st.step = i; const t = $('#tip'); t.hidden = i > 2; $('#dive').classList.toggle('call', i === 2); if (i < 3) { t.innerHTML = TIPS[i]; t.dataset.i = i; } }
function tipDone(i) { if (st.step === i || i === 2 && st.step < 3) { st.step = -1; $('#tip').hidden = true; $('#dive').classList.remove('call'); if (i < 2) setTimeout(() => { if (st.step === -1) tip(i + 1); }, 1400); else st.step = 3; } }

// ---- 操作 ----
const pts = new Map(); let pin = null, tap = null;
cv.addEventListener('pointerdown', e => { if (st.paused) return; wake(); try { cv.setPointerCapture(e.pointerId); } catch { /* テストの合成イベント */ } pts.set(e.pointerId, [e.clientX, e.clientY]); st.vel = [0, 0]; if (st.busy) return; if (st.anim?.kind === 'home') st.anim = null;
  tap = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), move: 0 } : null; pin = null; });
cv.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p || st.busy) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (tap) tap.move += Math.hypot(dx, dy);
  if (pts.size === 1) { if (tap && tap.move < 7) return; const k = CFG.dragSpeed / Math.min(v.W, v.H) * Math.min(1, .35 + v.z * .65); turn(-dx * k, dy * k); const n = performance.now(), d = Math.max(8, n - (st.mt || 0)) / 1000; st.mt = n; st.vel = [clamp(-dx * k / d, -5, 5) * .5 + st.vel[0] * .5, clamp(dy * k / d, -5, 5) * .5 + st.vel[1] * .5]; if (st.auto) { st.auto = false; stopPlay(); paintUI(); } if (tap?.move > 40 || !tap) tipDone(0); }
  else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (!pin) { pin = { d, a: v.pick(mx, my, 10) || v.tg.clone() }; return; } if (st.auto) { st.auto = false; paintUI(); } v.zoom(pin.d / Math.max(d, 10), pin.a); pin.d = d; tipDone(1); }
});
const lift = e => { if (!pts.delete(e.pointerId)) return; pin = null;
  if (tap && e.type === 'pointerup' && tap.move < 7 && performance.now() - tap.t < 350 && !st.busy) { const a = v.pick(tap.x, tap.y, 4); if (a && v.z > CFG.zoomMin * 1.05) { sfx.tap(); near(a, CFG.tapZoom); tipDone(1); } }
  if (performance.now() - (st.mt || 0) > 90 || e.type === 'pointercancel') st.vel = [0, 0]; tap = null; };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('wheel', e => { e.preventDefault(); if (st.busy || st.paused) return; v.zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016), e.deltaY < 0 ? v.pick(e.clientX, e.clientY, 10) : null); }, { passive: false });
function near(a, g) { let last = 0; lerpAnim('home', .6, t => { const k = ease(t); v.zoom(g ** (k - last), a); last = k; }); }
function turn(a, e) { v.az += a; v.el = clamp(v.el + e, CFG.elMin, CFG.elMax); v.dirty = true; }
const keys = new Set();
addEventListener('keydown', e => { if (st.paused) { return; } if (/^Arrow|^[+\-=;]$/.test(e.key)) { keys.add(e.key); if (e.key.startsWith('Arrow') && !e.target.closest?.('button')) e.preventDefault(); if (st.auto) { st.auto = false; paintUI(); } } if (/^[0-5]$/.test(e.key) && !st.busy) { stopPlay(); setLevel(+e.key); } if (e.key === 'Enter' && !e.target.closest?.('button')) dive(); });
addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => { keys.clear(); st.hold = 0; });
// まん中が あなでも、近くの面をさがして近づく
function hold(b, d) { let end = () => { st.hold = 0; }; b.addEventListener('pointerdown', e => { wake(); if (st.busy) return; b.setPointerCapture?.(e.pointerId); if (st.anim?.kind === 'home') st.anim = null; aim(d); sfx.tap(); tipDone(1); st.tapHold = performance.now(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { if (!st.hold) return; if (performance.now() - st.tapHold < 220) { const a = st.aim, g = d > 0 ? .7 : 1.45; end(); let l = 0; lerpAnim('home', .4, t => { const k = ease(t); v.zoom(g ** (k - l), a); l = k; }); } else end(); });
  b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !st.busy) { e.preventDefault(); aim(d); st.hold = 0; v.zoom(d > 0 ? .75 : 1.35, st.aim); } }); }
function aim(d) { const f = free(); st.hold = d; st.aim = d > 0 ? v.pick(f.x + f.w / 2, f.y + f.h / 2, Math.min(f.w, f.h) * (v.S.snap ? .09 : .03)) || v.tg.clone() : null; }
hold($('#zin'), 1); hold($('#zout'), -1);
$('#reset').onclick = () => { if (st.busy) return; stopPlay(); sfx.tap(); st.vel = [0, 0]; hideCmp(); const back = () => { const a0 = v.az, e0 = v.el, z0 = Math.log(v.z), g0 = v.tg.clone(), a1 = CFG.az + Math.round((a0 - CFG.az) / 6.28318) * 6.28318; lerpAnim('home', CFG.homeSec, t => { const k = ease(t); v.az = a0 + (a1 - a0) * k; v.el = e0 + (CFG.el - e0) * k; v.z = Math.exp(z0 * (1 - k)); v.tg.lerpVectors(g0, v.c0, k); }); };
  if (st.depth) { v.freeze(); st.depth = 0; st.stack = []; } if (st.anim?.kind === 'level') v.lv = target(st.level), v.endless = st.level === INF; back(); paintUI(); };
$('#auto').onclick = () => { st.auto = !st.auto; st.vel = [0, 0]; sfx.tap(); paintUI(); };
$('#dive').onclick = dive; $('#up').onclick = rise;
$('#shapes').onclick = e => { const b = e.target.closest('button'); if (b) setShape(+b.dataset.i); };
$('#levels').onclick = e => { const b = e.target.closest('.lv'); if (b) { stopPlay(); setLevel(+b.dataset.l); } else if (e.target.closest('#play')) { play(); paintUI(); } };
$('#mute').onclick = () => { sound.on = !sound.on; sfx.tap(); paintUI(); };
$('#ruby').onclick = () => { const off = document.body.classList.toggle('noruby'); $('#ruby').setAttribute('aria-pressed', !off); layout(); };
addEventListener('click', wake, true);

// ---- 説明 ----
function intro() {
  st.paused = true; st.hold = 0; keys.clear(); const c = (a, h, t) => `<li>${how[a]}<h3>${rb(h)}</h3><p>${rb(t)}</p></li>`;
  $('#intro').innerHTML = `<div class="box" role="dialog" aria-modal="true"><h2>フラクタル３D</h2><p class="lead">${rb('大《おお》きな 形《かたち》の 中《なか》に、同《おな》じ 形《かたち》が 何回《なんかい》も 出《で》てくる。それが「フラクタル」です。')}</p>
  <ul>${c('turn', '回《まわ》す', 'ゆび 1本《ぽん》で なぞる')}${c('near', '近《ちか》づく', '見《み》たい ところを さわる。ゆび 2本《ほん》で 広《ひろ》げる')}${c('level', '細《こま》かくする', '下《した》の「段階《だんかい》」の 数字《すうじ》を おす')}${c('dive', '中《なか》へ もぐる', '小《ちい》さい 部分《ぶぶん》が、もとと 同《おな》じ 形《かたち》か たしかめる')}</ul>
  <button id="start">はじめる</button></div>`; $('#intro').hidden = false; $('#start').focus({ preventScroll: true });
  $('#start').onclick = () => { wake(); sfx.shape(); $('#intro').hidden = true; st.paused = false; cv.focus?.(); if (!st.seen) { st.seen = true; tip(0); } };
}
$('#help').onclick = intro;

// ---- 大きさ ----
const vis = el => el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
function free() { // 操作の部品に かくれない、いちばん大きい四角
  const W = innerWidth, H = innerHeight, h = $('#title').getBoundingClientRect(), n = $('#shapes').getBoundingClientRect(), z = $('#zoom').getBoundingClientRect(), f = $('#levels').getBoundingClientRect(), d = $('#dive').getBoundingClientRect(), side = n.height > n.width;
  const x0 = side ? n.right + 6 : 8, x1 = side ? z.left - 6 : W - 8, y0 = h.bottom + 4, y1 = side && f.right < d.left && H < 480 ? Math.min(f.top, H) - 2 : Math.min(f.top, side ? H : Math.min(n.top, z.top)) - 6;
  return { x: x0, y: y0, w: Math.max(80, x1 - x0), h: Math.max(80, y1 - y0) };
}
function layout() { v.resize(innerWidth, innerHeight, free()); }
addEventListener('resize', layout); document.fonts?.ready.then(() => v.S && layout());

// ---- 時計 ----
let last = 0, manual = false;
function update(dt) {
  if (v.mix > 0) { v.mix = Math.max(0, v.mix - dt / CFG.fadeSec); v.dirty = true; }
  const a = st.anim; if (a) { a.t = Math.min(1, a.t + dt / a.sec); a.on(a.t); v.dirty = true; if (a.t >= 1 && st.anim === a) { st.anim = null; a.done?.(); if (!st.anim) paintUI(); } }
  if (st.paused) return;
  if (st.playing && !st.anim) { st.wait -= dt; if (st.wait <= 0) { if (st.next > INF) { st.playing = false; paintUI(); } else { setLevel(st.next++); st.wait = CFG.growHold; } } }
  if (st.busy) return;
  if (st.auto && !pts.size) turn(CFG.autoSpeed * dt, 0);
  else if (!pts.size && Math.hypot(...st.vel) > .02) { turn(st.vel[0] * dt, st.vel[1] * dt); const k = Math.exp(-CFG.inertia * dt); st.vel = st.vel.map(x => x * k); }
  if (st.hold) v.zoom(Math.exp(-st.hold * CFG.zoomHold * dt), st.aim);
  if (keys.size) { const k = 1.6 * dt; turn((keys.has('ArrowLeft') - keys.has('ArrowRight')) * -k, (keys.has('ArrowUp') - keys.has('ArrowDown')) * k); const z = keys.has('+') || keys.has(';') || keys.has('=') ? 1 : keys.has('-') ? -1 : 0; if (z) { const f = free(); v.zoom(Math.exp(-z * dt), z > 0 ? v.pick(f.x + f.w / 2, f.y + f.h / 2, 16) : null); } }
}
function frame(now) { requestAnimationFrame(frame); if (manual || document.hidden) { last = now; return; } const ms = now - last; last = now; update(Math.min(ms / 1000, 1 / 30)); v.draw(ms); }

// ---- スマホ・タブレットで拡大やスクロールが起きないように ----
document.addEventListener('gesturestart', e => e.preventDefault()); let lt = 0;
document.addEventListener('touchend', e => { const n = Date.now(); if (n - lt < 300 && !e.target.closest('button')) e.preventDefault(); lt = n; }, { passive: false });
document.addEventListener('touchmove', e => { if (!e.target.closest('.box')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());

window.__game = { state: st, view: v, camera: v, entities: SHAPES, get frames() { return v.frames; },
  api: { manual(x = true) { manual = x; }, tick(n = 1, dt = 1 / 60, draw = true) { for (let i = 0; i < n; i++) update(dt); if (draw) v.draw(16); }, start() { $('#start')?.click(); }, setShape, setLevel, dive, rise, turn, free, stats: () => ({ px: Math.round(v.px), ema: v.ema, n: v.n, lv: v.level(), z: v.z, depth: st.depth }) } };
try { await setShape(0, true); intro(); $('#boot').remove(); requestAnimationFrame(t => { last = t; frame(t); }); }
catch (e) { $('#boot').innerHTML = '<p>この 端末では 3Dの 絵を 出せませんでした。<br>ブラウザを 新しくするか、ほかの 端末で ためしてください。</p>'; console.error(e); }
