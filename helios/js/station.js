// Station solaire Helios : maillage + rendu WebGL2, sans bibliothèque.
// Script classique, pas un module : la page doit aussi marcher ouverte par double-clic (file://).
// Repère du modèle : l'axe du miroir est +z, le rayon du miroir ouvert vaut 1.

const RINGS = 11;
const W = 1 / RINGS;            // écart entre deux tuiles
const BEND = 0.42;              // courbure du miroir ouvert : z = BEND * r²
const ARM_ANGLES = [60, 180, 300].map(a => a * Math.PI / 180);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- Maillages ---------- */

// Une tuile : face, biseau, tranche, dos. Sommets [x, y, z, nx, ny, nz, matière].
function tileMesh() {
  const v = [];
  const R = W / Math.sqrt(3) * 0.965;
  const at = (k, r, z) => { const a = Math.PI / 6 + k * Math.PI / 3; return [r * Math.cos(a), r * Math.sin(a), z]; };
  const tri = (a, b, c, n, m) => { for (const p of [a, b, c]) v.push(...p, ...n, m); };
  const face = R * 0.95, top = 0, rim = -0.0022, back = -0.009;
  for (let k = 0; k < 6; k++) {
    const mid = (k + 1) * Math.PI / 3, nx = Math.cos(mid), ny = Math.sin(mid);
    tri([0, 0, top], at(k, face, top), at(k + 1, face, top), [0, 0, 1], 0);
    const band = (r0, z0, r1, z1, n) => {
      tri(at(k, r0, z0), at(k, r1, z1), at(k + 1, r1, z1), n, 1);
      tri(at(k, r0, z0), at(k + 1, r1, z1), at(k + 1, r0, z0), n, 1);
    };
    band(face, top, R, rim, [nx * 0.7, ny * 0.7, 0.71]);
    band(R, rim, R * 0.96, back, [nx, ny, 0]);
    tri([0, 0, back], at(k + 1, R * 0.96, back), at(k, R * 0.96, back), [0, 0, -1], 2);
  }
  return new Float32Array(v);
}

function tileInstances() {
  const v = []; // [x, y, hasard, anneau] ; anneaux 0 et 1 laissés libres pour le moyeu : 390 tuiles
  for (let q = -RINGS; q <= RINGS; q++) for (let r = -RINGS; r <= RINGS; r++) {
    const ring = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
    if (ring < 2 || ring > RINGS) continue;
    const s = Math.sin(q * 127.1 + r * 311.7) * 43758.5453;
    v.push(W * (q + r / 2), W * r * Math.sqrt(3) / 2, s - Math.floor(s), ring);
  }
  return new Float32Array(v);
}

// Pièces tournées (récepteur, bras, moyeu) et nervures. Sommets
// [position le long, rayon, angle, normale le long, normale radiale, matière, genre, direction].
// Genre 0 : pièce sur l'axe z. Genre 1 : bras télescopique. Genre 2 : nervure sous le miroir.
function partsMesh() {
  const v = [];
  const lathe = (pts, mat, kind, dir, seg) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [t0, r0, m = mat] = pts[i], [t1, r1] = pts[i + 1];
      const dt = t1 - t0, dr = r1 - r0, l = Math.hypot(dt, dr) || 1;
      const nt = kind ? 0 : -dr / l, nr = kind ? 1 : dt / l;
      for (let k = 0; k < seg; k++) {
        const a = k / seg * 2 * Math.PI, b = (k + 1) / seg * 2 * Math.PI;
        for (const [t, r, g] of [[t0, r0, a], [t0, r0, b], [t1, r1, b], [t0, r0, a], [t1, r1, b], [t1, r1, a]])
          v.push(t, r, g, nt, nr, m, kind, dir);
      }
    }
  };
  // Récepteur : ouverture côté miroir, corps, ailettes de refroidissement, tête.
  const fins = [];
  for (let i = 0; i < 6; i++) { const z = 0.775 + i * 0.013; fins.push([z, 0.056, 4], [z, 0.081, 3], [z + 0.005, 0.081, 3], [z + 0.005, 0.056, 4]); }
  lathe([
    [0.640, 0.0, 6], [0.640, 0.050, 4], [0.602, 0.070, 5], [0.598, 0.092, 5], [0.602, 0.104, 5], [0.616, 0.104, 5], [0.620, 0.098, 5], [0.621, 0.078, 4],
    [0.634, 0.078, 3], [0.690, 0.078, 3], [0.694, 0.073, 4], [0.702, 0.073, 3], [0.704, 0.088, 3], [0.734, 0.088, 3], [0.736, 0.073, 4], [0.744, 0.073, 3], [0.746, 0.078, 3], [0.766, 0.078, 3], [0.768, 0.056, 4],
    ...fins,
    [0.858, 0.056, 3], [0.860, 0.070, 3], [0.884, 0.070, 3], [0.890, 0.064, 3], [0.890, 0.034, 4], [0.905, 0.030, 4], [0.905, 0.0, 4],
  ], 3, 0, 0, 72);
  // Moyeu central.
  lathe([[-0.10, 0, 4], [-0.10, 0.072, 4], [-0.05, 0.105, 4], [-0.012, 0.118, 3], [0.004, 0.118, 3], [0.008, 0.112, 3], [0.008, 0.094, 4], [-0.004, 0.090, 4], [-0.004, 0.052, 3], [0.004, 0.049, 3], [0.004, 0.036, 4], [-0.004, 0.034, 4], [-0.004, 0, 4]], 4, 0, 0, 72);
  for (const dir of ARM_ANGLES)
    lathe([[0, 0], [0, 0.014], [0.035, 0.014], [0.035, 0.0075], [0.30, 0.0075], [0.30, 0.0105], [0.33, 0.0105], [0.33, 0.0088], [0.62, 0.0088], [0.62, 0.0125], [0.65, 0.0125], [0.65, 0.0102], [0.95, 0.0102], [0.95, 0.016], [1, 0.016]], 3, 1, dir, 20);
  for (let k = 0; k < 6; k++) {
    const pts = [];
    for (let i = 4; i <= RINGS * 4; i++) pts.push([i / 4 * W, mix(0.013, 0.008, i / 44)]);
    lathe(pts, 4, 2, k * Math.PI / 3, 10);
  }
  // Cerces hexagonales de l'armature (genre 3) : t = position sur le tour, dir = rayon.
  for (const ring of [5, 8, 11]) {
    const pts = [];
    for (let i = 0; i <= 72; i++) pts.push([i / 12, ring === 11 ? 0.0085 : 0.006]);
    lathe(pts, 4, 3, ring * W, 8);
  }
  return new Float32Array(v);
}

/* ---------- Shaders ---------- */

const COMMON = `#version 300 es
precision highp float;
#define W ${W}
#define BEND ${BEND}
uniform float uOpen, uIntro, uTime, uGather, uSend;
#define GROUND -2.3
vec3 rot(vec3 v, vec3 k, float a){ return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a)); }
vec3 armFoot(float a){ float s=float(${RINGS})*W; return vec3(vec2(cos(a),sin(a))*s, BEND*s*s+.012); }
vec3 armHead(float a){ return vec3(vec2(cos(a),sin(a))*.084, .719); }
`;

const VIEW = `
uniform mat4 uView; uniform vec4 uPlace;
out vec3 vP, vN; out vec2 vL; flat out float vM; flat out vec2 vT;
void project(vec3 p){ vP=p; vec4 q=uView*vec4(p,1.); q.xy=q.xy*uPlace.xy+uPlace.zw*q.w; gl_Position=q; }
`;

const TILE_VS = COMMON + VIEW + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aM; layout(location=3) in vec4 aI;
uniform bool uGround;
void main(){
  if(uGround){ // champ d'antennes au sol : mêmes tuiles, à plat, vues côté graphite
    float grow=smoothstep(0.,.35,uSend*1.5-aI.w*.09);
    vN=vec3(0,0,1); vL=aP.xy/W; vM=aM<.5?2.:aM; vT=vec2(aI.z,0.);
    project(vec3(aI.xy*.72+aP.xy*.68*grow,GROUND+aP.z)); return;
  }
  float rho=length(aI.xy), r1=aI.z, r2=fract(r1*57.3), r3=fract(r1*131.7);
  vec3 er=vec3(aI.xy/rho,0.);
  // loin : 0 = verrouillée, 1 = en vol. Le verrouillage part du centre et tourne en spirale.
  float turn=fract(atan(aI.y,aI.x)/6.2831853+.35);
  float rank=(aI.w-2.)/9.*.66+turn*.16+r2*.18;
  float at=mix(.94,1.42,uOpen)*mix(-.1,1.,uIntro);
  float t=clamp((at-rank)/.42,0.,1.), far=1.-t*t*(3.-2.*t);
  vec3 n0=aN;
  // Chaque tuile est concave et très légèrement désalignée : les reflets varient de l'une à l'autre.
  if(aM<.5) n0=normalize(vec3(-aP.xy*.75+(vec2(r1,r2)-.5)*.022,1.));
  float slope=atan(2.*BEND*rho); vec3 tilt=cross(er,vec3(0,0,1));
  vec3 p=rot(aP,tilt,slope), n=rot(n0,tilt,slope);
  // En vol : la tuile bascule, s'écarte, prend de la hauteur et dérive lentement.
  vec3 axis=normalize(vec3(r1-.5,r2-.5,.25*(r3-.5))+.001);
  float tumble=far*(.5+1.5*r3)+far*.10*sin(uTime*.7+r1*40.);
  p=rot(p,axis,tumble); n=rot(n,axis,tumble);
  vec3 c=vec3(aI.xy,BEND*rho*rho);
  c.xy*=1.+far*(.06+.22*r2);
  c=rot(c,vec3(0,0,1),-far*.42);
  c.z+=far*(.08+.46*r3*r3)+far*.022*sin(uTime*.9+r2*30.);
  vN=n; vL=aP.xy/W; vM=aM; vT=vec2(r1,far);
  project(c+p);
}`;

const PART_VS = COMMON + VIEW + `
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB;
void main(){
  float t=aA.x, kind=aB.z, dir=aB.w; vec2 cs=vec2(cos(aA.z),sin(aA.z));
  vec3 o=vec3(0,0,t), ax=vec3(0,0,1), u=vec3(1,0,0);
  if(kind>.5){
    vec3 er=vec3(cos(dir),sin(dir),0.);
    if(kind<1.5){ vec3 a=armFoot(dir), b=armHead(dir); o=mix(a,b,t); ax=normalize(b-a); }
    else if(kind<2.5){ float m=atan(2.*BEND*t); ax=er*cos(m)+vec3(0,0,1)*sin(m); o=er*t+vec3(0,0,BEND*t*t)-(vec3(0,0,1)*cos(m)-er*sin(m))*.026; }
    else {
      float k=floor(min(t,5.999)), q=t-k, a0=k*1.04719755, a1=a0+1.04719755;
      vec2 A=vec2(cos(a0),sin(a0))*dir, B=vec2(cos(a1),sin(a1))*dir, m=mix(A,B,q);
      o=vec3(m,BEND*dot(m,m)-.024); ax=normalize(vec3(B-A,2.*BEND*dot(m,B-A))); er=vec3(normalize(m),0.);
    }
    u=kind>2.5?normalize(cross(ax,vec3(0,0,1))):normalize(cross(vec3(-er.y,er.x,0.),ax));
  }
  vec3 w=cross(ax,u), rd=u*cs.x+w*cs.y;
  vN=normalize(rd*aB.x+ax*aA.w); vL=vec2(t,aA.z); vM=aB.y; vT=vec2(.5,0.);
  project(o+rd*aA.y);
}`;

// Lumière : rubans tournés vers la caméra. Mode 0 : miroir -> récepteur. Mode 1 : station -> sol.
const LIGHT_VS = COMMON + VIEW + `
layout(location=0) in vec2 aV; layout(location=3) in vec4 aI;
uniform vec3 uEye; uniform bool uDown; out vec2 vR; flat out float vA;
void main(){
  float t=aV.x, wide; vec3 a, b;
  if(uDown){ a=vec3(0,0,-.1); b=vec3(0,0,mix(-.1,GROUND+.01,smoothstep(0.,.7,uSend))); wide=mix(.05,.30,t); vA=.62*smoothstep(0.,.15,uSend); }
  else {
    a=vec3(aI.xy,BEND*dot(aI.xy,aI.xy)+.004);
    vec3 goal=vec3(normalize(aI.xy)*.045,.604);
    float go=clamp(uGather*1.5-aI.z*.5,0.,1.);
    b=mix(a,goal,go); wide=mix(.0055,.003,t);
    vA=fract(aI.z*91.7)<.42?.72*step(.001,go):0.; // environ 4 miroirs sur 10 montrent leur rayon
  }
  vec3 p=mix(a,b,t), ax=normalize(b-a+vec3(0,0,1e-5));
  p+=normalize(cross(ax,uEye-p))*aV.y*wide;
  vR=aV; vN=vec3(0); vL=vec2(0); vM=0.; vT=vec2(0);
  project(p);
}`;
const LIGHT_FS = `#version 300 es
precision highp float;
in vec2 vR; flat in float vA; uniform bool uDown; out vec4 frag;
void main(){
  float soft=uDown?pow(1.-vR.y*vR.y,1.5)*mix(1.,.55,vR.x):1.-.6*vR.y*vR.y;
  float a=vA*soft; frag=vec4(vec3(1.,.43,.05)*a,a);
}`;

const FS = COMMON + `
in vec3 vP, vN; in vec2 vL; flat in float vM; flat in vec2 vT;
uniform vec3 uEye, uUp, uSide; uniform float uGlow;
out vec4 frag;
const vec3 FIRE=vec3(1.,.155,.006);

// Studio photo : plafond lumineux, sol sombre, une boîte à lumière de côté.
vec3 studio(vec3 d,float rough){
  float h=dot(d,uUp), s=dot(d,uSide), f=dot(d,normalize(uEye));
  float sky=smoothstep(-.52-rough,.46+rough,h+.30*s);
  vec3 c=mix(vec3(.018,.026,.036),vec3(.97,1.,1.04),pow(sky,1.35));
  c+=vec3(.34,.36,.38)*smoothstep(.16+rough,.0,abs(h+.46+.1*s))*.30;
  c+=vec3(1.,.99,.97)*smoothstep(.74-rough*.6,.95,dot(d,normalize(uUp*.62-uSide*.75+normalize(uEye)*.2)))*.55;
  c+=vec3(.75,.8,.85)*smoothstep(.10+rough*.5,.02,abs(s-.80))*smoothstep(-.6,.1,h)*.5;
  return c*(1.-.35*smoothstep(.75,1.,f)*(1.-rough));
}
// Ce qu'un miroir voit : récepteur, bras, puis le studio.
vec3 seen(vec3 o,vec3 d){
  vec3 c=studio(d,.0);
  for(int i=0;i<3;i++){
    float a=radians(60.+120.*float(i)); vec3 A=armFoot(a), ba=armHead(a)-A, oa=o-A;
    float bb=dot(ba,ba), bd=dot(ba,d), bo=dot(ba,oa), od=dot(oa,d);
    float s=clamp((bo-bd*od)/(bb-bd*bd),0.,1.), t=max(dot(A+ba*s-o,d),0.);
    float e=length(o+d*t-A-ba*s);
    c*=1.-.32*smoothstep(.016,.006,e)*step(.02,t);
  }
  float A=dot(d.xy,d.xy), B=dot(o.xy,d.xy), C=dot(o.xy,o.xy)-.0068, D=B*B-A*C;
  if(D>0.){
    float t=(-B-sqrt(D))/A, z=o.z+t*d.z;
    if(t>0.&&z>.60&&z<.89){ vec3 n=vec3((o.xy+t*d.xy)/.0825,0.); c=studio(reflect(d,n),.35)*.5+.02; c*=.55+.45*step(.4,fract(z*76.)*step(.77,z)+step(z,.77)); c+=FIRE*uGlow*1.6*smoothstep(.612,.603,z); }
  }
  float t=(.602-o.z)/d.z;
  if(d.z>0.&&t>0.){ float r=length(o.xy+t*d.xy); if(r<.104) c=mix(vec3(.02),FIRE*(.6+1.2*uGlow),smoothstep(.040,.066,r)); 
    float halo=1.-smoothstep(.09,.36,r); c=mix(c,vec3(1.,.40,.08),min(1.,uGlow*3.4*halo*halo*halo)); }
  return c;
}
void main(){
  vec3 n=normalize(vN), v=normalize(uEye-vP), c; 
  if(dot(n,v)<0.) n=-n;
  float fres=pow(1.-max(dot(n,v),0.),5.), fly=vT.y;
  vec3 r=reflect(-v,n);
  float key=max(dot(n,normalize(uUp*.8-uSide*.4+normalize(uEye)*.5)),0.);
  if(vM<.5){
    c=seen(vP,r)*(.88+.14*vT.x);
  } else if(vM<1.5){ c=studio(r,.5)*.62+.02; }
  else if(vM<2.5){
    // Dos : panneau graphite nervuré.
    float a=atan(vL.y,vL.x), rad=length(vL), aa=fwidth(rad)+.004;
    float hexd=max(abs(vL.x),max(abs(dot(vL,vec2(.5,.866))),abs(dot(vL,vec2(-.5,.866)))));
    float spoke=abs(sin(a*3.))*rad/3.;
    float rib=max(smoothstep(.016+aa,.016,spoke)*step(.13,rad), max(smoothstep(.45-aa,.45,hexd), smoothstep(.13+aa,.13,rad)*smoothstep(.085-aa,.085,rad)));
    c=vec3(.050,.057,.064)*(.35+1.5*key)+studio(r,.8)*(.06+.3*fres);
    c=mix(c,vec3(.115,.125,.135)*(.35+1.2*key)+studio(r,.6)*.10,rib);
  }
  else if(vM<3.5){ c=vec3(.42,.435,.45)*(.16+.75*key)+studio(r,.35)*(.36+.5*fres); }
  else if(vM<4.5){ c=vec3(.030,.034,.038)*(.4+key)+studio(r,.55)*(.075+.35*fres); }
  else if(vM<5.5){ c=FIRE*(.62+.5*key+.9*uGlow); }
  else { c=FIRE*(.25+uGlow); }
  c=c/(1.+.18*c*c); // épaule douce : les blancs gardent du détail
 
  frag=vec4(pow(c,vec3(1./2.2)),1.);
}`;

/* ---------- Rendu ---------- */

const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };

// Point de vue : `side` = écart à l'axe du miroir, `lift` = hauteur, `roll` = rotation dans l'image.
function camera({ side, lift, roll, zoom, z }) {
  const dist = 3.9, target = [0.03, 0, z];
  const dir = [Math.sin(side) * Math.cos(lift), Math.sin(lift), Math.cos(side) * Math.cos(lift)];
  const eye = dir.map((x, i) => x * dist + target[i]);
  const f = dir, x0 = unit(cross([0, 1, 0], f)), y0 = cross(f, x0);
  const c = Math.cos(roll), s = Math.sin(roll);
  const x = x0.map((a, i) => a * c + y0[i] * s), y = y0.map((a, i) => a * c - x0[i] * s);
  const k = zoom * dist, n = 1.5, far = 9;
  const row = (a, m) => [a[0] * m, a[1] * m, a[2] * m, -dot(a, eye) * m];
  const X = row(x, k), Y = row(y, k), Z = row(f, 1);
  const zs = -(far + n) / (far - n), zt = -2 * far * n / (far - n);
  const m = new Float32Array(16);
  for (let i = 0; i < 4; i++) { m[i * 4] = X[i]; m[i * 4 + 1] = Y[i]; m[i * 4 + 2] = Z[i] * zs + (i === 3 ? zt : 0); m[i * 4 + 3] = -Z[i]; }
  return { m, eye, up: y, side: x };
}

const HERO = { side: -0.88, lift: 0.42, roll: 0.26, zoom: 0.84, z: 0.30 };
const OPEN = { side: -0.36, lift: 0.20, roll: 0.04, zoom: 0.90, z: 0.30 };
const GATHER = { side: -0.92, lift: 0.30, roll: 0.10, zoom: 0.92, z: 0.36 };
const SEND = { side: -1.22, lift: 0.34, roll: -1.52, zoom: 0.47, z: -0.92 }; // l'axe du miroir devient vertical

// Asynchrone : la carte graphique prépare les programmes en arrière-plan, la page reste fluide pendant ce temps.
async function createStation(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return null;

  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const surface = shader(gl.FRAGMENT_SHADER, FS);
  const program = (vs, fs = surface) => {
    const p = gl.createProgram(), v = shader(gl.VERTEX_SHADER, vs);
    gl.attachShader(p, v); gl.attachShader(p, fs); gl.linkProgram(p);
    return { p, v, fs, u: name => gl.getUniformLocation(p, name) };
  };
  const attributes = (data, sizes, first = 0, divisor = 0) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = sizes.reduce((a, b) => a + b) * 4;
    let at = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, at);
      gl.vertexAttribDivisor(first + i, divisor);
      at += n * 4;
    });
    return data.length / (stride / 4);
  };

  const tiles = program(TILE_VS), tileVao = gl.createVertexArray();
  gl.bindVertexArray(tileVao);
  const tileVerts = attributes(tileMesh(), [3, 3, 1]);
  const tileCount = attributes(tileInstances(), [4], 3, 1);
  const parts = program(PART_VS), partVao = gl.createVertexArray();
  gl.bindVertexArray(partVao);
  const partVerts = attributes(partsMesh(), [4, 4]);
  const light = program(LIGHT_VS, shader(gl.FRAGMENT_SHADER, LIGHT_FS)), lightVao = gl.createVertexArray();
  gl.bindVertexArray(lightVao);
  attributes(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), [2]);
  attributes(tileInstances(), [4], 3, 1);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  for (const { p, v, fs } of [tiles, parts, light]) {
    while (parallel && !gl.isContextLost() && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await new Promise(ok => setTimeout(ok, 20));
    if (gl.isContextLost()) return null;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(fs)].join('\n'));
  }

  // open : 0 = haut de page, 1 = miroir complet. gather : lumière vers le récepteur. send : énergie vers le sol. intro : 0 à 1 à l'arrivée. time : dérive, en secondes.
  // x, y, size en pixels du canvas.
  function draw({ open, gather = 0, send = 0, x, y, size, intro = 1, time = 0, look = [0, 0] }) {
    const w = canvas.width, h = canvas.height;
    const e = smooth(0, 1, open);
    const view = Object.fromEntries(Object.keys(HERO).map(k =>
      [k, mix(mix(mix(HERO[k], OPEN[k], e), GATHER[k], smooth(0, 1, gather)), SEND[k], smooth(0, 1, send))]));
    view.side += look[0] * 0.10; view.lift += look[1] * 0.07; // la station suit un peu la souris
    const cam = camera(view);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const { p, u } of [tiles, parts, light]) {
      gl.useProgram(p);
      gl.uniform1f(u('uOpen'), open);
      gl.uniform1f(u('uIntro'), intro);
      gl.uniform1f(u('uTime'), time);
      gl.uniform1f(u('uGather'), gather);
      gl.uniform1f(u('uSend'), send);
      gl.uniformMatrix4fv(u('uView'), false, cam.m);
      gl.uniform4f(u('uPlace'), size / w, size / h, 2 * x / w - 1, 1 - 2 * y / h);
      gl.uniform3fv(u('uEye'), cam.eye);
      gl.uniform3fv(u('uUp'), cam.up);
      gl.uniform3fv(u('uSide'), cam.side);
      gl.uniform1f(u('uGlow'), 0.5 + 0.5 * gather);
      if (p === tiles.p) {
        gl.bindVertexArray(tileVao);
        gl.uniform1i(u('uGround'), 0);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, tileVerts, tileCount);
        if (send > 0) { gl.uniform1i(u('uGround'), 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, tileVerts, tileCount); }
      } else if (p === parts.p) { gl.bindVertexArray(partVao); gl.drawArrays(gl.TRIANGLES, 0, partVerts); }
      else if (gather > 0) {
        gl.bindVertexArray(lightVao);
        gl.enable(gl.BLEND); gl.depthMask(false);
        gl.uniform1i(u('uDown'), 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tileCount);
        if (send > 0) { gl.uniform1i(u('uDown'), 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); }
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
    }
  }
  // Premier dessin complet, invisible : évite un à-coup quand la lumière apparaît.
  draw({ open: 1, gather: 1, send: 1, x: 0, y: 0, size: 100 });
  return draw;
}
