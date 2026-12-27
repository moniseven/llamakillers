// main.js: the Llama Killers stage.
//
// One WebGL canvas, four layers, back to front:
//   plate    the battle scene (a painting plus a near/far mask), moving in depth
//   sprites  tracers, muzzle flashes, explosions, embers, rain, smoke puffs
//   banner   the painted title
//   llama    him: breathing, turning his head, lit by the battle, with the scene in his aviators
//
// Why everything is in one canvas and not a stack of <img> tags: the point of the picture is
// that he belongs to the scene. A cannon on the left has to light his left arm, and that needs
// all layers to know about the same lights.
//
// Six scenes are films: modelled and rendered in Blender (tools/blender), looped, and used as the
// plate. Everything live still goes on top; see "films" below for how it keeps up with a moving camera.
//
// One film is a wireframe (tools/blender/wire): the camp and the man are two clips, and everything live is
// drawn in the same phosphor green (a scene's `ink`).
//
// The opening scene is the odd one out: there he is not a cut-out but a model, rendered in Blender at true
// size in the same light as the camp behind him. See "in the round" below.
//
// If WebGL is missing the poster image underneath stays. A visitor who prefers reduced motion gets the page
// paused: every scene and holiday can be chosen and stands still, no clip is fetched, and play is their own choice.
import { SCENES } from './scenes.js';
import { HOLIDAYS, today } from './holidays.js';

const cv = document.getElementById('stage'), $ = (id) => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
const BW = 2000, BANNER_H = 384;                     // the base picture's own units
const LL = { x: 572, y: 30, w: 856, h: 1095 };       // every pose's box in those units
const BODY = 628;                                    // how wide the man himself is, for layout

// ---------------------------------------------------------------- shaders
const NOISE = `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.5+n(p*2.03+7.1)*.27+n(p*4.1+3.7)*.15+n(p*8.2+1.3)*.08;}`;
const QUAD_VS = `attribute vec2 p;uniform vec4 rect;uniform vec2 res;varying vec2 uv;
void main(){uv=p;vec2 q=rect.xy+p*rect.zw;gl_Position=vec4(q/res*vec2(2,-2)+vec2(-1,1),0,1);}`;

const PLATE_FS = `precision highp float;varying vec2 uv;
uniform sampler2D ta,ma,tb,mb;uniform vec4 fa,fb;uniform float t,k,flash,seed;uniform vec2 par,shake;
uniform vec4 pa,pb;            // smoke, fire, rain, beam
uniform vec3 ga,gb,sa,sb;      // colour grade, smoke colour
uniform vec4 lt[6];uniform vec3 lc[6];uniform float asp,crt,line;uniform vec3 ec;
${NOISE}
vec3 scene(sampler2D tx,sampler2D mk,vec4 f,vec4 p,vec3 grade,vec3 sm,vec2 u){
  vec2 q=f.xy+u*f.zw;
  // Two looks at the mask: the first says roughly how near this point is, the second corrects it.
  float d=texture2D(mk,q).r;d=texture2D(mk,q+par*(d-.35)).r;
  vec2 o=q+par*(d-.35)+shake;
  // Heat haze low over the ground, far things only.
  o.x+=sin(o.y*140.+t*5.)*.0007*p.y*(1.-p.z)*(1.-d)*smoothstep(.35,.7,u.y);
  vec3 c=texture2D(tx,o).rgb;
  // Painted fire flickers: warm bright pixels breathe with a drifting noise.
  float warm=smoothstep(.12,.42,c.r-c.b)*smoothstep(.45,.9,c.r);
  c*=1.+warm*p.y*(n(vec2(o.x*9.,o.y*9.+t*2.6))-.42)*1.1;
  // Smoke drifts between the far layer and the near one, so it passes behind tanks and people.
  vec2 w=vec2(q.x*2.6*1.7,q.y*2.6);
  float s=fbm(w+vec2(-t*.055,t*.03)+fbm(w*1.4+t*.05)*.8);
  s=smoothstep(.42,.86,s)*p.x*(1.-d*.92)*smoothstep(.02,.5,u.y);
  c=mix(c,sm*(.72+.5*fbm(w*2.+t*.04)),s);
  // A searchlight sweeping across the far layer.
  if(p.w>0.){vec2 b=q-vec2(.398,.372);float a=atan(b.y,b.x*1.78)-(.62+.40*sin(t*.55));
    c+=vec3(1.,.88,.6)*p.w*exp(-a*a*150.)*step(0.,b.x)*exp(-length(b)*1.5)*(1.-d*.6);}
  // Rain: two depths of slanted streaks.
  if(p.z>0.){for(int i=0;i<2;i++){float z=float(i);vec2 r=vec2(u.x*asp*(34.+z*26.)+u.y*3.,u.y*(1.9+z*.8)+t*(3.1-z*.7));
    float id=floor(r.x);float l=fract(r.y+h(vec2(id,z))*9.);c+=vec3(.55,.68,.7)*p.z*(.22-z*.08)*smoothstep(.10,.0,abs(fract(r.x)-.5))*smoothstep(.0,.16,l)*smoothstep(.22,.16,l);}}
  return c*grade;
}
void main(){
  vec3 c=scene(ta,ma,fa,pa,ga,sa,uv);
  if(k>0.){
    // The next scene burns through the old one: a noise front with a glowing edge.
    float e=fbm(vec2(uv.x*asp,uv.y)*3.2+seed)*.75+.25*(1.-uv.y);
    float x=k*1.25-.1;float m=smoothstep(x-.025,x+.025,e);
    c=mix(scene(tb,mb,fb,pb,gb,sb,uv),c,m);
    c+=ec*exp(-pow((e-x)*34.,2.))*step(.02,k)*step(k,.98);
  }
  vec2 a=vec2(uv.x*asp,uv.y);
  for(int i=0;i<6;i++){vec2 v=a-vec2(lt[i].x*asp,lt[i].y);c+=(c*1.7+.10)*lc[i]*lt[i].w*exp(-dot(v,v)/(lt[i].z*lt[i].z));}
  c+=flash;
  // A vector screen's faint scan lines: fixed to the screen's own pixels, so they never crawl or flicker.
  c*=1.-crt*(.5+.5*cos(gl_FragCoord.y*line));
  c*=1.-.30*pow(length((uv-.5)*vec2(1.,.9))*1.25,3.);
  c+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*.022;
  gl_FragColor=vec4(c,1);}`;

const BANNER_FS = `precision highp float;varying vec2 uv;uniform sampler2D tx;uniform vec4 src;uniform vec2 px;uniform float t,edge,flash,feather;
${NOISE}
void main(){
  vec4 c=vec4(texture2D(tx,src.xy+uv*src.zw).rgb,1);
  // A slow glint travels over the metal letters: bright pixels only.
  float lum=dot(c.rgb,vec3(.3,.6,.1));
  float g=fract(t*.075)*2.4-.7;float s=exp(-pow((uv.x+uv.y*.16-g)*11.,2.));
  c.rgb+=c.rgb*smoothstep(.34,.6,lum)*s*.75;
  c.rgb*=1.+flash*1.1;
  if(feather>0.){vec2 f=smoothstep(vec2(0.),vec2(feather,.10),uv)*smoothstep(vec2(0.),vec2(feather,.10),1.-uv);c.a=f.x*f.y;}
  // The torn paper edge along the bottom.
  if(edge>0.){float y=(1.-uv.y)*px.y;float r=2.+7.*fbm(vec2(uv.x*px.x*.021,3.))+3.*n(vec2(uv.x*px.x*.35,1.));
    float a=smoothstep(r-1.,r+.6,y);float paper=smoothstep(r+4.,r+1.,y)*step(.44,fbm(vec2(uv.x*px.x*.03,9.)));
    c.rgb=mix(c.rgb,vec3(.80,.74,.60),paper);c.a*=a;}
  gl_FragColor=vec4(c.rgb*c.a,c.a);}`;

const LLAMA_FS = `precision highp float;varying vec2 uv;uniform sampler2D tx,ta,tb;uniform vec4 fa,fb;uniform float t,k,fl,fr,flash;uniform vec2 look;uniform vec3 tint,fcl,fcr,ec;uniform vec4 box;uniform vec3 cut;   // cut = dissolve amount, which side survives, glasses on
${NOISE}
void main(){
  // Work in the base picture's own units, so every number below can be read off the drawing.
  vec2 q=box.xy+uv*box.zw;vec2 q0=q;
  // Breathing: the chest swells outward and everything above it rises a little.
  float br=sin(t*1.45);
  float ch=exp(-pow((q.y-560.)/170.,2.));q.x-=(q.x-1000.)*.0075*br*ch;
  q.y+=2.3*br*smoothstep(760.,480.,q.y);
  // The head follows the pointer: a turn about the base of the neck that fades out below it.
  float hw=smoothstep(440.,300.,q.y);
  float an=(look.x*.045+sin(t*.6)*.008)*hw;vec2 pv=vec2(1000.,430.);vec2 v=q-pv;
  q=pv+vec2(v.x*cos(an)-v.y*sin(an),v.x*sin(an)+v.y*cos(an));
  q-=vec2(look.x*5.,look.y*4.)*hw;
  // An ear twitches now and then.
  float tw=smoothstep(.93,1.,sin(t*.83))*sin(t*31.);float ew=smoothstep(150.,60.,q.y);q.x+=ew*tw*5.*step(1000.,q.x);
  // Dog tags swing on their chain.
  vec2 g=q-vec2(990.,460.);float gw=smoothstep(46.,20.,abs(g.x))*smoothstep(30.,70.,g.y)*smoothstep(118.,98.,g.y);
  q.x+=gw*g.y*.045*sin(t*1.45+1.);
  vec2 s=(q-box.xy)/box.zw;
  vec4 c=texture2D(tx,s);if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)c=vec4(0);
  if(c.a<.004)discard;
  vec3 r=c.rgb;
  // Aviators: inside each lens ellipse the dark glass mirrors the battle in front of him.
  float lens=0.;vec2 e=vec2(0);
  vec2 l1=(q-vec2(953.,236.))/vec2(37.,31.),l2=(q-vec2(1047.,236.))/vec2(37.,31.);
  float d1=dot(l1,l1),d2=dot(l2,l2);
  if(d1<1.){lens=smoothstep(1.,.72,d1);e=l1;}else if(d2<1.){lens=smoothstep(1.,.72,d2);e=l2;}
  float lum=dot(r,vec3(.3,.6,.1));
  if(lens*cut.z>0.){vec2 m=vec2(.5-e.x*(.33+.10*dot(e,e)),.52+e.y*(.36+.1*dot(e,e)));m.x+=look.x*.1;
    vec3 a=mix(texture2D(ta,m).rgb,texture2D(tb,m).rgb,smoothstep(.3,.7,k));
    r+=a*vec3(.92,.80,.62)*.62*lens*smoothstep(.42,.12,lum);}
  r*=tint;
  // Battle light from either side, strongest on the edge that faces it.
  float x=(q.x-1000.)/300.;
  r+=(c.rgb*1.25+.03)*(fcl*fl*smoothstep(.35,-1.,x)+fcr*fr*smoothstep(-.35,1.,x));
  r+=c.rgb*flash*.8;
  // Changing pose: the old body burns away exactly where the new one appears.
  float a=c.a;if(cut.x>0.){float e=fbm(q0*.011+3.),x=cut.x*.86-.02;float m=smoothstep(x-.02,x+.02,e);a*=cut.y>0.?1.-m:m;r+=ec*exp(-pow((e-x)*38.,2.))*step(.02,cut.x)*step(cut.x,.98);}
  gl_FragColor=vec4(r*a,a);}`;

// The modelled llama. Breath, glance, wind and the picture in his glasses are in the film already, so this only
// adds what the page knows and the film cannot: the pointer, the battle's light and the burn between scenes.
// A film has no transparency that every browser agrees on, so colour sits in its left half and "how solid" in
// its right half. A still (pk = 0) carries its own. hx, hy: where the head has gone since the first frame.
const SOLID_FS = `precision highp float;varying vec2 uv;uniform sampler2D tx;uniform vec4 src,box,hx,hy;uniform float pk,fl,fr,flash;uniform vec2 look;uniform vec3 tint,fcl,fcr,cut,ec;uniform float crt,line;
${NOISE}
void main(){
  vec2 q=src.xy+uv*src.zw;vec2 q0=q;
  float hw=smoothstep(440.,300.,q.y),an=look.x*.022*hw;vec2 pv=vec2(1000.,430.),v=q-pv;
  q=pv+vec2(v.x*cos(an)-v.y*sin(an),v.x*sin(an)+v.y*cos(an))-look*vec2(3.,2.)*hw;
  vec2 d=q-vec2(1000.,190.);vec4 m=vec4(d,1.,sqrt(max(0.,1.-d.x*d.x*.0001)));   // the last one: a head is round, its front moves most
  q=vec2(1000.,190.)+vec2(dot(hx,m),dot(hy,m));
  vec2 s=(q-box.xy)/box.zw;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)discard;
  vec4 c;if(pk>.5){float x=clamp(s.x,.001,.999)*.5;c=vec4(texture2D(tx,vec2(x,s.y)).rgb,smoothstep(.03,.97,texture2D(tx,vec2(x+.5,s.y)).r));}else c=texture2D(tx,s);
  if(c.a<.004)discard;
  float x=(q0.x-1000.)/300.,a=c.a;
  vec3 r=c.rgb*tint+(c.rgb*1.25+.03)*(fcl*fl*smoothstep(.35,-1.,x)+fcr*fr*smoothstep(-.35,1.,x))+c.rgb*flash*.8;
  if(cut.x>0.){float e=fbm(q0*.011+3.),w=cut.x*.86-.02,k=smoothstep(w-.02,w+.02,e);a*=cut.y>0.?1.-k:k;r+=ec*exp(-pow((e-w)*38.,2.))*step(.02,cut.x)*step(cut.x,.98);}
  r*=1.-crt*(.5+.5*cos(gl_FragCoord.y*line));
  gl_FragColor=vec4(r*a,a);}`;

// A flying cut-out (the helicopters): tilt and mirror in the vertex stage, haze by distance.
const FLY_VS = `attribute vec2 p;uniform vec4 rect;uniform vec2 res,rs;varying vec2 uv;void main(){uv=vec2(rs.y>0.?1.-p.x:p.x,p.y);vec2 q=(p-.5)*rect.zw;float a=rs.x;
q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a))+rect.xy;gl_Position=vec4(q/res*vec2(2,-2)+vec2(-1,1),0,1);}`;
const FLY_FS = `precision highp float;varying vec2 uv;uniform sampler2D tx;uniform vec4 haze;uniform float a;void main(){vec4 c=texture2D(tx,uv);c.rgb=mix(c.rgb,haze.rgb,haze.a);c.a*=a;gl_FragColor=vec4(c.rgb*c.a,c.a);}`;

const SPR_VS = `attribute vec2 p,q;attribute vec4 c;attribute float k;uniform vec2 res;varying vec2 v;varying vec4 col;varying float ty;
void main(){v=q;col=c;ty=k;gl_Position=vec4(p/res*vec2(2,-2)+vec2(-1,1),0,1);}`;
const SPR_FS = `precision highp float;varying vec2 v;varying vec4 col;varying float ty;uniform sampler2D mk;uniform vec4 oc;uniform float far;uniform vec3 hot,core;
${NOISE}
void main(){float d=length(v);float a=0.;vec3 c=col.rgb;float add=1.;
  if(ty<.5){a=exp(-d*d*4.5)*smoothstep(1.,.7,d);}                                      // glow
  else if(ty<1.5){a=exp(-v.y*v.y*9.)*smoothstep(-1.,.75,v.x)*smoothstep(1.,.86,v.x);c+=hot*exp(-v.y*v.y*40.)*step(0.,v.x);} // tracer
  else if(ty<2.5){float s=fbm(v*1.7+col.a*37.+c.r*50.);a=smoothstep(1.,.2,d+(s-.5)*1.1);c*=.75+.6*s-.18*v.y;add=0.;}   // smoke
  else if(ty<3.5){float g=atan(v.y,v.x);float s=.34+.66*pow(abs(cos(g*2.5+c.b*9.)),5.);a=smoothstep(s,s*.15,d);c=mix(c,core,smoothstep(.45,.0,d));} // muzzle
  else if(ty<5.5&&ty>4.5){a=smoothstep(1.,.75,abs(v.y))*smoothstep(1.,.93,abs(v.x))*(.75+.25*abs(v.x));add=0.;}   // rotor blade
  else if(ty>5.5&&ty<6.5){a=smoothstep(1.,.9,d)*(.35+.65*smoothstep(.2,1.,d));add=0.;}                                        // rotor disc
  else if(ty>6.5&&ty<7.5){a=smoothstep(1.,.25,d);add=0.;}                                                            // snow
  else if(ty>7.5&&ty<8.5){float b=length(v*vec2(3.4,2.5)-vec2(0.,.35));float g=exp(-d*d*4.);a=max(smoothstep(1.,.82,b),g*.55);c=mix(c*1.1,vec3(1.),smoothstep(.7,.0,length(v*vec2(3.4,2.5)-vec2(-.25,.05)))*.7);add=smoothstep(.8,1.05,b);}   // bulb
  else if(ty>8.5&&ty<9.5){vec2 h2=vec2(abs(v.x)*1.15,-v.y*1.15+.18);float s=h2.x*h2.x+pow(h2.y-sqrt(h2.x)*.62,2.);a=smoothstep(.62,.54,s);c*=.82+.35*smoothstep(.4,-.6,v.y);add=0.;}             // heart
  else if(ty>9.5&&ty<10.5){a=step(abs(v.x),.92)*step(abs(v.y),.92);c*=.75+.35*v.y*.5+.2;add=0.;}                     // confetti
  else if(ty>10.5&&ty<11.5){float x=abs(v.x);float tp=-.62*pow(max(sin(x*2.9),0.),.7)*(1.-.35*x)-.04;float bt=.02-.42*x+.26*abs(sin(x*8.6))*(1.-x)+.10;float w=smoothstep(tp-.05,tp+.03,v.y)*smoothstep(bt+.05,bt-.03,v.y)*step(x,.97);float b=smoothstep(.17,.13,length(v*vec2(1.25,.62)-vec2(0.,.02)));float e=smoothstep(.03,-.03,abs(x-.09)*2.2+(-v.y-.42))*step(-.42,v.y)*step(v.y,-.18);a=clamp(w+b+e,0.,1.);add=0.;} // bat
  else if(ty>11.5&&ty<12.5){float g=atan(v.x,-v.y);float s=.80*pow(abs(cos(g*1.5)),.42);a=smoothstep(s,s-.07,d);a=max(a,step(abs(v.x-.08*v.y),.06)*step(0.,v.y)*step(v.y,.95));c*=.8+.4*d;add=0.;}   // clover
  else if(ty>12.5){float w=.52*(1.-v.x*v.x)*(1.-.18*abs(sin(v.x*12.)));a=smoothstep(w,w-.08,abs(v.y));c*=.85+.3*smoothstep(.06,.0,abs(v.y));add=0.;}   // leaf
  else {float s=n(v*3.+col.a*9.);float hole=smoothstep(.30,.24,d+(s-.5)*.10);float rim=smoothstep(.62,.30,d+(s-.5)*.3);
    a=max(hole*.96,rim*.55);c=mix(vec3(.62,.55,.42)*(.7+s*.6),vec3(.03,.028,.02),hole);add=0.;}                        // bullet hole
  if(far>0.&&ty>4.5&&ty<6.5)a*=smoothstep(far+.08,far,texture2D(mk,oc.xy+gl_FragCoord.xy*oc.zw).r);   // a parked helicopter's rotor turns behind the truck in front of it
  a*=col.a;gl_FragColor=vec4(c*a,a*(1.-add));}`;

// ---------------------------------------------------------------- plumbing
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); p.u = {}; p.a = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; p.u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i).name; p.a[n] = gl.getAttribLocation(p, n); }
  return p;
}
const loadTex = async (src) => {
  const im = new Image(); im.src = src; await im.decode();
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return { t, w: im.naturalWidth, h: im.naturalHeight };
};
const bindTex = (u, unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex.t); gl.uniform1i(u, unit); };
const R = Math.random, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = (x) => x * x * (3 - 2 * x);

// ---------------------------------------------------------------- state
let W = 1, H = 1, dpr = 1, L = {};
let cur = 0, next = -1, k = 0, sceneT = 0, time = 0, last = 0, paused = false, started = false;
// While paused nothing is drawn, except once after something changed: the scene, the hat, the window.
let fresh1 = 0; const redraw = () => { fresh1 = 1; };
const FADE = 1.5, look = { x: 0, y: 0, tx: 0, ty: 0 };
const tex = {}, lights = [], parts = [], holes = [];
let shake = 0, flash = 0, blind = 0;
const MAX = 900, V = new Float32Array(MAX * 6 * 9); let nv = 0;

function layout() {
  redraw();                                          // a new size wipes the canvas, also while paused
  dpr = Math.min(devicePixelRatio || 1, 2);
  let w = cv.clientWidth, h = cv.clientHeight; const cap = Math.min(1, 2560 / (w * dpr)); dpr *= cap;
  W = cv.width = Math.round(w * dpr); H = cv.height = Math.round(h * dpr);
  const stacked = W / H < 1.12; L = { stacked };
  if (stacked) {
    // Phones and tall windows: the two words stack, he stands under them.
    const bw = Math.min(W * .96, H * .62), hh = bw * 312 / 757, x = (W - bw) / 2, y0 = Math.max(6 * dpr, W * .012);
    L.banner = [{ r: [x, y0, bw, hh], s: [132, 48, 757, 312] }, { r: [x, y0 + hh * .97, bw, hh], s: [1112, 48, 757, 312] }];
    L.by = y0 + hh * 1.97 + 6 * dpr;
    // A band of open battlefield stays visible between the title and his ears.
    const top = L.by + (H - L.by) * .13, s = Math.max((H - top) / LL.h, W * .62 / BODY);
    L.llama = [W / 2 - (1000 - LL.x) * s, top, LL.w * s, LL.h * s];
  } else {
    // Wide windows: the base picture's own composition, letter for letter.
    const s = Math.min(W / BW, H * 1.28 / 1125), bx = (W - BW * s) / 2;
    L.by = BANNER_H * s;
    L.banner = [{ r: [bx, 0, BW * s, L.by], s: [0, 0, BW, BANNER_H], wide: bx > 1 }];
    const extra = Math.max(0, H - 1125 * s), top = LL.y * s + extra * .5 + (theme ? (theme.drop || 62) * s : 0), sl = Math.max(s, (H - top) / LL.h);
    L.llama = [W / 2 - (1000 - LL.x) * sl, top, LL.w * sl, LL.h * sl];
  }
  L.plate = [0, L.by - 12 * dpr, W, H - L.by + 12 * dpr];
  L.asp = L.plate[2] / L.plate[3];
}
// Which part of a painting is on screen: cover-fit, a slow push in, and on narrow screens a pan
// from one side of the action to the other (he hides the middle anyway).
function fit(i, tt) {
  if (SCENES[i].frame) {
    // He really stands in this picture, so it is hung on him, not on the window: same scale, same ground, his own shadow.
    const [x, y, fw, fh] = SCENES[i].frame, l = L.llama, us = l[2] / LL.w; let q = 1 / (1.004 + .022 * tt / SCENES[i].secs), w = L.plate[2] / us / fw * q, h = L.plate[3] / us / fh * q; const c = Math.max(1, w / .98, h / .98); w /= c; h /= c; q /= c;
    const u0 = (1000 - x) / fw, v0 = (760 - y) / fh;      // the push in is towards his belt, at the camera's own height
    return [clamp(u0 - (l[0] + (1000 - LL.x) * us - L.plate[0]) / us / fw * q, .008, .992 - w), clamp(v0 - (l[1] + (760 - LL.y) * us - L.plate[1]) / us / fh * q, .008, .992 - h), w, h];
  }
  const S = SCENES[i], tx = tex[S.id], ar = tx.w / tx.h, z = 1.07 + .05 * tt / S.secs;
  let w = 1, h = 1; if (L.asp > ar) h = ar / L.asp; else w = L.asp / ar;
  w /= z; h /= z;
  const pan = w > .8 ? .5 : mix(S.pan[0], S.pan[1], ease(clamp(tt / S.secs, 0, 1)));
  return [clamp(pan - w / 2, .012, .988 - w), clamp((S.fy ?? .5) - h / 2, .012, .988 - h), w, h];
}
const toPx = (f, u, v) => [L.plate[0] + (u - f[0]) / f[2] * L.plate[2], L.plate[1] + (v - f[1]) / f[3] * L.plate[3]];
const unit = () => L.plate[2] / 1000 / fitNow[2] * .92;   // one thousandth of a painting's width, in pixels
let fitNow = [0, 0, 1, 1];

// ---------------------------------------------------------------- things that happen
// Lights: u,v in the painting, radius, strength, colour, lifetime.
const light = (u, v, r, p, c, life) => lights.push({ u, v, r, p: inkNow() ? p * .6 : p, c: inked(c), life, t: 0 });
const add = (o) => { if (parts.length < 620) parts.push({ t: 0, vx: 0, vy: 0, g: 0, grow: 0, rot: 0, vr: 0, drag: 0, ...o }); };
const WARM = [1, .62, .25];
export const FX = {
  shot(u, v, a, len = 1.4, size = 1) {               // muzzle flash and a tracer
    light(u, v, .30 * size, .8, WARM, .07);
    add({ ty: 3, u, v, s: 26 * size, c: [1, .72, .3 + R() * .2], a: 1, life: .06, rot: a, fade: 0 });
    add({ ty: 1, u, v, s: 62 * size, sy: 2.6 * size, c: [1, .70, .30], a: .95, life: len / 2.6, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6 * 1.78, rot: a, fade: .3 });
    add({ ty: 2, u, v, s: 12 * size, c: [.55, .52, .46], a: .28, life: .8, grow: 26, vy: -.02, vx: Math.cos(a) * .03 });
  },
  boom(u, v, size = 1, soft = false) {                // an explosion
    light(u, v, .62 * size, 1.5, WARM, .55); shake = Math.max(shake, .9 * size); if (!soft) flash = Math.max(flash, .10 * size);
    add({ ty: 0, u, v, s: 170 * size, c: [1, .66, .28], a: 1, life: .5, grow: 90 });
    for (let i = 0; i < 7; i++) add({ ty: 0, u: u + (R() - .5) * .03 * size, v: v - R() * .03 * size, s: (34 + R() * 30) * size, c: [1, .42 + R() * .25, .10], a: .9, life: .35 + R() * .5, vy: -.10 * R(), vx: (R() - .5) * .10, grow: 50 });
    for (let i = 0; i < 11; i++) { const s = .16 + R() * .2; add({ ty: 2, u: u + (R() - .5) * .04 * size, v: v + (R() - .7) * .03, s: (38 + R() * 34) * size, c: [s * 1.25, s * .98, s * .70], a: .66, life: 2.4 + R() * 2, vy: -.05 - R() * .07, vx: (R() - .45) * .05, grow: 34 * size, drag: .5, rot: R() * 6, vr: (R() - .5) * .5 }); }
    for (let i = 0; i < 26; i++) { const a = -Math.PI * R(), p = (.12 + R() * .4) * size; add({ ty: 0, u, v, s: 3 + R() * 3, c: [1, .6, .2], a: 1, life: .6 + R() * 1.1, vx: Math.cos(a) * p, vy: Math.sin(a) * p * 1.5, g: .75 }); }
  },
  puff(u, v, s, c, a, life, vx, vy, grow = 26) { add({ ty: 2, u, v, s, c, a, life, vx, vy, grow, rot: R() * 6, vr: (R() - .5) * .3, fadeIn: .3 }); },
  ember(u, v) { add({ ty: 0, u, v, s: 1.6 + R() * 2.4, c: [1, .55 + R() * .2, .2], a: .9, life: 2 + R() * 3, vx: .012 + R() * .03, vy: -.03 - R() * .05, fadeIn: .15 }); },
  shell(u, v, a) {                                    // a tank round leaves the barrel
    FX.shot(u, v, a, 1.6, 2.6); light(u, v, .55, 1.3, WARM, .28); shake = Math.max(shake, .7);
    add({ ty: 0, u, v, s: 80, c: [1, .7, .32], a: 1, life: .22, grow: 200 });
    for (let i = 0; i < 9; i++) { const f = R(); FX.puff(u + Math.cos(a) * f * .05, v + Math.sin(a) * f * .09, 20 + R() * 22, [.66, .60, .50], .5, 1.6 + R() * 1.4, Math.cos(a) * .09 * f, Math.sin(a) * .1 * f - .02, 40); }
  },
  glow(u, v, s, c, a, life) { add({ ty: 0, u, v, s, c, a, life }); },
  snowball(u, v, vx, vy) { add({ ty: 7, u, v, s: 8, c: [.96, .98, 1], a: 1, fade: 0, life: 1.25, vx, vy, g: .85, end: 'splat' }); },
  // Shells that miss: columns of water, sand or snow.
  column(u, v, z, c, dark) { shake = Math.max(shake, .5 * z); light(u, v, .16 * z, .35, WARM, .15); for (let i = 0; i < 16; i++) { const f = R(); add({ ty: 2, u: u + (R() - .5) * .014 * z, v: v - f * .02, s: (9 + R() * 12) * z, c: R() < .3 ? dark : c, a: .8, life: .9 + R() * .9, vx: (R() - .5) * .05 * z, vy: -(.16 + f * .34) * z, g: .42, grow: 20 * z, rot: R() * 6 }); }
    for (let i = 0; i < 14; i++) add({ ty: 7, u, v, s: 2 + R() * 3, c, a: .9, life: .8 + R() * .6, vx: (R() - .5) * .22 * z, vy: -(.2 + R() * .4) * z, g: .8 }); },
  splash(u, v, z) { FX.column(u, v, z, [.84, .90, .92], [.55, .66, .70]); }, sand(u, v, z) { FX.column(u, v, z, [.80, .66, .46], [.42, .33, .23]); }, snowburst(u, v, z) { FX.column(u, v, z, [.95, .97, 1], [.62, .68, .78]); },
  chip(u, v) { for (let i = 0; i < 12; i++) add({ ty: 10, u, v, s: 2 + R() * 3, sy: 2, c: [.70, .60, .46], a: 1, life: .5 + R() * .6, vx: (R() - .5) * .22, vy: -R() * .25, g: .8, vr: 6 }); FX.puff(u, v, 12, [.78, .68, .54], .6, 1.4, 0, -.02, 24); light(u, v, .08, .5, WARM, .1); },
  spark(u, v) { light(u, v, .09, .7, WARM, .1); add({ ty: 3, u, v, s: 16, c: [1, .85, .4], a: 1, life: .08, fade: 0 }); for (let i = 0; i < 12; i++) { const a = R() * 6.28, q = .06 + R() * .2; add({ ty: 0, u, v, s: 2 + R() * 1.6, c: [1, .75, .35], a: 1, life: .25 + R() * .4, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 1.5, g: .9 }); } },
  paper(u, v) { add({ ty: 10, u, v, s: 9 + R() * 5, sy: 7, c: [.95, .92, .84], a: .95, life: 7, vx: (R() - .5) * .05, vy: .10 + R() * .06, vr: (R() - .5) * 3, rot: R() * 6 }); },
  fruit(u, v) { const c = [[.85, .15, .12], [.55, .75, .20], [1, .55, .12]][R() * 3 | 0]; for (let i = 0; i < 9; i++) add({ ty: 7, u, v, s: 3 + R() * 5, c, a: 1, fade: 0, life: .7 + R() * .5, vx: (R() - .5) * .26, vy: -.15 - R() * .3, g: 1 }); },
  toxic(u, v) { light(u, v, .3, .9, [.4, 1, .2], 2); for (let i = 0; i < 9; i++) add({ ty: 2, u: u + (R() - .5) * .05, v, s: 26 + R() * 20, c: [.42, .72, .20], a: .55, life: 3 + R() * 2, vx: (R() - .5) * .04, vy: -.05 - R() * .05, grow: 26, rot: R() * 6 }); },
  laser(u, v, a, len) { const l = len / 2; add({ ty: 1, u: u + Math.cos(a) * l, v: v + Math.sin(a) * l * 1.78, s: l * 1000, sy: 1.1, c: [.45, 1, .5], a: .55, life: .02, rot: a, fade: 0 }); },
  rocket(u, v, vx, vy, g, z) { add({ ty: 0, u, v, s: 15 * z, c: [1, .78, .42], a: 1, fade: 0, life: 1.1, vx: vx * 1.6, vy: 0, g, trail: z }); light(u, v, .2, .6, WARM, .3); },
  launch(u, v, a) { FX.shell(u, v, a); add({ ty: 0, u, v, s: 22, c: [1, .80, .45], a: 1, fade: 0, life: 1.7, vx: Math.cos(a) * .55, vy: Math.sin(a) * .55 * 1.78, g: .28, trail: 1.5 }); for (let i = 0; i < 8; i++) FX.puff(u - .16 + R() * .06, v + .24 + R() * .05, 30, [.62, .50, .42], .5, 2.4, -.10 * R(), -.02, 46); },
  glint(u, v) { add({ ty: 3, u, v, s: 34, c: [1, .98, .8], a: .9, life: .45, rot: .3 }); add({ ty: 0, u, v, s: 26, c: [1, 1, .9], a: .8, life: .5 }); },
  // Lightning behind the clouds: one soft swell, not a flicker.
  sky() { light(.55, .06, .9, .9, [.55, .75, .85], .7); light(.85, .25, .5, .6, [.55, .75, .85], .5); },
  // A blast as a vector display draws it: an eight-sided ring that opens, and a few straight splinters.
  wire(u, v, z = 1) {
    const n = 8, q = .055 * z, t = Math.tan(Math.PI / n), turn = R();
    light(u, v, .2 * z, .5, [.4, 1, .5], .5); shake = Math.max(shake, .25 * z);
    for (const [speed, a] of [[q, .95], [q * .55, .6]]) for (let i = 0; i < n; i++) { const g = turn + i / n * 6.2832, r = .006 * z; add({ ty: 1, u: u + Math.cos(g) * r, v: v + Math.sin(g) * r * 1.72, s: r * t * 1100, sy: 1.7, c: [.4, 1, .45], a, life: .9, vx: Math.cos(g) * speed, vy: Math.sin(g) * speed * 1.72, grow: speed * t * 1100, rot: g + 1.5708 }); }
    for (let i = 0; i < 9; i++) { const g = R() * 6.2832, p = q * (1.6 + R()); add({ ty: 1, u, v, s: 14 * z, sy: 1.4, c: [.5, 1, .55], a: .9, life: .4 + R() * .4, vx: Math.cos(g) * p, vy: Math.sin(g) * p * 1.72, rot: g }); }
  },
  light, addFlash(p) { flash = Math.max(flash, p); }, shake(p) { shake = Math.max(shake, p); },
  // A flashbang: white-out that eases off slowly. One per scene at most, never strobing.
  bang(u, v) { blind = 1; light(u, v, 1.2, 1.4, [1, 1, 1], .8); shake = .7; },
};

// In a scene with ink, everything the page adds is that ink: a colour keeps only how bright it was.
const inkNow = () => SCENES[cur].ink;
const inked = (c) => { const k = inkNow(); if (!k) return c; const l = Math.max(.35, c[0], c[1], c[2]); return [k[0] * l, k[1] * l, k[2] * l]; };
const reset = () => { parts.length = 0; lights.length = 0; holes.length = 0; };
// ---------------------------------------------------------------- loading
// There are more paintings than a phone should hold, so only the scene on screen, the one coming
// and the one after that live in memory; the rest are fetched when their turn is near.
const busy = {};
const get = (n) => tex[n] ? Promise.resolve() : (busy[n] ||= loadTex(`img/${n}.webp`).then((t) => { tex[n] = t; delete busy[n]; }, (e) => { delete busy[n]; throw e; }));
const poseOf = (i) => 'pose-' + (SCENES[i].pose || 'arms');
// ---- in the round: the modelled llama comes with his beret, or bareheaded with a modelled hat for the holiday.
const hatOf = (S, h) => S.id + h.hat[0].slice(3);        // hat-santa -> hero3d-santa
const clipOf = (S, h = theme) => S.solid && h ? S.id + '-bare' : S.id;
const manOf = (i, h = theme) => SCENES[i].solid ? (h ? [SCENES[i].id + '-bare', hatOf(SCENES[i], h)] : [SCENES[i].id + '-llama']) : [poseOf(i)];
const backOf = (S) => S.id + '-camp';                                   // the second clip of a scene with `back`
const clipsOf = (S) => !S.film ? [] : S.back ? [clipOf(S), backOf(S)] : [clipOf(S)];
const files = (i, h = theme) => [SCENES[i].id, SCENES[i].id + '-m', ...manOf(i, h), ...(SCENES[i].extra || [])];
const ready = (i) => files(i).every((n) => tex[n]) && !(SCENES[i].solid && !SCENES[i].at);
const load = (i) => Promise.all([...files(i).map(get), track(SCENES[i])]);
// ---------------------------------------------------------------- films
// A film scene is a painted scene first: its first frame is an ordinary plate, so there is always a
// picture, and if the browser will not play (data saver, low power mode, no codec) that is what stays.
// The clip is fetched whole and played from memory: it is about a megabyte, it loops without asking
// the network again, and leaving the scene can truly free it. At most three exist at a time.
const films = {}, still = navigator.connection?.saveData; let calm = reduce.matches;   // calm: has not pressed play yet
// Where the muzzles, engines and wheels are at every moment of the loop, measured in Blender.
const track = async (S) => { if (S.film && !S.at) S.at = await fetch(`vid/${S.id}.json`).then((r) => r.json()).catch((e) => { if (S.solid) throw e; return null; }); };   // without it a hat has no place to sit
const film = (S, from = 0) => clipsOf(S).forEach((id) => fetchClip(id, from));
function fetchClip(id, from) {
  if (still || calm || films[id]) return;
  const f = films[id] = { live: false, t: 0, off: new AbortController() };
  fetch(`vid/${id}.mp4`, { signal: f.off.signal }).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => {
    if (f.gone) return;
    const v = f.v = document.createElement('video'); f.url = URL.createObjectURL(b.type === 'video/mp4' ? b : new Blob([b], { type: 'video/mp4' }));
    v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disableRemotePlayback = true; v.src = f.url; if (from) v.currentTime = from;
    // Only upload when the decoder really has a new picture: thirty times a second, not sixty.
    if (v.requestVideoFrameCallback) { const tick = (_, m) => { if (f.gone) return; f.fresh = true; f.next = m.mediaTime; v.requestVideoFrameCallback(tick); }; v.requestVideoFrameCallback(tick); }
    roll();
  }).catch(() => { if (!f.gone) f.bad = true; });
}
// Every film runs only while its scene is on screen, the page is visible and nobody pressed pause.
function roll() {
  for (const id in films) {
    const f = films[id], v = f.v; if (!v) continue;
    const on = !paused && !document.hidden && (clipsOf(SCENES[cur]).includes(id) || (next >= 0 && clipsOf(SCENES[next]).includes(id)));
    if (on && v.paused) v.play().catch(() => {}); else if (!on && !v.paused) v.pause();
  }
}
function cut(id) { const f = films[id]; f.gone = true; f.off.abort(); if (f.v) { f.v.pause(); f.v.removeAttribute('src'); f.v.load(); URL.revokeObjectURL(f.url); } if (f.tex) gl.deleteTexture(f.tex.t); delete films[id]; }
function develop() {                                  // new picture from the decoder -> texture
  for (const id in films) {
    const f = films[id], v = f.v; if (!v || v.readyState < 2 || v.paused) continue;
    if (!v.requestVideoFrameCallback && v.currentTime !== f.next) { f.fresh = true; f.next = v.currentTime; }
    if (!f.fresh) continue; f.fresh = false;
    if (!f.tex) { f.tex = { t: gl.createTexture() }; gl.bindTexture(gl.TEXTURE_2D, f.tex.t); for (const [k, q] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, q); }
    gl.bindTexture(gl.TEXTURE_2D, f.tex.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); f.live = true; f.t = f.next;
  }
  for (const i of [cur, next]) SCENES[i]?.back && together(SCENES[i]);
}
// Two decoders never start on the same instant. The man follows the camp's clock, by playing a touch faster
// or slower (a seek would stutter); only a big gap, as after a stall, is jumped.
function together(S) {
  const a = films[backOf(S)]?.v, b = films[clipOf(S)]?.v; if (!a || !b || a.paused || b.paused || !S.at) return;
  let d = a.currentTime - b.currentTime; d -= Math.round(d / S.at.d) * S.at.d;
  if (Math.abs(d) > .4) b.currentTime = a.currentTime; else b.playbackRate = Math.abs(d) > .02 ? 1 + clamp(d, -.1, .1) : 1;
}
const plate = (S) => { const f = S.back ? films[backOf(S)] : !S.solid && films[S.id]; return f?.live ? f.tex : tex[S.id]; };
// For the choreography: the film's clock (null while only the still shows) and a point that moves with it.
FX.clock = () => { const S = SCENES[cur], f = films[S.back ? backOf(S) : clipOf(S)]; return f?.live ? f.t : null; };
FX.at = (name) => {
  const S = SCENES[cur], a = S.at?.at[name]; if (!a) return [-9, -9, 9];
  const n = S.at.n, x = ((FX.clock() ?? 0) / S.at.d % 1) * n, i = x | 0, f = x - i, j = i % n * 3, m = (i + 1) % n * 3;
  return [mix(a[j], a[m], f), mix(a[j + 1], a[m + 1], f), mix(a[j + 2], a[m + 2], f)];
};
// How the head has moved since the first frame, at the very frame on screen (no guessing between frames: the picture does not either).
const ONE = [1, 1, 1], STILL = [[1, 0, 0, 0], [0, 1, 0, 0]];
function headAt(S) {
  const f = films[clipOf(S)]; if (!f?.live) return STILL; const o = Math.floor(f.t / S.at.d * S.at.n + .5) % S.at.n * 8, a = S.at.head; return [a.slice(o, o + 4), a.slice(o + 4, o + 8)];
}
function tidy() {
  const keep = new Set(['banner', 'heli', theme?.hat[0], ...files(cur), ...files((cur + 1) % SCENES.length), ...files((cur + 2) % SCENES.length), ...(next >= 0 ? files(next) : []), ...(want >= 0 ? files(want) : [])]);
  for (const n in tex) if (!keep.has(n)) { gl.deleteTexture(tex[n].t); delete tex[n]; }
  for (const id in films) if (![cur, (cur + 1) % SCENES.length, next, want].some((i) => SCENES[i] && clipsOf(SCENES[i]).includes(id))) cut(id);
}
let want = -1, theme = null;                         // want: chosen, but not on its way yet
const rounds = () => [...$('rounds').children];
// The chosen cartridge answers at once, even when its painting is still coming down a slow line.
const ask = (i) => { want = i; rounds().forEach((b, j) => { if (j === i) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); }); };
function go(i) {
  i = (i + SCENES.length) % SCENES.length;
  if (i === (next >= 0 ? next : cur) && !(paused && next >= 0)) { ask(-1); return; }
  // Not here yet, or the last crossfade is still running: remember it (the newest choice wins). frame() picks it up after the fade.
  if (!ready(i) || (next >= 0 && !paused)) { ask(i); load(i).then(() => { if (want === i && (next < 0 || paused)) go(i); }, () => { if (want === i) { ask(-1); wait = time + 5; } }); return; }
  ask(-1);
  if (paused) { jump(i); return; }
  next = i; k = 0; SCENES[i].seed = R() * 50; mark(i);
  for (const id of clipsOf(SCENES[i])) { const f = films[id]; if (f?.v && !f.live) f.v.currentTime = 0; } film(SCENES[i]); roll();
}
// Paused, there is no time for a crossfade to happen in: cut to the scene and show it as a still.
function jump(i) {
  cur = i; next = -1; k = 0; sceneT = FADE * .5; shake = flash = blind = 0; SCENES[i].seed = R() * 50; reset(); SCENES[i].enter?.();
  mark(i); film(SCENES[i]); tidy(); roll(); redraw(); ahead().catch(() => {});
}
let wait = 0;                                        // after a failed download the rotation rests a moment before it tries again
// Fetch what comes next, the nearest first.
const ahead = async () => { const a = (cur + 1) % SCENES.length; await load(a); film(SCENES[a]); await load((cur + 2) % SCENES.length); };
function mark(i) {
  // The belt is one stop for the Tab key, the live round; the arrows do the rest. Thirty-five stops stood between a keyboard and the pause button.
  rounds().forEach((b, j) => { b.setAttribute('aria-current', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1; });
  $('name').textContent = SCENES[i].name;
  // The rotation does not pull the belt away under somebody who is going through it with the keyboard.
  const f = $('rounds').querySelector(':focus-visible'); if (!f || f === rounds()[i]) centre(i);
}
function centre(i) { const b = rounds()[i], box = $('rounds'); if (b) box.scrollTo({ left: b.offsetLeft - box.clientWidth / 2 + b.offsetWidth / 2, behavior: started && !reduce.matches ? 'smooth' : 'auto' }); }
// An end of the belt fades only while rounds are hidden behind it.
function ends() { const b = $('rounds'), x = b.scrollLeft; b.style.setProperty('--l', Math.min(26, x) + 'px'); b.style.setProperty('--r', Math.max(0, Math.min(26, b.scrollWidth - b.clientWidth - x)) + 'px'); }

// ---------------------------------------------------------------- drawing
let P = {}, qb, sb, tinting = true; const flyers = [];
const quad = (p, r) => { gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.enableVertexAttribArray(p.a.p); gl.vertexAttribPointer(p.a.p, 2, gl.FLOAT, false, 0, 0); gl.uniform4fv(p.u.rect, r); gl.uniform2f(p.u.res, W, H); };
const LT = new Float32Array(24), LC = new Float32Array(18);

function sprite(x, y, sx, sy, rot, c, a, ty) {
  if (nv >= MAX * 6) return; if (tinting) c = inked(c); const co = Math.cos(rot), si = Math.sin(rot);
  for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]) {
    const o = nv++ * 9, ax = qx * sx, ay = qy * sy;
    V[o] = x + ax * co - ay * si; V[o + 1] = y + ax * si + ay * co; V[o + 2] = qx; V[o + 3] = qy; V[o + 4] = c[0]; V[o + 5] = c[1]; V[o + 6] = c[2]; V[o + 7] = a; V[o + 8] = ty;
  }
}
function flushSprites(free) {
  if (!nv) return; const p = P.spr; gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, nv * 9), gl.DYNAMIC_DRAW);
  for (const [n, c, o] of [['p', 2, 0], ['q', 2, 2], ['c', 4, 4], ['k', 1, 8]]) { gl.enableVertexAttribArray(p.a[n]); gl.vertexAttribPointer(p.a[n], c, gl.FLOAT, false, 36, o * 4); }
  gl.uniform2f(p.u.res, W, H); gl.uniform3fv(p.u.hot, inkNow() ? [.45, .75, .5] : [.7, .6, .4]); gl.uniform3fv(p.u.core, inkNow() ? [.85, 1, .85] : [1, .95, .75]);
  const S = SCENES[cur]; gl.uniform1f(p.u.far, S.far && !free ? S.far : 0); bindTex(p.u.mk, 0, tex[S.id + '-m']); gl.uniform4f(p.u.oc, fitNow[0] - L.plate[0] / L.plate[2] * fitNow[2], fitNow[1] + (H - L.plate[1]) / L.plate[3] * fitNow[3], fitNow[2] / L.plate[2], -fitNow[3] / L.plate[3]);
  // Nothing may be drawn above the banner's lower edge: the battle stays in its frame.
  if (!free) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, Math.max(1, H - L.plate[1])); }
  gl.drawArrays(gl.TRIANGLES, 0, nv); gl.disable(gl.SCISSOR_TEST); nv = 0;
}

function frame(now) {
  if (lost) return; requestAnimationFrame(frame);
  const dt = paused ? 0 : Math.min((now - last) / 1000, .05); last = now;
  if (document.hidden || (paused && !fresh1)) return; fresh1 = 0;
  time += dt; sceneT += dt;
  const S = SCENES[cur], N = next >= 0 ? SCENES[next] : null;
  look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 4)); look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 4));
  if (N) { k += dt / FADE; if (k >= 1) { cur = next; next = -1; k = 0; sceneT = FADE * .5; reset(); SCENES[cur].enter?.(); tidy(); roll(); ahead().catch(() => {}); if (want >= 0) go(want); return; } }
  else if (sceneT > S.secs && want < 0 && time > wait && !paused) go(cur + 1);
  fitNow = fit(cur, sceneT);
  develop();
  if (!N || k < .35) S.run(FX, sceneT, dt);
  if (theme && !N) holidaySky(theme, dt);

  // ---- simulate, and gather the sprites
  const un = unit();
  for (const b of holes) { b.t += dt; const [x, y] = toPx(fitNow, b.u, b.v); sprite(x, y, 11 * dpr * 1.6, 11 * dpr * 1.6, b.r, [.5, .5, .5], clamp((7 - b.t) / 2, 0, 1), 4); }
  while (holes.length && holes[0].t > 7) holes.shift();
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; if (p.t >= p.life) { if (p.end === 'splat') { const { u, v } = p; for (let n = 0; n < 9; n++) { const a = R() * 6.28; add({ ty: 7, u, v, s: 2.5 + R() * 3, c: [.95, .97, 1], a: .95, life: .35 + R() * .4, vx: Math.cos(a) * .07, vy: Math.sin(a) * .10 - .05, g: .5 }); } add({ ty: 2, u, v, s: 12, c: [.86, .90, .98], a: .55, life: .7, grow: 26 }); } parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.trail && R() < dt * 55) { FX.puff(p.u, p.v, 8 * p.trail, [.80, .74, .68], .55, 1.8, 0, 0, 14); add({ ty: 0, u: p.u, v: p.v, s: 7 * p.trail, c: [1, .6, .25], a: .8, life: .2 }); } p.vy += p.g * dt; const dg = Math.exp(-p.drag * dt); p.vx *= dg; p.vy *= dg; p.u += p.vx * dt; p.v += p.vy * dt; p.rot += p.vr * dt; p.s += p.grow * dt;
  }
  for (const smoke of [1, 0]) for (const p of parts) {   // smoke first, light on top
    if ((p.ty === 2) !== !!smoke || (S.ink && smoke)) continue;   // no smoke on a vector screen: soft puffs would turn it to mud
    const f = p.t / p.life, [x, y] = toPx(fitNow, p.u, p.v);
    const a = p.a * (p.fade === 0 ? 1 : 1 - f * f) * (p.fadeIn ? Math.min(1, f / p.fadeIn) : 1) * (N ? 1 - ease(clamp(k * 2, 0, 1)) : 1);
    const c = p.ty === 2 && S.haze ? [p.c[0] * S.haze[0], p.c[1] * S.haze[1], p.c[2] * S.haze[2]] : p.c;   // smoke takes the sky's colour
    sprite(x, y, p.s * un, (p.sy ?? p.s) * un, p.rot, c, a, p.ty);
  }
  if (S.fly) for (const f of S.fly(sceneT)) flyers.push(f);
  if (S.rotors && k < .3) for (const [ru, rv, rx, ry, n, w] of S.rotors) {
    // Spinning blades seen edge-on: each one is a line from the hub round a flat ellipse, drawn
    // three times a little apart for motion blur.
    const [cx, cy] = toPx(fitNow, ru, rv), X = rx * un, Y = ry * un, fa = 1 - k / .3;
    const far = S.blade; sprite(cx, cy, X, Y, 0, far || [.10, .12, .11], .20 * fa, 6);
    for (let b = 0; b < n; b++) for (let g = 0; g < 3; g++) { const a = time * 21 + b * 6.2832 / n - g * .09, ex = Math.cos(a) * X, ey = Math.sin(a) * Y, l = Math.hypot(ex, ey) / 2; sprite(cx + ex / 2, cy + ey / 2, l, w * un * (.7 + .5 * Math.abs(Math.sin(a))), Math.atan2(ey, ex), far || [.07, .08, .07], (.5 - g * .15) * fa, 5); }
  }
  // ---- lights: the six strongest go to the plate, everything adds up for the llama
  let fl = 0, fr = 0; const cl = [0, 0, 0], cr = [0, 0, 0]; LT.fill(0); LC.fill(0);
  for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i]; l.t += dt; if (l.t >= l.life) { lights.splice(i, 1); continue; } l.now = l.p * (1 - l.t / l.life) ** 1.5; }
  lights.sort((a, b) => b.now - a.now);
  lights.slice(0, 6).forEach((l, i) => {
    const x = (l.u - fitNow[0]) / fitNow[2], y = (l.v - fitNow[1]) / fitNow[3];
    LT.set([x, y, l.r / fitNow[3] * .8, l.now], i * 4); LC.set(l.c, i * 3);
    const e = l.now * l.r * 1.1; if (x < .5) { fl += e; l.c.forEach((c, j) => cl[j] = Math.max(cl[j], c)); } else { fr += e; l.c.forEach((c, j) => cr[j] = Math.max(cr[j], c)); }
  });
  shake *= Math.exp(-dt * 5); flash *= Math.exp(-dt * 7); blind *= Math.exp(-dt * 2.1); if (S.ink) flash = blind = 0;
  const sh = [(R() - .5) * .008 * shake, (R() - .5) * .010 * shake];

  // ---- plate
  gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.clearColor(.186, .200, .145, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  let p = P.plate; quad(p, L.plate); const B = N || S, u = p.u;
  bindTex(u.ta, 0, plate(S)); bindTex(u.ma, 1, tex[S.id + '-m']); bindTex(u.tb, 2, plate(B)); bindTex(u.mb, 3, tex[B.id + '-m']);
  const fB = N ? fit(next, k * FADE * .5) : fitNow;
  gl.uniform4fv(u.fa, fitNow); gl.uniform4fv(u.fb, fB); gl.uniform1f(u.t, time); gl.uniform1f(u.k, N ? ease(k) : 0); gl.uniform1f(u.seed, B.seed || 0);
  gl.uniform4fv(u.pa, S.p); gl.uniform4fv(u.pb, B.p); const ht = theme ? theme.tint : [1, 1, 1]; gl.uniform3f(u.ga, S.grade[0] * ht[0], S.grade[1] * ht[1], S.grade[2] * ht[2]); gl.uniform3f(u.gb, B.grade[0] * ht[0], B.grade[1] * ht[1], B.grade[2] * ht[2]); gl.uniform3fv(u.sa, S.smoke); gl.uniform3fv(u.sb, B.smoke);
  // Depth parallax: the pointer, plus a slow drift so it lives without one.
  gl.uniform2f(u.par, (-look.x * .016 + Math.sin(time * .32) * .007), (-look.y * .010 + Math.cos(time * .27) * .003)); gl.uniform2fv(u.shake, sh);
  const edge = S.ink || B.ink ? [.35, 1.5, .45] : [1.6, .62, .14], crt = mix(S.ink ? .16 : 0, B.ink ? .16 : 0, N ? ease(k) : 0), line = 6.2832 / (3 * dpr);
  gl.uniform3fv(u.ec, edge); gl.uniform1f(u.crt, crt); gl.uniform1f(u.line, line);
  gl.uniform4fv(u.lt, LT); gl.uniform3fv(u.lc, LC); gl.uniform1f(u.asp, L.asp); gl.uniform1f(u.flash, flash + blind * .9);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (flyers.length) {
    const held = V.slice(0, nv * 9), hn = nv; nv = 0;            // rotors go on top of their own body, under everything else
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, Math.max(1, H - L.plate[1]));
    for (const f of flyers) {
      const T = tex[f.tex || 'heli']; if (!T) continue; const [x, y] = toPx(fitNow, f.u, f.v), w = f.w * un, h = w * T.h / T.w, fade = N ? 1 - ease(clamp(k * 2.5, 0, 1)) : 1, m = f.flip ? -1 : 1;
      p = P.fly; quad(p, [x, y, w, h]); bindTex(p.u.tx, 0, T); gl.uniform2f(p.u.rs, f.a, f.flip ? 1 : -1); gl.uniform4f(p.u.haze, S.smoke[0], S.smoke[1], S.smoke[2], f.haze || 0); gl.uniform1f(p.u.a, fade); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (f.tex === 'chute') for (let i = 0; i < 7; i++) {       // the cords, from the canopy's rim to his harness
        const q = i / 3 - 1, ax = q * .47 * w, ay = (-.255 + .06 * q * q) * h, bx = q * .05 * w, by = .20 * h, c = Math.cos(f.a), n = Math.sin(f.a), x1 = x + ax * c - ay * n, y1 = y + ax * n + ay * c, x2 = x + bx * c - by * n, y2 = y + bx * n + by * c;
        sprite((x1 + x2) / 2, (y1 + y2) / 2, Math.hypot(x2 - x1, y2 - y1) / 2, .55 * dpr, Math.atan2(y2 - y1, x2 - x1), [.22, .20, .14], .55 * fade * (1 - (f.haze || 0)), 5);
      }
      if (f.tex) { flushSprites(); gl.enable(gl.SCISSOR_TEST); continue; }
      // The hub sits a seventh of the length ahead of the middle, on the roof.
      const hx = m * .143 * w, hy = -.40 * h, cx = x + hx * Math.cos(f.a) - hy * Math.sin(f.a), cy = y + hx * Math.sin(f.a) + hy * Math.cos(f.a), X = w * .74, Y = w * .065;
      sprite(cx, cy, X, Y, f.a, [.12, .09, .08], .22 * fade, 6);
      for (let b = 0; b < 4; b++) for (let g = 0; g < 2; g++) { const a = time * 23 + f.u * 9 + b * 1.5708 - g * .12, ex = Math.cos(a) * X, ey = Math.sin(a) * Y, rx = ex * Math.cos(f.a) - ey * Math.sin(f.a), ry = ex * Math.sin(f.a) + ey * Math.cos(f.a); sprite(cx + rx / 2, cy + ry / 2, Math.hypot(rx, ry) / 2, Math.max(1, w * .011), Math.atan2(ry, rx), [.10, .08, .07], (.55 - g * .22) * fade, 5); }
      flushSprites(); gl.enable(gl.SCISSOR_TEST);
    }
    gl.disable(gl.SCISSOR_TEST); flyers.length = 0; V.set(held); nv = hn;
  }
  flushSprites();
  if (S.weather && !N && theme?.air[0] !== S.weather) { air(WEATHER[S.weather], false); flushSprites(); }
  if (theme) { air(theme, false); flushSprites(); }

  // ---- banner
  p = P.banner;
  if (L.stacked || L.banner[0].wide) {       // plain olive behind the words, with the same torn edge
    quad(p, [0, 0, W, L.by]); bindTex(p.u.tx, 0, tex.banner); gl.uniform4f(p.u.src, .20, .10, 0, 0); gl.uniform1f(p.u.edge, 1); gl.uniform1f(p.u.feather, 0);
    gl.uniform2f(p.u.px, W / dpr, L.by / dpr); gl.uniform1f(p.u.t, 0); gl.uniform1f(p.u.flash, blind * .3); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  L.banner.forEach((b, i) => {
    quad(p, b.r); bindTex(p.u.tx, 0, tex.banner); gl.uniform4f(p.u.src, b.s[0] / BW, b.s[1] / BANNER_H, b.s[2] / BW, b.s[3] / BANNER_H);
    gl.uniform1f(p.u.edge, L.stacked ? 0 : 1); gl.uniform1f(p.u.feather, L.stacked ? .05 : b.wide ? .02 : 0); gl.uniform2f(p.u.px, b.r[2] / dpr, b.r[3] / dpr);
    gl.uniform1f(p.u.t, time + i * 1.2); gl.uniform1f(p.u.flash, blind * .35 + (fl + fr) * .10); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });

  if (theme) { tinting = false; holidayBack(theme); tinting = true; }         // the string of lights belongs to the banner, which keeps its colours
  // ---- llama: the body of this scene, the body of the next while it burns in, and the hat
  const r = [...L.llama]; r[0] += look.x * 5 * dpr; r[1] += look.y * 2 * dpr + 2 * dpr;
  const us = r[2] / LL.w, e = N ? ease(k) : 0, change = N && manOf(cur)[0] !== manOf(next)[0];
  const body = (t, box, cx, keep, glass) => {
    p = P.llama; quad(p, [r[0] + (box[0] - LL.x) * us, r[1] + (box[1] - LL.y) * us, box[2] * us, box[3] * us]);
    bindTex(p.u.tx, 0, t); bindTex(p.u.ta, 1, plate(S)); bindTex(p.u.tb, 2, plate(B)); gl.uniform4f(p.u.box, ...box); gl.uniform3f(p.u.cut, cx, keep, glass);
    gl.uniform1f(p.u.t, time); gl.uniform3f(p.u.ec, edge[0] * .94, edge[1] * .94, edge[2] * .94); gl.uniform1f(p.u.k, N ? k : 0); gl.uniform1f(p.u.fl, Math.min(fl, 1.3)); gl.uniform1f(p.u.fr, Math.min(fr, 1.3)); gl.uniform1f(p.u.flash, blind + flash);
    gl.uniform2f(p.u.look, look.x, look.y); gl.uniform3fv(p.u.fcl, cl); gl.uniform3fv(p.u.fcr, cr);
    gl.uniform3f(p.u.tint, mix(S.on[0], B.on[0], e), mix(S.on[1], B.on[1], e), mix(S.on[2], B.on[2], e)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const full = [LL.x, LL.y, LL.w, LL.h];
  // The modelled one. src is the piece of the picture to draw, box where the texture lies, h the head's movement.
  const solid = (T, pk, src, box, hd, cx, keep) => {
    p = P.solid; quad(p, [r[0] + (src[0] - LL.x) * us, r[1] + (src[1] - LL.y) * us, src[2] * us, src[3] * us]); bindTex(p.u.tx, 0, T); gl.uniform1f(p.u.pk, pk); gl.uniform4f(p.u.src, ...src); gl.uniform4f(p.u.box, ...box); gl.uniform4f(p.u.hx, ...hd[0]); gl.uniform4f(p.u.hy, ...hd[1]);
    gl.uniform3f(p.u.cut, cx, keep, 0); gl.uniform3f(p.u.ec, edge[0] * .94, edge[1] * .94, edge[2] * .94); gl.uniform1f(p.u.crt, SCENES[keep ? next : cur].ink ? .16 : 0); gl.uniform1f(p.u.line, line); gl.uniform1f(p.u.fl, Math.min(fl, 1.3)); gl.uniform1f(p.u.fr, Math.min(fr, 1.3)); gl.uniform1f(p.u.flash, blind + flash); gl.uniform2f(p.u.look, look.x, look.y); gl.uniform3fv(p.u.fcl, cl); gl.uniform3fv(p.u.fcr, cr); gl.uniform3f(p.u.tint, ...ONE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const man = (i, cx, keep) => { const M = SCENES[i]; if (!M.solid) return body(tex[poseOf(i)], full, cx, keep, 1); const f = films[clipOf(M)], T = f?.live ? f.tex : tex[manOf(i)[0]]; solid(T, f?.live ? 1 : 0, M.solid, M.solid, STILL, cx, keep); };
  const hat = (i, cx, keep) => { const M = SCENES[i]; if (!M.solid) return body(tex[theme.hat[0]], theme.hat.slice(1), cx, keep, 0); const b = M.at.hats[theme.hat[0].slice(4)]; solid(tex[hatOf(M, theme)], 0, [b[0] - 30, b[1] - 30, b[2] + 60, b[3] + 60], b, headAt(M), cx, keep); };
  man(cur, change ? e : 0, 0); if (change) man(next, e, 1);
  // The same painted hat carries over from pose to pose; between model and painting the hats burn like the rest of him.
  if (theme) { const swap = N && !!S.solid !== !!N.solid; hat(cur, swap ? e : 0, 0); if (swap) hat(next, e, 1); }
  if (theme) { air(theme, true); flushSprites(true); }

  if (S.clock && next < 0) { const c = Math.max(0, Math.ceil(S.clock - sceneT)), txt = `${S.name} 0:${String(c).padStart(2, '0')}`; if ($('name').textContent !== txt) $('name').textContent = txt; }
  $('bar').style.transform = `scaleX(${N ? 0 : clamp(sceneT / S.secs, 0, 1)})`;
  if (!started) { started = true; document.documentElement.classList.add('on'); mark(next >= 0 ? next : cur); }
}
// ---------------------------------------------------------------- holidays
const WEATHER = { snow: { air: ['snow', 130, .16, .6, 3.2, [[1, 1, 1]], 0] } };
const KIND = { snow: 7, heart: 9, confetti: 10, bat: 11, clover: 12, leaf: 13 }, rnd = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
// Everything in the air is a pure function of the clock: flake i falls on its own endless lane.
function air(h, front) {
  const [kind, count, fall, sway, size, cols, share] = h.air, ty = KIND[kind], n = Math.round(count * (L.stacked ? .6 : 1)), split = Math.round(n * (1 - share)), y0 = front ? 0 : L.plate[1];
  for (let i = front ? split : 0; i < (front ? n : split); i++) {
    const z = front ? 1.5 + rnd(i, 9) * .9 : .45 + rnd(i, 9) * .75, f = rnd(i, 2) + time * fall * z * (.7 + .6 * rnd(i, 3)), y = f - Math.floor(f), hh = H - y0;
    let x = rnd(i, 1) + Math.sin(time * (.4 + rnd(i, 4) * .7) + i) * .016 * sway + (kind === 'bat' ? time * (.03 + .05 * rnd(i, 6)) * (rnd(i, 7) > .5 ? 1 : -1) : time * .006 * z); x -= Math.floor(x);
    const px = (x * 1.08 - .04) * W, py = y0 + (y * 1.08 - .04) * hh, s = size * dpr * z * (L.stacked ? .8 : 1), c = cols[i % cols.length], turn = time * (rnd(i, 5) - .5) * 5 + i;
    const edge = Math.min(1, y * 9, (1 - y) * 9), a = (front ? .72 : .9) * edge;
    if (ty === 10 || ty === 13) sprite(px, py, s, s * (ty === 13 ? .8 : .55) * (.25 + .75 * Math.abs(Math.cos(turn * 1.3))), turn, c, a, ty);
    else if (ty === 11) sprite(px, py + Math.sin(time * 2 + i) * s, s, s * (.55 + .45 * Math.abs(Math.sin(time * 7 + i))), 0, c, a, ty);
    else sprite(px, py, s, s, ty === 7 ? 0 : Math.sin(time * 1.2 + i) * .4, c, a, ty);
  }
}
// A string of lights hangs along the banner's lower edge.
function holidayBack(h) {
  const step = (L.stacked ? 40 : 52) * dpr, n = Math.ceil(W / step) + 1, off = (W - (n - 1) * step) / 2, y0 = L.by - 9 * dpr;
  const at = (i) => [off + i * step, y0 + (i % 4 === 0 ? -5 : i % 4 === 2 ? 9 : 5) * dpr + Math.sin(time * .9 + i * .7) * 1.4 * dpr];
  for (let i = 0; i < n - 1; i++) { const [a, b] = at(i), [c, d] = at(i + 1); sprite((a + c) / 2, (b + d) / 2, Math.hypot(c - a, d - b) / 2, 1.3 * dpr, Math.atan2(d - b, c - a), [.10, .13, .08], 1, 5); }
  for (let i = 0; i < n; i++) { const [x, y] = at(i), c = h.bulbs[i % h.bulbs.length], tw = .72 + .28 * Math.sin(time * (1.1 + rnd(i, 1)) + i * 2.1), s = 21 * dpr; sprite(x, y + 7 * dpr, s, s, Math.sin(time * .9 + i) * .08, [c[0] * tw, c[1] * tw, c[2] * tw], 1, 8); }
  flushSprites(true);
}
let skyT = 1;
function holidaySky(h, dt) {                          // fireworks behind the battle
  if (!h.sky) return; skyT -= dt; if (skyT > 0) return; skyT = h.sky.every * (.6 + R());
  const u = fitNow[0] + (R() < .5 ? .06 + R() * .24 : .70 + R() * .24) * fitNow[2], v = fitNow[1] + (.10 + R() * .30) * fitNow[3], c = h.sky.colours[R() * h.sky.colours.length | 0], z = .7 + R() * .6;
  light(u, v, .22 * z, .55, c, .5); add({ ty: 0, u, v, s: 40 * z, c, a: .8, life: .3, grow: 60 });
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + R() * .1, q = (.10 + R() * .05) * z * (i % 2 ? 1 : .6); add({ ty: 0, u, v, s: 3.2, c, a: 1, life: 1.1 + R() * .7, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 1.78, g: .06, drag: 1.4 }); }
}
async function dress(h) {
  // Everything he will wear must be here before he changes, also if the scene moves on while we wait.
  const need = () => [...(h ? [h.hat[0]] : []), ...files(cur, h), ...(next >= 0 ? files(next, h) : [])].filter((n) => !tex[n]);
  while (need().length) await Promise.all(need().map(get));
  theme = h; layout(); $('party').textContent = h ? h.name : 'No holiday'; $('party').setAttribute('aria-label', 'Holiday theme: ' + (h ? h.name : 'none')); tidy(); if (started) { film(SCENES[cur]); roll(); }
}

// ---------------------------------------------------------------- input
addEventListener('pointermove', (e) => { look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; });
document.addEventListener('pointerleave', () => { look.tx = look.ty = 0; });
cv.addEventListener('pointerdown', (e) => {
  // Take a shot at the scenery.
  const x = e.clientX * W / innerWidth, y = e.clientY * H / innerHeight; if (y < L.by || next >= 0 || paused) return;
  const u = fitNow[0] + (x - L.plate[0]) / L.plate[2] * fitNow[2], v = fitNow[1] + (y - L.plate[1]) / L.plate[3] * fitNow[3];
  if (inkNow()) { FX.wire(u, v, .35); return; }
  holes.push({ u, v, r: R() * 6, t: 0 }); if (holes.length > 24) holes.shift();
  light(u, v, .16, .7, WARM, .12); shake = Math.max(shake, .25);
  for (let i = 0; i < 9; i++) { const a = R() * 6.28; add({ ty: 0, u, v, s: 2.2 + R() * 2, c: [1, .75, .4], a: 1, life: .25 + R() * .4, vx: Math.cos(a) * .12, vy: Math.sin(a) * .2, g: .6 }); }
  add({ ty: 2, u, v, s: 9, c: [.6, .55, .45], a: .5, life: .9, grow: 26, vy: -.03 });
});
// Left and right change the scene from anywhere; counted from the scene last asked for, so quick presses add up.
addEventListener('keydown', (e) => {
  if (!started || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;      // Alt or Cmd with an arrow belongs to the browser
  const at = want >= 0 ? want : next >= 0 ? next : cur, n = SCENES.length, belt = $('rounds').contains(document.activeElement);
  const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : belt && e.key === 'Home' ? 0 : belt && e.key === 'End' ? n - 1 : null; if (to === null) return;
  e.preventDefault(); const i = (to + n) % n; go(i); if (belt) { rounds()[i].focus({ preventScroll: true }); centre(i); }
});
// The label names what the button will do; it carries no "pressed" state as well, which would say the same thing twice, the other way round.
const setPaused = (v) => { paused = v; if (!v && calm) { calm = false; film(SCENES[cur]); film(SCENES[(cur + 1) % SCENES.length]); } roll(); $('pause').classList.toggle('held', v); $('pause').setAttribute('aria-label', v ? 'Play animation' : 'Pause animation'); };
reduce.addEventListener('change', () => { if (reduce.matches && started) setPaused(true); });      // switched on while the page is open
$('pause').addEventListener('click', () => setPaused(!paused));
document.addEventListener('visibilitychange', roll);
addEventListener('pointerdown', roll);              // a browser that refused to autoplay may agree after a touch

// ---------------------------------------------------------------- start
async function start() {
  P = { plate: program(QUAD_VS, PLATE_FS), banner: program(QUAD_VS, BANNER_FS), llama: program(QUAD_VS, LLAMA_FS), solid: program(QUAD_VS, SOLID_FS), spr: program(SPR_VS, SPR_FS), fly: program(FLY_VS, FLY_FS) };
  qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); sb = gl.createBuffer();
  const q = new URLSearchParams(location.search), hq = q.get('holiday');
  const h = hq ? HOLIDAYS.find((x) => x.id === hq) || null : today();
  for (let i = SCENES.length - 1; i >= 0; i--) if (SCENES[i].only && SCENES[i].only !== h?.id && q.get('scene') !== SCENES[i].id) SCENES.splice(i, 1);
  cur = SCENES.findIndex((s) => s.id === q.get('scene')); if (cur < 0) cur = 0;
  layout(); await Promise.all([get('banner'), get('heli'), track(SCENES[cur]), dress(h).catch(() => dress(null))]);
  SCENES.forEach((s, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = s.name; b.setAttribute('aria-label', 'Scene: ' + s.name); b.addEventListener('click', () => go(i)); $('rounds').append(b);
  });
  $('rounds').addEventListener('scroll', ends, { passive: true }); new ResizeObserver(ends).observe($('rounds'));
  if (calm) setPaused(true);
  layout(); new ResizeObserver(layout).observe(cv);
  $('party').addEventListener('click', () => { const i = theme ? HOLIDAYS.indexOf(theme) + 1 : 0; dress(HOLIDAYS[i] || null).catch(() => {}); });
  sceneT = +q.get('t') || 0; last = performance.now(); mark(cur); film(SCENES[cur], SCENES[cur].at ? sceneT % SCENES[cur].at.d : 0); requestAnimationFrame(frame);
  await ahead();
}
// Lost context (sleep, driver reset): the simplest correct recovery is a fresh page. If it is lost again within a
// minute the graphics card is not coming back, and a page that keeps reloading is worse than a still one: show the poster.
let lost = false;
cv.addEventListener('webglcontextlost', () => {
  let before = Infinity; try { before = +sessionStorage.lost || 0; sessionStorage.lost = Date.now(); } catch {}
  if (Date.now() - before > 6e4) { location.reload(); return; }
  lost = true; document.documentElement.classList.remove('on');
});
if (gl) start().catch((e) => { console.error(e); document.documentElement.classList.remove('on'); });
