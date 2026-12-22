// Draws a simple sheet of old paper, with torn edges, a few soft stains and a fine grain, behind the page's text.
// If WebGL2 is missing, the plain cream background from style.css is used instead.
(() => {
const paper = document.querySelector('.paper');
if (!paper) return;
const M = 24; // room around the sheet for its torn edge
const CODE = `#version 300 es
precision highp float; out vec4 o; uniform vec2 size; uniform float px, M;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i=0;i<4;i++){ s += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 17.3; a *= .5; } return s; }
float side(float t, float k){ // how far the torn edge eats in
  float n = floor(t/190.), at = (n+.2+.6*hash(vec2(n,k)))*190.;
  return fbm(vec2(t*.013,k))*13. - 5. + (noise(vec2(t*.11,k+3.))-.5)*4.
    + step(.5,hash(vec2(n,k+9.)))*(4.+9.*hash(vec2(n,k+2.)))*exp(-abs(t-at)/7.); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, (size.y+2.*M)*px-gl_FragCoord.y)/px - M;
  float d = min(min(p.x-side(p.y,11.), size.x-p.x-side(p.y,51.)), min(p.y-side(p.x,91.), size.y-p.y-side(p.x,131.)));
  float a = smoothstep(-.6,.6,d), w = (fbm(p*.02)-.5)*16.;
  vec3 c = vec3(.965,.918,.812);
  c = mix(c, vec3(.925,.850,.700), smoothstep(.30,.75,fbm(p*.0045+31.))*.5);  // slow, soft change of tone
  c = mix(c, vec3(.890,.795,.620), smoothstep(46.,0.,d+w)*.6);                 // darker towards the edge
  c = mix(c, vec3(.800,.670,.470), smoothstep(3.5,1.5,d+w*.12)*.5);
  float grain = (hash(floor(p*1.25))-.5)*.6 + (noise(p*.75)-.5)*.7;             // fine, sandy grain
  c += grain*vec3(.125,.13,.14)*(.8+.5*smoothstep(70.,0.,d));                  // .125 etc. set how strong it is
  o = vec4(c*a, a);
}`;
let view, drawn = 0;
function build(H = paper.offsetHeight) {
  const W = paper.offsetWidth, w = W + 2 * M, h = H + 2 * M;
  const scale = Math.min(2, Math.max(1, devicePixelRatio), 8000 / h);
  const cv = document.createElement('canvas'); cv.width = Math.round(w * scale); cv.height = Math.round(h * scale);
  const gl = cv.getContext('webgl2', { premultipliedAlpha: true }); if (!gl) return;
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position = vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, CODE]]) {
    const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
  gl.useProgram(p); gl.viewport(0, 0, cv.width, cv.height);
  const u = n => gl.getUniformLocation(p, n);
  gl.uniform2f(u('size'), W, H); gl.uniform1f(u('px'), scale); gl.uniform1f(u('M'), M);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const sheet = document.createElement('canvas'); sheet.width = cv.width; sheet.height = cv.height; sheet.getContext('2d').drawImage(cv, 0, 0);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  sheet.setAttribute('aria-hidden', 'true');
  sheet.style.cssText = `left:${-M}px;top:${-M}px;width:${w}px;height:${h}px`;
  view?.remove(); view = sheet; paper.prepend(sheet); paper.classList.add('torn'); drawn = H; trim();
}
// While a drop-down is moving, hide the part of the sheet the page does not reach.
function trim() { if (view) view.style.clipPath = drawn > paper.offsetHeight ? `inset(0 0 ${drawn - paper.offsetHeight}px 0)` : ''; }
build();
let size = paper.offsetWidth + 'x' + paper.offsetHeight, wait;
new ResizeObserver(() => { if (!paper.isConnected) return; const s = paper.offsetWidth + 'x' + paper.offsetHeight; if (s === size) return; size = s; trim(); clearTimeout(wait);
  wait = setTimeout(() => { if (drawn !== paper.offsetHeight || view?.offsetWidth !== paper.offsetWidth + 2 * M) build(); }, 100); }).observe(paper);
window.growPaper = () => { build(); return trim; }; // called by fold.js at a drop-down's full height
})();
