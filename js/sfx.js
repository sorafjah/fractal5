// 音は その場で合成する
let ac, out, on = true; const SC = [0, 2, 4, 7, 9, 12, 14];
export const sound = { get on() { return on; }, set on(v) { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .03); } };
export function wake() {
  try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .5 : 0; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); } if (ac.state !== 'running') ac.resume(); } catch { /* 音なしで続ける */ }
}
function note(f, t, len, v, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .012); g.gain.exponentialRampToValueAtTime(.0008, s + len); o.connect(g).connect(out); o.start(s); o.stop(s + len + .05); }
const hz = n => 330 * 2 ** (n / 12);
export const sfx = {
  tap() { if (ac) note(620, 0, .1, .12); },
  level(n) { if (!ac) return; const f = hz(SC[Math.min(n, 6)]); note(f, 0, .9, .22); note(f * 3, 0, .35, .05); },
  shape() { if (!ac) return; [0, 2, 3].forEach((k, i) => note(hz(SC[k]), i * .07, .6, .14)); },
  dive(up) { // もぐる音：なめらかに下がる（もどるときは上がる）
    if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime; o.type = 'triangle';
    o.frequency.setValueAtTime(up ? 150 : 420, s); o.frequency.exponentialRampToValueAtTime(up ? 420 : 150, s + 3); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.12, s + .8); g.gain.linearRampToValueAtTime(0, s + 3.3); o.connect(g).connect(out); o.start(s); o.stop(s + 3.4); },
  same() { if (ac) [0, 4, 7, 12].forEach((k, i) => note(hz(k), i * .1, 1.3, .15)); },
};
