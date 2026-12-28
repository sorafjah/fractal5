// 図形の絵と、ボタン・説明の絵（すべてコードで描く）
const svg = (b, vb = '0 0 48 48') => `<svg viewBox="${vb}" aria-hidden="true">${b}</svg>`, P = (p, f) => `<path d="M${p.map(q => q.map(x => x.toFixed(1)).join(' ')).join('L')}Z" fill="${f}"/>`;
const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function menger() { let s = ''; const o = [24, 24], h = [[24, 3], [42, 13.5], [42, 34.5], [24, 45], [6, 34.5], [6, 13.5]];
  [[h[0], h[1], h[5], '#fae0b4', '#c0503f'], [h[5], o, h[4], '#e8bd80', '#9c3a45'], [o, h[1], h[3], '#c79558', '#7a2c4a']].forEach(([a, b, c, f, g]) => {
    const at = (u, v) => [a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v], q = (u, v, w, k) => P([at(u, v), at(u + w, v), at(u + w, v + w), at(u, v + w)], k);
    s += q(0, 0, 1, f) + q(1 / 3, 1 / 3, 1 / 3, g); for (let i = 0; i < 9; i++) if (i !== 4) s += q((i % 3) / 3 + 1 / 9, Math.floor(i / 3) / 3 + 1 / 9, 1 / 9, g); }); return s; }
function tri(a, b, c, n) { if (!n) { const y = (a[1] + b[1]) / 2; return P([a, b, c], y < 17 ? '#ffc46e' : y < 28 ? '#f26a7d' : '#8f78f0'); } return tri(a, L(a, b, .5), L(a, c, .5), n - 1) + tri(L(a, b, .5), b, L(b, c, .5), n - 1) + tri(L(a, c, .5), L(b, c, .5), c, n - 1); }
function octa() { let s = ''; const T = [24, 2], B = [24, 46], l = [5, 26], r = [43, 26], m = [20, 30], f = (a, b, c, k, d) => P([a, b, c], k) + P([L(a, b, .5), L(b, c, .5), L(c, a, .5)], d); return f(T, l, m, '#c8f3d6', '#1f8f9a') + f(T, m, r, '#83d8b8', '#1a6f92') + f(B, l, m, '#4fb9a6', '#17567f') + f(B, m, r, '#2f9396', '#143f6b'); }
function icosa() { let s = ''; const c = [24, 24]; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .52, x = 24 + 14 * Math.cos(a), y = 24 + 14 * Math.sin(a), h = [...Array(6)].map((_, j) => [x + 8 * Math.cos(j * Math.PI / 3 + .52), y + 8 * Math.sin(j * Math.PI / 3 + .52)]); s += P(h, ['#e8729c', '#d95a92', '#e8729c', '#f7a9b0', '#ffcfae', '#f7a9b0'][i]) + P([h[1], h[3], h[5]], '#fff3'); }
  const h = [...Array(6)].map((_, j) => [c[0] + 8 * Math.cos(j * Math.PI / 3 + .52), c[1] + 8 * Math.sin(j * Math.PI / 3 + .52)]); return s + P(h, '#ffd9bd') + P([h[1], h[3], h[5]], '#fff6'); }
function ball(x, y, r, n) { let s = ''; if (n) for (let i = 0; i < 4; i++) s += ball(x + Math.cos(i * Math.PI / 2) * r * 1.46, y + Math.sin(i * Math.PI / 2) * r * 1.46, r * .46, n - 1); return s + `<circle cx="${x}" cy="${y}" r="${r}" fill="${['#e0607a', '#f6b955', '#e8ecf4'][n]}"/><circle cx="${x - r * .3}" cy="${y - r * .35}" r="${r * .28}" fill="#fff9"/>`; }
function tree(x, y, a, l, n) { const u = x + Math.sin(a) * l, v = y - Math.cos(a) * l; if (n < 0) return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.700" fill="#ff93a8"/>`; return `<path d="M${x} ${y}L${u} ${v}" stroke="#c98a5a" stroke-width="${1.2 + n * 1.1}" stroke-linecap="round"/>` + [-.62, 0, .62].map(d => tree(u, v, a + d, l * .66, n - 1)).join(''); }
export const shapeIcon = { menger: svg(menger()), tetra: svg(tri([24, 4], [3, 42], [45, 42], 3)), octa: svg(octa()), icosa: svg(icosa()), ball: svg(ball(24, 24, 10.5, 2)), tree: svg(tree(24, 46, 0, 15, 2)) };
const l = b => svg(`<g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${b}</g>`);
export const ic = {
  in: l('<path d="M24 10v28M10 24h28"/>'), out: l('<path d="M10 24h28"/>'),
  home: l('<path d="M8 23 24 9l16 14M13 20v19h22V20"/>'),
  auto: l('<path d="M39 20a16 16 0 1 0 1 9"/><path d="M40 9v12H28"/>'), play: svg('<path d="M15 9v30l24-15z" fill="currentColor"/>'), stop: svg('<path d="M13 13h22v22H13z" fill="currentColor"/>'),
  dive: l('<path d="M6 6h36v36H6zM16 16h16v16H16z"/><path d="M24 22v4M22 24h4" stroke-width="3"/>'), up: l('<path d="M24 40V10M11 22 24 9l13 13"/>'),
  sound: l('<path d="M8 19v10h7l9 8V11l-9 8zM31 18q5 6 0 12M36 12q10 12 0 24"/>'), mute: l('<path d="M8 19v10h7l9 8V11l-9 8zM32 19l10 10M42 19 32 29"/>'),
};
const hand = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-5 2v24l-7-7q-5-3-7 2l12 17q4 6 11 6h7q10 0 11-11V24q-1-5-6-4-1-5-7-4-2-4-9-3V2Q0-5-5 2z" fill="#ffe2c4" stroke="#3a2a22" stroke-width="2.500" stroke-linejoin="round"/></g>`;
const art = (id, x, y, s) => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 48 48">${shapeIcon[id].replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
const ar = d => `<path d="${d}" fill="none" stroke="#ffc46e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
const big = b => svg(b, '0 0 200 120');
export const how = {
  turn: big(art('menger', 58, 4, 84) + ar('M44 88q-24-12-14-34M30 54l-9 11M30 54l12 8') + ar('M156 88q24-12 14-34M170 54l9 11M170 54l-12 8') + hand(104, 68)),
  near: big(art('octa', 52, 8, 96) + ar('M66 46 40 28M40 28l3 14M40 28l14 0') + ar('M134 74l26 18M160 92l-3-14M160 92h-14') + hand(74, 52, 24) + hand(124, 74, 40)),
  level: big(P([[30, 32], [6, 78], [54, 78]], '#f26a7d') + ar('M64 58h12M70 51l7 7-7 7') + `<svg x="82" y="30" width="50" height="50" viewBox="3 4 42 38">${tri([24, 4], [3, 42], [45, 42], 1)}</svg>` + ar('M137 51l7 7-7 7') + `<svg x="146" y="30" width="50" height="50" viewBox="3 4 42 38">${tri([24, 4], [3, 42], [45, 42], 3)}</svg>`),
  dive: big(`<svg x="8" y="18" width="84" height="84" viewBox="3 4 42 38">${tri([24, 4], [3, 42], [45, 42], 3)}</svg><path d="M29 56 4 102h48z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>` + ar('M58 78h44M94 69l10 9-10 9') + `<svg x="112" y="18" width="84" height="84" viewBox="3 4 42 38">${tri([24, 4], [3, 42], [45, 42], 3)}</svg>`),
};
export const swipe = svg(ar('M20 26h160M32 14 18 26l14 12M168 14l14 12-14 12') + `<g class="hand">${hand(100, 34)}</g>`, '0 0 200 84');
