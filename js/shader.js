// 距離関数を たどって描く（段階を上げても 三角形の数が ふえないので、重さが ほとんど変わらない）
export const VERT = `in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }`;
export const scene = S => `precision highp float; precision highp int;
#define ITER 11
uniform vec2 uRes,uJit,uShift,uSoft; uniform vec4 uPick; uniform int uMode;
uniform vec3 uCam,uUp,uL,uC,uCo,uBgA,uBgB,uPal[5],uHc; uniform mat3 uRot,uCm,uHm;
uniform vec2 uHd; uniform float uTan,uLevel,uDive,uR,uFloor,uFloorA,uAo,uHi,uFar;
out vec4 o; float gT;
vec3 ramp(float x){ x=clamp(x,0.,4.); int i=int(min(floor(x),3.)); return mix(uPal[i],uPal[i+1],smoothstep(0.,1.,x-float(i))); }
float gen(float x){ return x<4.?max(x,0.):1.+abs(mod(x-4.,6.)-3.); } // 深い段は 色をくり返す
${S.glsl}
float pxl; // 1画素の角度
vec2 sphere(vec3 ro,vec3 rd,float r){ vec3 q=ro-uC; float b=dot(q,rd),c=dot(q,q)-r*r,h=b*b-c; if(h<0.) return vec2(1.,-1.); h=sqrt(h); return vec2(-b-h,-b+h); }
float march(vec3 ro,vec3 rd){
  vec2 b=sphere(ro,rd,uR*1.16); if(b.y<=0.||b.x>b.y) return -1.;
  float t=max(b.x,1e-5*uAo),d; bool inside=b.x<=0.&&map(ro+rd*t)<0.;
  for(int i=0;i<STEPS;i++){ d=map(ro+rd*t)*KS; float e=t*pxl*.6;
    if(inside){ if(d>e) inside=false; else { t+=max(-d,e*3.); if(t>b.y) return -1.; continue; } }
    if(d<e) return t; t+=d; if(t>b.y) return -1.; }
  return d<t*pxl*6.?t:-1.; }
float shadow(vec3 p,vec3 l,float e){
  float r=1.,t=e*3.; for(int i=0;i<SHSTEPS;i++){ float h=map(p+l*t); r=min(r,.5+.5*h/(.055*t+e*.3)); if(r<=0.) return 0.; t+=clamp(h,e*2.,.35*uR); if(t>uR*3.) break; }
  r=clamp(r,0.,1.); return r*r*(3.-2.*r); }
float occl(vec3 p,vec3 n,float e){
  float a=0.,w=1.,s=0.; for(int i=1;i<=5;i++){ float h=e*2.+uAo*uR*.0125*float(i*i)*(.8+.4*uJit.x); a+=w*clamp((h-map(p+n*h))/h,0.,1.); s+=w; w*=.82; }
  return pow(clamp(1.-a/s,0.,1.),1.35); }
vec3 normal(vec3 p,float e){ vec2 k=vec2(1.,-1.); return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e)); }
vec3 env(vec3 d){ // まわりの明るさ（つやの映りこみ用）：大きな窓あかり1つ
  float y=dot(d,uUp); vec3 c=mix(uBgB*.8,uBgA*1.5,smoothstep(-.6,.9,y));
  float w=smoothstep(.72,.9,dot(d,uL)); return c+vec3(1.,.95,.87)*w*2.4; }
vec3 bgCol(vec2 uv){ float r=length(uv*vec2(.8,1.)-vec2(0.,.12)); return mix(uBgA,uBgB,smoothstep(.0,1.9,r)); }
vec3 lit(vec3 p,vec3 rd,float t,bool deep){
  float e=t*pxl; vec3 n=normal(p,e*.5); map(p); vec3 cp=uCm*p+uCo, a=albedo(p,cp); a*=a;
  if(uHi>0.){ vec3 q=uHm*(p-uHc);
#ifdef TREE
    bool in_=p.y>.93&&dot(normalize(p.xz+1e-6),uHd)>.5;
#elif defined(MIRROR)
    vec3 hd=normalize(uHc); float hx=dot(p,hd); vec3 ho=abs(p-hd*hx); bool in_=gT>.5&&hx>=max(ho.x,max(ho.y,ho.z));
#else
    bool in_=hull(q)<.02;
#endif
    a=in_?mix(a,vec3(1.,.86,.25),uHi*.55):mix(a,vec3(dot(a,vec3(.33)))*.32,uHi*.85); }
  vec3 l=normalize(uL+uRot[0]*uSoft.x+uRot[1]*uSoft.y); float nl=max(dot(n,l),0.), sh=nl>0.?shadow(p+n*e,l,e):0.;
  float ao=occl(p,n,e), up=.5+.5*dot(n,uUp); vec3 A=ao/(1.-a*.8*(1.-ao));
  vec3 c=a*(vec3(1.,.92,.80)*2.35*nl*sh + A*mix(uBgA*.75+vec3(.10),vec3(.62,.70,.82),up)*1.05 + A*max(dot(n,-reflect(l,uUp)),0.)*vec3(.16,.15,.17));
  vec3 rf=reflect(rd,n); float fr=pow(1.-max(dot(n,-rd),0.),5.);
#ifdef MIRROR
  vec3 rc=env(rf); if(deep){ float t2=march(p+n*e*2.,rf); if(t2>0.){ vec3 p2=p+n*e*2.+rf*t2; float e2=t2*pxl+e; vec3 n2=normal(p2,e2); map(p2); vec3 a2=albedo(p2,uCm*p2+uCo); a2*=a2; rc=a2*(max(dot(n2,l),0.)*1.9+.42*(.5+.5*dot(n2,uUp)))*(.35+.65*ao); } }
  c=c*.62+rc*mix(a*.55+.06,vec3(1.),fr*.8)*mix(.35,1.,ao)*.75;
  c+=vec3(1.,.95,.85)*pow(max(dot(rf,l),0.),220.)*sh*3.;
#else
  float hl=pow(max(dot(rf,l),0.),38.); c+=vec3(1.,.95,.87)*hl*sh*.38 + env(rf)*(.035+.4*fr)*ao;
#endif
  return c; }
vec3 tone(vec3 c){ c*=.80; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
void main(){
  vec2 uv=uMode==1?uPick.xy+(gl_FragCoord.xy-2.5)*uPick.z:((gl_FragCoord.xy+uJit)/uRes*2.-1.)*vec2(uRes.x/uRes.y,1.)-uShift;
  pxl=2.*uTan/uRes.y;
  vec3 rd=uRot*normalize(vec3(uv*uTan,-1.)), ro=uCam; float t=march(ro,rd);
  if(uMode==1){ float x=t>0.?clamp(t/uFar,0.,.999):.9999; vec3 k=fract(x*vec3(1.,255.,65025.)); k-=k.yzz*vec3(1./255.,1./255.,0.); o=vec4(k,t>0.?clamp(gT,0.,254.)/255.:0.); return; }
  if(t>0.){ o=vec4(tone(lit(ro+rd*t,rd,t,true)),1.); return; }
  vec3 c=bgCol(uv); float dn=dot(rd,uUp), hh=dot(ro,uUp)-uFloor;
  if(uFloorA>0.&&dn<0.&&hh>0.){ float tf=-hh/dn; vec3 p=ro+rd*tf, q=p-uC; q-=uUp*dot(q,uUp); float r=length(q)/uR;
    float a=uFloorA*smoothstep(4.2,.6,r)*smoothstep(.0,.35,hh/uR);
    if(a>0.){ float e=tf*pxl, sh=r<3.6?shadow(p,normalize(uL+uRot[0]*uSoft.x+uRot[1]*uSoft.y),e):1., ao=r<1.8?occl(p,uUp,e):1.;
      c*=1.+a*(.34*sh*smoothstep(2.6,.2,r)-.62*(1.-sh)-.45*(1.-ao)*(.4+.6*(1.-sh))); } }
  o=vec4(max(c,0.),1.);
}`;
export const POST = `precision highp float; uniform sampler2D uA,uB; uniform float uMix,uSharp; uniform vec2 uSize,uTex; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/uSize; vec3 c=texture(uA,u).rgb;
 if(uSharp>0.){ vec2 h=1./uTex; vec3 b=(texture(uA,u+vec2(h.x,0.)).rgb+texture(uA,u-vec2(h.x,0.)).rgb+texture(uA,u+vec2(0.,h.y)).rgb+texture(uA,u-vec2(0.,h.y)).rgb)*.25; c=clamp(c+(c-b)*uSharp,0.,1.); }
 if(uMix>0.) c=mix(c,texture(uB,u).rgb,uMix);
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); o=vec4(c+(n-.5)/200.,1.); }`;
export const COPY = `precision highp float; uniform sampler2D uA; uniform vec2 uSize; uniform float uAlpha; out vec4 o; void main(){ o=vec4(texture(uA,gl_FragCoord.xy/uSize).rgb,uAlpha); }`;
