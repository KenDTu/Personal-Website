// Draws the page onto a sheet of aged paper, then lets the cursor push that sheet around like cloth.
// If WebGL2 is missing, or the visitor prefers reduced motion, the same paper is shown without moving.
(() => {
const paper = document.querySelector('.paper');
if (!paper) return;
const root = document.documentElement, M = 70, CELL = 16;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let view, stop = () => {};

// ---- materials, painted once per page load by small shaders
const NOISE = `#version 300 es
precision highp float; out vec4 o; uniform vec2 full, size; uniform float px, M, seed; uniform int part;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i=0;i<6;i++){ s += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 17.3; a *= .5; } return s; }
`;
const PAPER = NOISE + `
// creases left by years of being rolled: long, broken, roughly level
float crease(vec2 p, float gap, float k){
  float y = p.y + (fbm(vec2(p.x*.006, k))-.5)*16. + (noise(vec2(p.x*.09, k+p.y*.01))-.5)*2., c = floor(y/gap), s = 0.;
  for (float i=-1.;i<=1.;i++){ float n = c+i, at = (n+.15+.7*hash(vec2(n,k)))*gap, d = y-at;
    float on = smoothstep(.42,.66, noise(vec2(p.x*.008+n*9.1, n+k))) * hash(vec2(n,k+4.));
    s += on*exp(-d*d/1.1); }
  return s; }
float height(vec2 p){
  float fibre = noise(vec2(p.x*.16+noise(p*.05)*3., p.y*1.1))*.5 + noise(vec2(p.x*1.1, p.y*.13+noise(p*.06)*3.))*.35;
  return fbm(p*.035)*3.4 + fbm(p*.22)*1.5 + fibre*.75 + noise(p*1.4)*.35 - crease(p, 46., 3.)*1.5 - crease(p, 131., 8.)*2.4; }
float side(float y, float k){ // how far the worn edge eats in
  float e = fbm(vec2(y*.011, k))*15. - 5. + (fbm(vec2(y*.09, k+3.))-.5)*7. + (noise(vec2(y*.7, k))-.5)*1.6;
  float t = floor(y/170.), at = (t+.2+.6*hash(vec2(t,k)))*170., d = abs(y-at);
  return e + step(.45, hash(vec2(t,k+9.))) * (4.+13.*hash(vec2(t,k+2.))) * exp(-d/(2.5+7.*hash(vec2(t,k+5.)))); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, full.y*px-gl_FragCoord.y)/px - M; float W = size.x, H = size.y;
  float d = min(p.x-side(p.y,seed), W-p.x-side(p.y,seed+40.));
  float fray = (noise(vec2(p.x*.25, p.y*2.6))-.5)*3.2 + (noise(p*1.7)-.5)*1.4;
  float a = smoothstep(-.5,.7,d+fray) * step(0.,p.y) * step(p.y,H);
  if (part == 0) {
    float m = fbm(p*vec2(.0045,.006)+seed), n = fbm(p*.028+4.);
    vec3 c = mix(vec3(.74,.59,.38), vec3(.90,.80,.605), smoothstep(.22,.68,m*.65+n*.38));
    c *= .955 + .09*noise(p*.9);
    float st = fbm(p*.0062+vec2(31.,seed)); // old damp, with a darker tide line at its rim
    c = mix(c, vec3(.55,.39,.21), smoothstep(.55,.72,st)*.38);
    c = mix(c, vec3(.42,.28,.14), smoothstep(.009,0.,abs(st-.60))*smoothstep(.42,.62,n)*.2);
    vec2 g = floor(p/34.), q = (g+.2+.6*vec2(hash(g),hash(g+7.)))*34.; float r = .6+2.4*pow(hash(g+3.),4.); // foxing
    c = mix(c, vec3(.42,.25,.11), step(.72,hash(g+11.))*smoothstep(r+1.4,r*.3,length(p-q)+(noise(p*.8)-.5)*2.)*.5);
    float grime = exp(-max(d,0.)/(10.+38.*fbm(vec2(p.y*.012,p.x*.02+seed)))); // handling dirt
    c = mix(c, vec3(.33,.22,.12), grime*(.32+.55*fbm(p*.05+9.)));
    c = mix(c, vec3(.80,.70,.52), smoothstep(3.4,.4,d+fray)*.55*noise(p*.5)); // torn, paler core
    float roll = exp(-p.y/70.)+exp(-(H-p.y)/70.); c = mix(c, vec3(.45,.32,.18), roll*.22);
    o = vec4(c*a, a);
  } else if (part == 1) { // light raking across the surface
    float e = .75; float h = height(p); vec2 s = vec2(height(p+vec2(e,0.))-h, height(p+vec2(0.,e))-h)/e;
    float l = dot(normalize(vec3(-s*.55,1.)), normalize(vec3(-.45,-.62,.72)));
    float cockle = (fbm(vec2(p.x*.0016, p.y*.0085)+seed)-.5)*.17;
    float v = clamp(.93 + (l-.68)*.62 + cockle, .4, 1.);
    o = vec4(vec3(v)*a, a);
  } else { // ink and colour rubbed away along the creases
    float w = max(crease(p,46.,3.), crease(p,131.,8.)*1.2) * smoothstep(.38,.62,noise(p*.55));
    w = max(w, smoothstep(.735,.80,fbm(p*.24+50.))*.7);
    float k = clamp(w*.62,0.,.62)*a; o = vec4(vec3(.80,.69,.50)*k, k);
  }
}`;
const ROD = NOISE + `
void main(){
  vec2 p = vec2(gl_FragCoord.x, full.y*px-gl_FragCoord.y)/px; float cy = full.y*.5-5., in0 = 34.;
  float e = min(p.x, full.x-p.x), v = p.y-cy, s = p.x < full.x*.5 ? 1. : 2.; vec2 g = vec2(p.x,v);
  float lip = in0 + (fbm(vec2(v*.12, s*5.))-.5)*5.; bool cloth = e > lip;
  float t = clamp(e/in0,0.,1.);
  float r = cloth ? size.y*.5 - 1. + (fbm(vec2(p.x*.02,seed))-.5)*2.2 + (e < lip+7. ? -.8 : 0.)
    : size.y*.5*(t < .6 ? .60+.36*sqrt(max(0.,1.-pow((t-.32)/.33,2.))) : t < .68 ? .56 : t < .80 ? .80 : .62);
  if (!cloth && t < .02) r = 0.;
  float a = smoothstep(.6,-.6,abs(v)-r); float y = clamp(v/max(r,1.),-1.,1.), ang = asin(y);
  vec3 N = vec3(0.,y,sqrt(max(0.,1.-y*y))); if (!cloth) N = normalize(N+vec3((p.x<full.x*.5?-1.:1.)*smoothstep(.32,.0,t)*.9,0.,0.));
  vec3 L = normalize(vec3(-.35,-.72,.6)), c; float spec;
  if (cloth) {
    vec2 q = vec2(p.x, ang*24.+seed*30.); float m = fbm(q*vec2(.012,.02)+seed), n = fbm(q*.06+3.);
    c = mix(vec3(.60,.46,.29), vec3(.86,.75,.55), smoothstep(.25,.7,m*.6+n*.42));
    c *= .93+.14*noise(q*1.1); c = mix(c, vec3(.42,.28,.15), smoothstep(.56,.74,fbm(q*.03+40.))*.4);
    float line = smoothstep(.10,.0,abs(fract((ang+(fbm(vec2(p.x*.01,2.))-.5)*.16)*1.05+.3)-.5)*1.); c *= 1.-line*.32; // outer wrap of the roll
    c *= mix(.42,1.,smoothstep(0.,16.,e-lip)); N.x += (fbm(q*.2)-.5)*.45; N.y += (fbm(q*.2+7.)-.5)*.45; N = normalize(N); spec = .03;
  } else {
    float f = fbm(vec2(p.x*.035+s*9., ang*5.)+fbm(vec2(p.x*.05,ang*2.))*1.4);
    c = mix(vec3(.085,.04,.022), vec3(.36,.19,.10), smoothstep(.3,.72,f)); c *= .72+.5*noise(vec2(p.x*.25,ang*26.));
    c = mix(c, vec3(.42,.31,.2), smoothstep(.66,.8,fbm(p*.3+s*20.))*.5); // knocks and wear
    c *= 1.-.55*smoothstep(.035,.0,abs(t-.68))-.45*smoothstep(.03,.0,abs(t-.80)); spec = .34;
  }
  float dif = max(dot(N,L),0.), hl = pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),38.);
  c = c*(.20+1.02*dif) + spec*hl*vec3(1.,.9,.75)*(.5+.8*noise(p*.7));
  o = vec4(c*a,a);
}`;
const WALL = NOISE + `
float tn(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); // repeats seamlessly
  return mix(mix(hash(mod(i,n)),hash(mod(i+vec2(1,0),n)),f.x), mix(hash(mod(i+vec2(0,1),n)),hash(mod(i+vec2(1,1),n)),f.x), f.y); }
float tf(vec2 u){ float s = 0., a = .5, n = 14.; for (int i=0;i<6;i++){ s += a*tn(u*n,n); n *= 2.; a *= .58; } return s; }
void main(){ vec2 u = gl_FragCoord.xy/(full*px); float e = 1./(full.x*px), h = tf(u);
  vec2 s = vec2(tf(u+vec2(e,0.))-h, tf(u+vec2(0.,e))-h)/e*.011;
  float l = dot(normalize(vec3(-s,1.)), normalize(vec3(-.5,.6,.75)));
  vec3 c = mix(vec3(.085,.165,.138), vec3(.12,.215,.18), smoothstep(.3,.85,h));
  o = vec4(c*(.45+.85*l),1.); }`;

function paint(code, w, h, scale, vars = {}) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * scale); cv.height = Math.round(h * scale);
  const gl = cv.getContext('webgl2', { premultipliedAlpha: true }); if (!gl) return null;
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, code]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('scroll:', gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s))); return null; }
  gl.useProgram(p); gl.viewport(0, 0, cv.width, cv.height);
  const u = n => gl.getUniformLocation(p, n);
  gl.uniform2f(u('full'), w, h); gl.uniform1f(u('px'), scale); gl.uniform1f(u('M'), vars.M || 0); gl.uniform1f(u('seed'), vars.seed || 0); gl.uniform2f(u('size'), ...(vars.size || [w, h]));
  const layers = (vars.parts || [0]).map(k => {
    gl.uniform1i(u('part'), k); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; out.getContext('2d').drawImage(cv, 0, 0); return out;
  });
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return layers;
}
function dress() { // rollers and wall
  const dpr = Math.min(2, Math.max(1, devicePixelRatio));
  document.querySelectorAll('.rod').forEach((rod, i) => {
    const w = rod.offsetWidth + 52, h = rod.offsetHeight + 14, made = paint(ROD, w, h, dpr, { size: [w, rod.offsetHeight], seed: 2 + i * 5 });
    if (!made) return;
    made[0].style.cssText = `position:absolute;left:-26px;top:-2px;width:${w}px;height:${h}px`;
    rod.replaceChildren(made[0]); rod.classList.add('real');
  });
  if (!document.body.style.backgroundImage) {
    const wall = paint(WALL, 640, 640, 1);
    if (wall) document.body.style.backgroundRepeat = 'no-repeat,repeat', document.body.style.backgroundImage = `radial-gradient(90% 1000px at 42% 60px,rgba(255,236,190,.13),rgba(0,0,0,.34) 85%),url(${wall[0].toDataURL('image/jpeg', .85)})`;
  }
}
let weave;
function silk(c) { // plain woven silk with a faint figured ground
  if (weave) return weave;
  const t = document.createElement('canvas'), n = 48; t.width = t.height = n * 2; const x = t.getContext('2d'); x.scale(2, 2);
  for (let j = 0; j < n; j += 1.5) for (let i = 0; i < n; i += 1.5) {
    const over = (Math.round(i / 1.5) + Math.round(j / 1.5)) % 2, u = Math.abs(((i + j) % 24) - 12), v = Math.abs(((i - j + 48) % 24) - 12), fig = u < 1.6 || v < 1.6 || (u > 10 && v > 10);
    x.fillStyle = over ? `rgba(255,248,214,${fig ? .24 : .10})` : `rgba(30,26,8,${fig ? .10 : .22})`; x.fillRect(i, j, 1.5, 1.5);
  }
  const p = c.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(.5)); return weave = p;
}

// ---- the words and pictures, copied from the real page layout
function drawPage(c, box) {
  const at = e => { const b = e.getBoundingClientRect(); return [b.left - box.left, b.top - box.top, b.width, b.height]; };
  const seen = v => v && v !== 'transparent' && !/, 0\)$/.test(v);
  for (const e of paper.querySelectorAll('*')) {
    if (e.tagName === 'CANVAS') continue;
    const s = getComputedStyle(e), [x, y, w, h] = at(e);
    if (seen(s.backgroundColor)) { c.fillStyle = s.backgroundColor; c.beginPath(); c.roundRect(x, y, w, h, parseFloat(s.borderRadius) || 0); c.fill(); }
    if (e.classList.contains('mount')) { c.fillStyle = silk(c); c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(45,32,14,.4)'; c.lineWidth = 1; c.strokeRect(x, y, w, h); }
    if (parseFloat(s.borderTopWidth)) { c.fillStyle = s.borderTopColor; c.fillRect(x, y, w, 1); }
    if (parseFloat(s.borderBottomWidth)) { c.fillStyle = s.borderBottomColor; c.fillRect(x, y + h - 1, w, 1); }
    if (e.tagName === 'IMG' && e.naturalWidth) {
      c.save(); c.beginPath(); c.rect(...at(e.parentElement)); c.clip(); c.drawImage(e, x, y, w, h);
      c.globalCompositeOperation = 'multiply'; c.fillStyle = '#ece3d0'; c.fillRect(x, y, w, h); c.restore();
    }
    if (e.classList.contains('seal')) { c.strokeStyle = s.color; c.lineWidth = 1; c.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); }
  }
  const walk = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT), range = document.createRange();
  c.textBaseline = 'alphabetic';
  for (let n; n = walk.nextNode();) {
    if (!n.data.trim()) continue;
    const s = getComputedStyle(n.parentElement), link = n.parentElement.closest('a');
    c.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    if ('letterSpacing' in c) c.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
    const m = c.measureText('x'), lines = new Map();
    for (const k of n.data.matchAll(/\S+/g)) {
      range.setStart(n, k.index); range.setEnd(n, k.index + k[0].length);
      const b = range.getBoundingClientRect(); if (!b.width) continue;
      const x = b.left - box.left, y = b.top - box.top + (b.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
      c.fillStyle = s.color; c.fillText(k[0], x, y);
      const l = lines.get(y) || [x, x]; l[1] = x + b.width; lines.set(y, l);
    }
    if (link && getComputedStyle(link).textDecorationLine !== 'none') {
      c.fillStyle = getComputedStyle(link).textDecorationColor;
      for (const [y, [a, b]] of lines) c.fillRect(a, y + 4, b - a, 1.2);
    }
  }
}

// ---- cloth
const VS = `#version 300 es
layout(location=0) in vec2 rest; layout(location=1) in vec3 off; layout(location=2) in vec2 slope;
uniform vec2 size; uniform float shadow; out vec2 uv; out vec2 n;
void main(){ uv = rest/size; n = slope;
  vec2 p = rest + off.xy + shadow*vec2(5., 16. + off.z*.35);
  gl_Position = vec4(p.x/size.x*2.-1., 1.-p.y/size.y*2., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; in vec2 n; uniform sampler2D tex; uniform float shadow; out vec4 o;
void main(){
  if (shadow > .5) { o = vec4(0.,0.,0., textureLod(tex, uv, 4.5).a*.34); return; }
  vec4 t = texture(tex, uv); vec3 N = normalize(vec3(-n, 1.));
  float d = dot(N, normalize(vec3(-.45,-.6,.75))) - .707;
  float s = 1. + (d > 0. ? d*.3 : d*.6);
  o = vec4(min(t.rgb*s, vec3(t.a)), t.a); }`;

function cloth(sheet, W, H, scale) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  cv.width = sheet.width; cv.height = sheet.height;
  const prog = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const fw = W + 2 * M, fh = H + 2 * M, nx = Math.ceil(fw / CELL) + 1, ny = Math.ceil(fh / CELL) + 1, N = nx * ny;
  const rest = new Float32Array(N * 2), hold = new Float32Array(N), P = new Float32Array(N * 3), V = new Float32Array(N * 3), A = new Float32Array(N * 3), S = new Float32Array(N * 2);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, y = j / (ny - 1) * fh; rest[k * 2] = i / (nx - 1) * fw; rest[k * 2 + 1] = y;
    const e = Math.max(0, Math.min(1, (Math.min(y - M, M + H - y) - 14) / 110)); hold[k] = e * e * (3 - 2 * e); // held still by the rollers
  }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  for (let j = 0, q = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; idx.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
  const buf = (loc, n, data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); return b; };
  buf(0, 2, rest, gl.STATIC_DRAW); const bp = buf(1, 3, P, gl.DYNAMIC_DRAW), bs = buf(2, 2, S, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.uniform2f(gl.getUniformLocation(prog, 'size'), fw, fh); const uS = gl.getUniformLocation(prog, 'shadow');
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, cv.width, cv.height);

  const cur = { x: 0, y: 0, vx: 0, vy: 0, on: false, press: 0 };
  let raf = 0, last = 0, bank = 0;
  function step() {
    const R2 = 2 * 85 * 85, goal = cur.on ? .3 + Math.min(.7, Math.hypot(cur.vx, cur.vy) / 14) : 0; // eases off when the cursor rests, so text stays readable
    cur.press += (goal - cur.press) * .14;
    let most = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, q = k * 3, l = i ? q - 3 : q, r = i < nx - 1 ? q + 3 : q, u = j ? q - nx * 3 : q, d = j < ny - 1 ? q + nx * 3 : q;
      let fx = 0, fy = 0, fz = 0;
      if (cur.press > .002) {
        const x = rest[k * 2] - cur.x, y = rest[k * 2 + 1] - cur.y, g = Math.exp(-(x * x + y * y) / R2) * cur.press;
        if (g > .001) { fz = -1.3 * g; fx = x * g * .006 + cur.vx * g * .028; fy = y * g * .006 + cur.vy * g * .028; }
      }
      A[q] = (P[l] + P[r] + P[u] + P[d] - 4 * P[q]) * .10 - P[q] * .035 + fx;
      A[q + 1] = (P[l + 1] + P[r + 1] + P[u + 1] + P[d + 1] - 4 * P[q + 1]) * .10 - P[q + 1] * .035 + fy;
      A[q + 2] = (P[l + 2] + P[r + 2] + P[u + 2] + P[d + 2] - 4 * P[q + 2]) * .20 - P[q + 2] * .022 + fz;
    }
    for (let k = 0; k < N; k++) for (let a = 0, h = hold[k]; a < 3; a++) {
      const q = k * 3 + a; V[q] = (V[q] + A[q]) * (a < 2 ? .8 : .86); P[q] = (P[q] + V[q]) * h;
      const e = Math.abs(V[q]) + Math.abs(P[q]) * .1; if (e > most) most = e;
    }
    cur.vx *= .8; cur.vy *= .8;
    return most;
  }
  function draw() {
    const sx = 2 * fw / (nx - 1), sy = 2 * fh / (ny - 1);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      S[k * 2] = (P[(i < nx - 1 ? k + 1 : k) * 3 + 2] - P[(i ? k - 1 : k) * 3 + 2]) / sx;
      S[k * 2 + 1] = (P[(j < ny - 1 ? k + nx : k) * 3 + 2] - P[(j ? k - nx : k) * 3 + 2]) / sy;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P);
    gl.bindBuffer(gl.ARRAY_BUFFER, bs); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const s of [1, 0]) { gl.uniform1f(uS, s); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0); }
  }
  function frame(t) {
    bank = Math.min(50, bank + (last ? t - last : 16.7)); last = t;
    let most = 1; while (bank >= 16) { most = step(); bank -= 16; }
    draw();
    if (most > .02) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; }
  }
  const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  function move(e) {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const on = x > M - 20 && x < fw - M + 20 && y > M && y < fh - M;
    if (on && cur.on) { cur.vx += (x - cur.x) * .3; cur.vy += (y - cur.y) * .3; const v = Math.hypot(cur.vx, cur.vy); if (v > 32) { cur.vx *= 32 / v; cur.vy *= 32 / v; } }
    if (on || cur.on) wake();
    cur.x = x; cur.y = y; cur.on = on;
  }
  const leave = () => { cur.on = false; wake(); };
  addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', e => e.pointerType !== 'mouse' && leave()); addEventListener('pointercancel', leave); root.addEventListener('pointerleave', leave);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); build(true); });
  draw();
  return { cv, ripple() { for (let k = 0; k < N; k++) V[k * 3 + 2] -= 2 * Math.exp(-((rest[k * 2 + 1] - M - 170) ** 2) / 9000); wake(); },
    stop() { cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('pointercancel', leave); root.removeEventListener('pointerleave', leave); } };
}

let first = true;
function build(still) {
  stop(); stop = () => {};
  root.classList.remove('live'); view?.remove();
  const box = paper.getBoundingClientRect(), W = box.width, H = box.height;
  const scale = Math.min(2, Math.max(1, devicePixelRatio), Math.sqrt(12e6 / ((W + 2 * M) * (H + 2 * M))), 8000 / (H + 2 * M));
  const sheet = document.createElement('canvas'); sheet.width = Math.round((W + 2 * M) * scale); sheet.height = Math.round((H + 2 * M) * scale);
  const c = sheet.getContext('2d'); c.scale(scale, scale); c.translate(M, M);
  const mat = paint(PAPER, W + 2 * M, H + 2 * M, scale, { M, size: [W, H], seed: 11, parts: [0, 1, 2] });
  const lay = (k, mode) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = mode; c.drawImage(mat[k], 0, 0); c.restore(); };
  if (mat) lay(0, 'source-over'); else { c.fillStyle = '#d9c393'; c.fillRect(0, 0, W, H); }
  drawPage(c, box);
  if (mat) { lay(2, 'source-atop'); lay(1, 'multiply'); }
  dress();
  const moving = still === true || calm.matches ? null : cloth(sheet, W, H, scale);
  view = moving ? moving.cv : sheet; stop = moving ? moving.stop : stop;
  view.setAttribute('aria-hidden', 'true');
  view.style.cssText = `left:${-M}px;top:${-M}px;width:${W + 2 * M}px;height:${H + 2 * M}px`;
  paper.prepend(view); root.classList.add('live');
  if (moving && first) moving.ripple();
  first = false;
}
const images = [...paper.querySelectorAll('img')].map(i => i.decode().catch(() => {}));
Promise.all([document.fonts.ready, ...images]).then(() => {
  build();
  let size = paper.offsetWidth + 'x' + paper.offsetHeight, wait;
  new ResizeObserver(() => { const s = paper.offsetWidth + 'x' + paper.offsetHeight; if (s === size) return; size = s; clearTimeout(wait); wait = setTimeout(build, 150); }).observe(paper);
  calm.addEventListener('change', () => build());
});
})();
