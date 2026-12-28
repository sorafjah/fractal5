// 図形の定義。GLSL の map() と、子ども（もとと同じ形の小さい部分）の位置を対で持つ。
// 子どもの変換は p = c + s * R * q（q が子どもの中での座標）。シェーダーの折りたたみと必ず一致させること。
import * as T from 'three';
const V = (x, y, z) => new T.Vector3(x, y, z), Q0 = new T.Quaternion();
const kids = (vs, s) => vs.map(v => ({ c: v.clone().multiplyScalar(1 - s), s, q: Q0.clone() }));
const signs = [1, -1].flatMap(x => [1, -1].flatMap(y => [1, -1].map(z => V(x, y, z))));
const PHI = (1 + Math.sqrt(5)) / 2, IL = Math.hypot(1, PHI), IS = 1 / (1 + PHI);
const icoV = [1, -1].flatMap(a => [1, -1].flatMap(b => [V(0, a / IL, b * PHI / IL), V(b * PHI / IL, 0, a / IL), V(a / IL, b * PHI / IL, 0)]));
const octV = [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)];
const tetV = [V(1, 1, 1), V(1, -1, -1), V(-1, 1, -1), V(-1, -1, 1)];
const TREE = { k: 0.62, a: 0.72 };
const treeKids = [0, 1, 2].map(i => ({ c: V(0, 1, 0), s: TREE.k,
  q: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), i * 2 * Math.PI / 3).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -TREE.a)) }));
const f = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.0'; };

// 各 map は「いちばん細かい段の途中」もなめらかに作れる（uLevel の小数部分）
const STEP = 'float t=clamp(uLevel-float(i),0.,1.); if(t<=0.) break;';
export const SHAPES = [
  { id: 'menger', name: 'メンガーのスポンジ', unit: '小《ちい》さい 立方体《りっぽうたい》', count: n => 20 ** n, inf: 5,
    rule: '立方体《りっぽうたい》に 四角《しかく》い あなを あける。のこった 立方体《りっぽうたい》にも、また あなを あける。',
    R: 1.7, C: V(0, 0, 0), floor: -1.04, up: Q0, K: 1, kids: kids(signs, 1 / 3), s: 1 / 3,
    pal: ['#eecb98', '#f0a04e', '#dd4f48', '#a13a72', '#4d3585'], bg: ['#4b6f86', '#16242f'],
    glsl: `
float hull(vec3 q){vec3 a=abs(q);return max(a.x,max(a.y,a.z))-1.;}
float map(vec3 p){ vec3 b=abs(p)-1.; float d=length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.), s=1.; gT=0.;
 for(int i=0;i<ITER;i++){ ${STEP}
  vec3 a=abs(mod(p*s+1.,2.)-1.); float c=(t/3.-min(max(a.x,a.y),min(max(a.y,a.z),max(a.z,a.x))))/s;
  if(c>d){d=c;gT=float(i+1);} s*=3.; }
 return d; }
vec3 albedo(vec3 p,vec3 cp){ return ramp(gen(gT-uDive)); }` },

  { id: 'tetra', name: 'シェルピンスキーの 四面体《しめんたい》', unit: '小《ちい》さい 四面体《しめんたい》', count: n => 4 ** n, inf: 6,
    rule: '四面体《しめんたい》を、半分《はんぶん》の 大《おお》きさの 4個《こ》に かえる。',
    R: 1.66, C: V(.2, .2, .2), floor: -0.62, up: new T.Quaternion().setFromUnitVectors(V(1, 1, 1).normalize(), V(0, 1, 0)), K: 1, kids: kids(tetV, .5), s: .5,
    pal: ['#ffd98a', '#ff8f5c', '#f0527a', '#8d4bd6', '#3e62d9'], bg: ['#4d4a86', '#17152e'],
    glsl: `
float hull(vec3 p){return (max(max(-p.x-p.y-p.z,-p.x+p.y+p.z),max(p.x-p.y+p.z,p.x+p.y-p.z))-1.)*.57735;}
float map(vec3 p){ float s=1.; const vec3 v=vec3(1.);
 for(int i=0;i<ITER;i++){ ${STEP}
  if(p.x+p.y<0.) p.xy=-p.yx; if(p.x+p.z<0.) p.xz=-p.zx; if(p.y+p.z<0.) p.yz=-p.zy;
  float k=mix(1.,.5,t); p=(p-v)/k+v; s*=k; }
 return hull(p)*s; }
vec3 albedo(vec3 p,vec3 cp){ float h=dot(cp,uUp); return ramp(clamp((1.62-h)*1.85,0.,4.)); }` },

  { id: 'octa', name: '八面体《はちめんたい》の フラクタル', unit: '小《ちい》さい 八面体《はちめんたい》', count: n => 6 ** n, inf: 6,
    rule: '八面体《はちめんたい》を、半分《はんぶん》の 大《おお》きさの 6個《こ》に かえる。',
    R: 1.1, C: V(0, 0, 0), floor: -1.04, up: Q0, K: 1, kids: kids(octV, .5), s: .5,
    pal: ['#bdf0cf', '#7fdcb8', '#2cb0ab', '#1a78a4', '#22418a'], bg: ['#2f6f74', '#0d2329'],
    glsl: `
float hull(vec3 q){vec3 a=abs(q);return (a.x+a.y+a.z-1.)*.57735;}
float map(vec3 p){ float s=1.;
 for(int i=0;i<ITER;i++){ ${STEP}
  p=abs(p); if(p.y>p.x) p.xy=p.yx; if(p.z>p.x) p.xz=p.zx;
  float k=mix(1.,.5,t); p.x-=1.; p/=k; p.x+=1.; s*=k; }
 return hull(p)*s; }
vec3 albedo(vec3 p,vec3 cp){ float r=dot(abs(cp),vec3(1.)); return ramp(clamp((1.-r)*4.6+(.5-cp.y*.5)*1.1,0.,4.)); }` },

  { id: 'icosa', name: '二十面体《にじゅうめんたい》の フラクタル', unit: '小《ちい》さい 二十面体《にじゅうめんたい》', count: n => 12 ** n, inf: 5,
    rule: '二十面体《にじゅうめんたい》を、小《ちい》さい 12個《こ》に かえる。',
    R: 1.1, C: V(0, 0, 0), floor: -0.98, up: Q0, K: 1, kids: kids(icoV, IS), s: IS,
    pal: ['#ffcfa3', '#ff93a3', '#ea5f8e', '#a8439a', '#4f3790'], bg: ['#7a4a63', '#28141f'],
    glsl: `
const vec3 V1=vec3(0.,${f(1 / IL)},${f(PHI / IL)}),V2=V1.zxy,V3=V1.yzx;
float hull(vec3 q){vec3 a=abs(q); const float g=${f(1 / PHI)},h=${f(PHI)};
 float m=max(a.x+a.y+a.z,max(a.x*g+a.z*h,max(a.x*h+a.y*g,a.y*h+a.z*g))); return m*.5773503-.7946545;}
float map(vec3 p){ float s=1.;
 for(int i=0;i<ITER;i++){ ${STEP}
  p=abs(p); float a=dot(p,V1),b=dot(p,V2),c=dot(p,V3); vec3 v=a>b?(a>c?V1:V3):(b>c?V2:V3);
  float k=mix(1.,${f(IS)},t); p=(p-v)/k+v; s*=k; }
 return hull(p)*s; }
vec3 albedo(vec3 p,vec3 cp){ return ramp(clamp((.97-length(cp))*5.4,0.,4.)); }` },

  { id: 'ball', name: '玉《たま》の フラクタル', unit: '玉《たま》', count: n => 1 + 6 * (5 ** n - 1) / 4, inf: 5,
    rule: '玉《たま》の まわりに、小《ちい》さい 玉《たま》を つける。その まわりにも、また つける。',
    // 比が 0.4 なのは、うしろ向きの玉が もとの玉の中に かくれきるため（0.5 だと はみ出して、数が合わなくなる）
    R: 2.36, C: V(0, 0, 0), floor: -2.38, up: Q0, K: .95, kids: octV.map(v => ({ c: v.clone().multiplyScalar(1.4), s: .4, q: Q0.clone() })), s: .4, snap: true,
    pal: ['#e8ecf2', '#f6c65b', '#ef7f4d', '#d94f6b', '#7f52c7'], bg: ['#5f6b86', '#171b28'], mirror: true,
    glsl: `
float hull(vec3 q){return length(q)-2.7;}
float map(vec3 p){ float s=1.,d=length(p)-1.; gT=0.;
 for(int i=0;i<ITER;i++){ ${STEP}
  p=abs(p); if(p.y>p.x) p.xy=p.yx; if(p.z>p.x) p.xz=p.zx;
  float k=.4*max(t,.02); p.x-=1.+k; p/=k; s*=k;
  float c=(length(p)-1.)*s; if(c<d){d=c;gT=float(i+1);} }
 return d; }
vec3 albedo(vec3 p,vec3 cp){ return ramp(gen(gT-uDive)); }` },

  { id: 'tree', name: '木《き》の フラクタル', unit: 'えだの 先《さき》', count: n => 3 ** n, inf: 7,
    rule: 'えだの 先《さき》が 3本《ぼん》に 分《わ》かれる。その 先《さき》も、また 3本《ぼん》に 分《わ》かれる。',
    R: 1.42, C: V(0, 1.1, 0), floor: 0, up: Q0, K: .8, kids: treeKids, s: TREE.k, snap: true, ac: '#ff9fb0',
    pal: ['#6f4630', '#8a5636', '#b0764a', '#f0718f', '#ffc2cf'], bg: ['#4f7d6a', '#14261f'],
    glsl: `
float hull(vec3 q){return 0.;}
float map(vec3 p){ float s=1.,d=1e9; gT=0.;
 for(int i=0;i<=ITER;i++){
  float t=clamp(uLevel-float(i),0.,1.);
  float y=clamp(p.y,0.,1.), w=(length(p-vec3(0.,y,0.))-mix(.085,.055,y))*s; if(w<d){d=w;gT=float(i);}
  p.y-=1.;
  if(t<1.){ float b=(length(p)-.60*(1.-t))*s; if(b<d){d=b;gT=100.;} }
  if(t<=0.||i==ITER) break;
  p.z=abs(p.z); float m=dot(p.xz,vec2(-.8660254,.5)); if(m>0.) p.xz-=2.*m*vec2(-.8660254,.5); p.z=abs(p.z);
  p.xy=vec2(${f(Math.cos(TREE.a))}*p.x-${f(Math.sin(TREE.a))}*p.y,${f(Math.sin(TREE.a))}*p.x+${f(Math.cos(TREE.a))}*p.y);
  float k=${f(TREE.k)}*max(t,.02); p/=k; s*=k; }
 return d; }
vec3 albedo(vec3 p,vec3 cp){ if(gT>50.) return mix(uPal[3],uPal[4],smoothstep(1.,2.5,cp.y)); return mix(uPal[0],uPal[2],clamp((gT-uDive)/4.,0.,1.)); }` },
];
