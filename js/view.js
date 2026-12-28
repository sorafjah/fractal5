// 図形を描く係。カメラ・段階・「もぐる」の計算と、端末の速さに合わせた画質の調整をする。
import * as T from 'three';
import { CFG } from './cfg.js?v=20261229a';
import { SHAPES } from './shapes.js?v=20261229a';
import { VERT, scene, POST, COPY } from './shader.js?v=20261229a';
const V3 = T.Vector3, Q = T.Quaternion, clamp = T.MathUtils.clamp, UP = new V3(0, 1, 0);
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const ease = t => t * t * t * (t * (6 * t - 15) + 10);

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.setPixelRatio(1);
    this.half = !!(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float'));
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene();
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.tri = new T.Mesh(g); this.tri.frustumCulled = false; this.sc.add(this.tri);
    const rt = type => new T.WebGLRenderTarget(4, 4, { depthBuffer: false, type, generateMipmaps: false });
    this.move = rt(T.UnsignedByteType); this.samp = rt(T.UnsignedByteType); this.acc = rt(this.half ? T.HalfFloatType : T.UnsignedByteType); this.snap = rt(T.UnsignedByteType);
    this.pickRT = new T.WebGLRenderTarget(5, 5, { depthBuffer: false, magFilter: T.NearestFilter, minFilter: T.NearestFilter });
    const raw = (frag, u, x) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false, ...x });
    this.post = raw(POST, { uA: { value: null }, uB: { value: null }, uMix: { value: 0 }, uSharp: { value: 0 }, uSize: { value: new T.Vector2() }, uTex: { value: new T.Vector2() } });
    this.copy = raw(COPY, { uA: { value: null }, uSize: { value: new T.Vector2() }, uAlpha: { value: 1 } }, { transparent: true, blending: T.NormalBlending });
    this.raw = raw; this.mats = {};
    const M = () => ({ value: new T.Matrix3() }), v = () => ({ value: new V3() }), n = (x = 0) => ({ value: x }), w = () => ({ value: new T.Vector2() });
    this.u = { uRes: w(), uJit: w(), uShift: w(), uSoft: w(), uHd: w(), uPick: { value: new T.Vector4() }, uMode: n(), uCam: v(), uUp: v(), uL: v(), uC: v(), uCo: v(), uBgA: v(), uBgB: v(), uHc: v(),
      uPal: { value: [0, 1, 2, 3, 4].map(() => new V3()) }, uRot: M(), uCm: M(), uHm: M(), uTan: n(), uLevel: n(), uDive: n(), uR: n(), uFloor: n(), uFloorA: n(1), uAo: n(1), uHi: n(), uFar: n(1) };
    this.px = CFG.pxStart; this.cap = CFG.pxMax; this.ema = 0; this.good = 0; this.trials = 0; this.slow = CFG.slowMs;
    this.shift = [0, 0]; this.fit = 1; this.W = this.H = 1; this.dpr = 1;
    this.az = CFG.az; this.el = CFG.el; this.z = 1; this.lv = 0; this.dive = null; this.mix = 0; this.hi = 0;
    this.tg = new V3(); this.dirty = true; this.tile = 0; this.n = 0; this.idle = 0; this.frames = 0;
    canvas.addEventListener('webglcontextrestored', () => { this.px = CFG.pxMin * 2; this.cap = this.px * 2; this.dirty = true; });
  }
  // free = 図形を見せたい四角（CSSピクセル）
  resize(W, H, free) {
    this.W = W; this.H = H; this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.r.setSize(Math.round(W * this.dpr), Math.round(H * this.dpr), false);
    this.shift = [((free.x + free.w / 2) / W * 2 - 1) * W / H, 1 - (free.y + free.h / 2) / H * 2];
    this.fit = Math.min(free.w, free.h) / H; this.dirty = true;
  }
  mat(S) {
    const k = S.id; if (this.mats[k]) return this.mats[k];
    const def = `#define STEPS 130\n#define SHSTEPS 34\n#define KS ${S.K.toFixed(2)}\n${S.mirror ? '#define MIRROR\n' : ''}${S.id === 'tree' ? '#define TREE\n' : ''}`;
    return this.mats[k] = this.raw(scene(S).replace('#define ITER', def + '#define ITER'), this.u);
  }
  async shape(i) {
    const S = SHAPES[i], m = this.mat(S);
    this.tri.material = m; await this.r.compileAsync(this.sc, this.cam); // 画面を止めずに じゅんびする
    this.S = S; this.iq = S.up.clone().invert(); this.dive = null; this.mix = 0; this.hi = 0; this.z = 1; this.tg.copy(S.C).applyQuaternion(S.up); this.c0 = this.tg.clone();
    const u = this.u, c = new T.Color(), hex = (h, v) => { c.set(h).convertLinearToSRGB(); v.set(c.r, c.g, c.b); };
    S.pal.forEach((h, j) => hex(h, u.uPal.value[j])); hex(S.bg[0], u.uBgA.value); hex(S.bg[1], u.uBgB.value);
    u.uC.value.copy(S.C); u.uR.value = S.R; u.uFloor.value = S.floor; this.dirty = true;
  }
  get home() { return this.S.R * CFG.fill / Math.sin(Math.atan(CFG.tanV * this.fit)); }
  // いまのカメラ（図形の座標）
  camera() {
    const ce = Math.cos(this.el), dir = new V3(Math.sin(this.az) * ce, Math.sin(this.el), Math.cos(this.az) * ce);
    const right = new V3(Math.cos(this.az), 0, -Math.sin(this.az)), up = dir.clone().cross(right), d = this.home * this.z;
    const pos = this.tg.clone().addScaledVector(dir, d), o = v => v.clone().applyQuaternion(this.iq);
    const L = right.clone().multiplyScalar(-.62).add(new V3(dir.x, 0, dir.z).normalize().multiplyScalar(.62)).add(UP.clone().multiplyScalar(1.0)).normalize();
    const c = { pos: o(pos), rot: new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(o(right), o(up), o(dir))), L: o(L), up: o(UP), s: 1 };
    const D = this.dive; if (!D) return c;
    const t = D.t, k = D.kid.s ** t, q = new Q().slerp(D.kid.q, t);
    c.pos.sub(D.f).applyQuaternion(q).multiplyScalar(k).add(D.f); c.rot.premultiply(q); c.L.applyQuaternion(q); c.up.applyQuaternion(q); c.s = k; c.q = q; return c;
  }
  // 相似の中心 f = c + sR f
  static fix(k) { const m = new T.Matrix4().makeRotationFromQuaternion(k.q).elements, s = k.s;
    return new V3().copy(k.c).applyMatrix3(new T.Matrix3().set(1 - s * m[0], -s * m[4], -s * m[8], -s * m[1], 1 - s * m[5], -s * m[9], -s * m[2], -s * m[6], 1 - s * m[10]).invert()); }
  // いま いちばん見やすい「もとと同じ形」の部分
  bestKid() {
    const c = this.camera(), dir = c.pos.clone().sub(this.S.C).normalize(); let b = -9, r = null;
    for (const k of this.S.kids) { const o = this.S.C.clone().applyQuaternion(k.q).multiplyScalar(k.s).add(k.c).sub(this.S.C).normalize(), v = o.dot(dir) + .3 * o.dot(c.up); if (v > b) { b = v; r = k; } }
    return r;
  }
  startDive(kid, t) { this.dive = { kid, f: View.fix(kid), t }; this.setHi(kid); this.dirty = true; }
  setHi(k) { const u = this.u, m = new T.Matrix4().makeRotationFromQuaternion(k.q.clone().invert()); u.uHm.value.setFromMatrix4(m).multiplyScalar(1 / k.s); u.uHc.value.copy(k.c); const h = new V3(1, 0, 0).applyQuaternion(k.q); u.uHd.value.set(h.x, h.z).normalize(); }
  setUniforms(aspectH) {
    const u = this.u, c = this.camera(), D = this.dive, t = D ? D.t : 0;
    u.uCam.value.copy(c.pos); u.uRot.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(c.rot)); u.uL.value.copy(c.L); u.uUp.value.copy(c.up);
    u.uShift.value.set(...this.shift); u.uTan.value = CFG.tanV; u.uLevel.value = this.level(); u.uDive.value = t; u.uAo.value = c.s * Math.min(1, this.z); u.uHi.value = this.hi; u.uFar.value = (this.home + this.S.R) * 2.5;
    u.uFloorA.value = D ? clamp(1 - t * 5, 0, 1) : 1;
    if (D) { const q = c.q.clone().invert(), k = c.s; u.uCm.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)).multiplyScalar(1 / k); u.uCo.value.copy(D.f).applyQuaternion(q).multiplyScalar(-1 / k).add(D.f); }
    else { u.uCm.value.identity(); u.uCo.value.set(0, 0, 0); }
  }
  level() { // 「ずっと」のときは、近づいた分だけ 細かい段を足す
    let l = this.lv; if (this.endless && this.z < 1) l += Math.log(this.z) / Math.log(this.S.s);
    return Math.min(l + (this.dive ? this.dive.t : 0), 10.99);
  }
  pass(mat, rt) { this.tri.material = mat; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); }
  size(rt, px) { const k = Math.min(Math.sqrt(px / (this.W * this.H)), this.dpr), w = Math.max(8, Math.round(this.W * k)), h = Math.max(8, Math.round(this.H * k)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); return [w, h]; }
  present(rt, sharp) {
    const u = this.post.uniforms, c = this.canvas; u.uA.value = rt.texture; u.uB.value = this.snap.texture; u.uMix.value = this.mix; u.uSharp.value = sharp; u.uSize.value.set(c.width, c.height); u.uTex.value.set(rt.width, rt.height);
    this.pass(this.post, null); this.shown = rt;
  }
  copyTo(src, dst, a) { const u = this.copy.uniforms; u.uA.value = src.texture; u.uSize.value.set(dst.width, dst.height); u.uAlpha.value = a; this.pass(this.copy, dst); }
  // 景色が変わる直前の絵をとっておき、次の絵と なめらかに入れかえる
  freeze() { if (!this.shown) return; const s = this.shown; this.snap.setSize(s.width, s.height); this.copyTo(s, this.snap, 1); this.mix = 1; this.dirty = true; }
  // 1こま描く。dt は前のこまからの ミリ秒
  draw(dt) {
    if (!this.S) return; const u = this.u, m = this.mat(this.S);
    if (this.dirty) {
      if (this.wasMoving) this.adapt(dt); this.wasMoving = true;
      const [w, h] = this.size(this.move, this.px); u.uRes.value.set(w, h); u.uJit.value.set(0, 0); u.uSoft.value.set(0, 0); u.uMode.value = 0;
      this.setUniforms(); this.pass(m, this.move); this.present(this.move, .35);
      this.dirty = false; this.n = 0; this.tile = 0; this.idle = 0; this.frames++; return;
    }
    this.wasMoving = false; this.idle += dt;
    if (this.tile > 0 && dt > 80 && dt < 1000) this.px = Math.max(CFG.pxMin, this.px * .8); // 帯1本が重いときは、帯を細くする
    if (this.n >= CFG.samples || this.idle < 90) return;
    // 止まっている間：細かい絵を 帯に分けて少しずつ描き、重ねていく（1こまを重くしない）
    const [w, h] = this.size(this.samp, CFG.stillMax); if (this.acc.width !== w || this.acc.height !== h) this.acc.setSize(w, h);
    const rows = Math.max(8, Math.floor(this.px * .9 / w)), y = this.tile, i = this.n + 1, a = halton(i, 5) * 6.2832, r = Math.sqrt(halton(i, 7)) * .06;
    u.uRes.value.set(w, h); u.uJit.value.set(halton(i, 2) - .5, halton(i, 3) - .5); u.uSoft.value.set(Math.cos(a) * r, Math.sin(a) * r); u.uMode.value = 0; this.setUniforms();
    this.samp.scissorTest = true; this.samp.scissor.set(0, y, w, Math.min(rows, h - y)); this.pass(m, this.samp); this.samp.scissorTest = false;
    this.tile += rows; this.frames++;
    if (this.tile >= h) { this.tile = 0; this.n++; this.copyTo(this.samp, this.acc, 1 / this.n); this.present(this.acc, 0); }
  }
  adapt(dt) {
    if (dt > 400) return; this.ema = this.ema ? this.ema * .85 + dt * .15 : dt; this.cnt = (this.cnt || 0) + 1; if (this.cnt < 9) return;
    if (this.ema > this.slow && this.px > CFG.pxMin) {
      // 画素をへらしても速くならないときは、端末がわの上限（省電力の30こま など）なので、画質をもどす
      if (this.before && this.ema > this.before.ema * .92) { if (++this.trials >= 2) { this.slow = this.ema * 1.25; this.px = this.before.px0; this.before = null; this.cnt = 0; this.trials = 0; return; } }
      else { this.trials = 0; this.before = null; }
      this.before = { ema: this.ema, px0: this.before?.px0 || this.px }; this.cap = Math.max(this.px * .95, CFG.pxMin); this.px = Math.max(CFG.pxMin, this.px * clamp(this.slow / this.ema * .85, .45, .85)); this.cnt = 0; this.ema = 0;
    } else if (this.ema < CFG.fastMs || this.slow > CFG.slowMs && this.ema < this.slow * .85) { this.trials = 0; this.before = null; if (++this.good > 25) { this.cap = Math.min(CFG.pxMax, this.cap * 1.04); this.px = Math.min(this.cap, this.px * 1.15); this.good = 0; this.cnt = 0; } }
  }
  // 画面の点(CSS px)が 図形のどこに当たるか。小さい範囲も見て、いちばん手前を返す
  pick(x, y, spread = 6) {
    if (this.S.snap) spread = Math.max(spread, Math.min(this.W, this.H) * .035);
    const u = this.u, px = 2 / this.H; u.uPick.value.set((x / this.W * 2 - 1) * this.W / this.H - this.shift[0], 1 - y / this.H * 2 - this.shift[1], spread * px, 0);
    this.setUniforms(); u.uRes.value.set(this.W, this.H); u.uMode.value = 1; this.pass(this.mat(this.S), this.pickRT); u.uMode.value = 0;
    const b = new Uint8Array(100); this.r.readRenderTargetPixels(this.pickRT, 0, 0, 5, 5, b);
    const at = i => { const t = b[i * 4] / 255 + b[i * 4 + 1] / 65025 + b[i * 4 + 2] / 16581375; return t > .998 ? null : { t: t * u.uFar.value, i, g: b[i * 4 + 3], c: (i % 5 - 2) ** 2 + (Math.floor(i / 5) - 2) ** 2 }; };
    // 玉や木は、つるつるの面より 細かい所へ 吸いつくようにする
    const fine = this.S.snap && [...Array(25).keys()].map(at).filter(Boolean).sort((a, c) => c.g - a.g || a.c - c.c)[0];
    const hit = fine || at(12) || [...Array(25).keys()].map(at).filter(Boolean).sort((a, c) => a.t - c.t)[0]; if (!hit) return null;
    const uv = [u.uPick.value.x + (hit.i % 5 - 2) * spread * px, u.uPick.value.y + (Math.floor(hit.i / 5) - 2) * spread * px], c = this.camera();
    return new V3(uv[0] * CFG.tanV, uv[1] * CFG.tanV, -1).normalize().applyQuaternion(c.rot).multiplyScalar(hit.t).add(c.pos).applyQuaternion(this.S.up);
  }
  // a（世界の点）を画面の同じ場所に残したまま、g 倍の距離にする
  zoom(g, a) {
    const z = clamp(this.z * g, CFG.zoomMin, CFG.zoomMax); g = z / this.z; if (g === 1) return;
    if (g < 1 && a) this.tg.sub(a).multiplyScalar(g).add(a); else if (g > 1) { if (z >= 1) this.tg.copy(this.c0); else this.tg.lerp(this.c0, 1 - (1 / z - 1) / Math.max(1 / this.z - 1, 1e-6)); }
    this.z = z; this.dirty = true;
  }
  // 子どもの部分を囲む円（CSS px）
  project(k) {
    const c = this.camera(), p = this.S.C.clone().applyQuaternion(k.q).multiplyScalar(k.s).add(k.c), v = p.sub(c.pos).applyQuaternion(c.rot.clone().invert()), f = 1 / (-v.z * CFG.tanV);
    return { x: ((v.x * f + this.shift[0]) * this.H / this.W * .5 + .5) * this.W, y: (.5 - (v.y * f + this.shift[1]) * .5) * this.H, r: this.S.R * k.s * f * this.H * .5 };
  }
}
export { ease };
