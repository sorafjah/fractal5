// 調整値はここにまとめる
export const VERSION = 'v2026-12-29a';
export const CFG = {
  tanV: 0.34,            // 画角（縦の半分の tan）
  fill: 1.0,             // 図形を画面いっぱいに見せる度合い（小さいほど大きく写る）
  az: 0.62, el: 0.42,    // 最初の向き（ラジアン）
  elMin: -1.45, elMax: 1.45,
  dragSpeed: 3.4,        // 画面の短い辺を なぞりきったときに回る角度（ラジアン）
  inertia: 4.2,          // 指をはなしたあとの止まりやすさ
  autoSpeed: 0.32,       // 自動で回る速さ（ラジアン/秒）
  zoomMin: 1 / 60, zoomMax: 1.5,
  zoomHold: 1.25,        // ＋－を押しつづけたときの速さ
  tapZoom: 0.45,         // さわった所へ近づく倍率
  diveSec: 3.4, markSec: 1.5, fadeSec: 1.0, homeSec: 0.7,
  growSec: 0.9, growHold: 1.15,   // 段階が変わる時間と、「じゅんばんに見る」の間
  // 重さの調整。1こまの画素数を、端末の速さに合わせて自動で変える
  pxStart: 330e3, pxMin: 70e3, pxMax: 2.2e6, stillMax: 3.4e6,
  slowMs: 25, fastMs: 18.5,
  samples: 14,           // 止まっているときに重ねる枚数（ふちと影がなめらかになる）
};
