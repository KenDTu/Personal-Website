// Home page: the sheet opens out from a scrunched-up ball of paper. Clicking "projects" brings down lightning on the word, which tears open
// into a black hole: it crumples the page, swallows it, and grows until there is nothing else on the screen.
// The ball is made by really crumpling the page's own sheet (picture, words and all) inside a shrinking space. Opening plays that backwards.
// index.html decides when to show the opening, by adding the class "folded" to <html>. Without WebGL2 everything simply appears, and links work as normal.
(() => {
const HOLD = .75, OPEN = 2.6;       // opening: seconds as a ball, then seconds to open out
// Leaving, in seconds from the click: the word charges up until the lightning hits it, the page starts to crumple, it is a ball, the hole starts to grow, it fills the screen, the projects open.
const BOLT = .56, CREASE = .95, BALL = 2.03, GROW = 3.18, FULL = 4.33, GO = 4.63;
const root = document.documentElement, paper = document.querySelector('.paper');
const show = () => root.classList.remove('folded');
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const frame = new Image(); frame.src = '/images/frame.svg';
const pictures = [...paper.querySelectorAll('img')];

// The sheet as it sits on the screen right now, ready to be crumpled. work() does a little of the sums and says whether they are finished.
function ball(focus) { // focus: crumple around this link instead of the middle of the screen
  const sheet = paper.querySelector(':scope > canvas'); if (!sheet) throw Error('no sheet');
  const w = sheet.offsetWidth, h = sheet.offsetHeight, home = sheet.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, y = scrollY;
  const spot = focus?.getBoundingClientRect();
  const middle = spot ? [spot.left + spot.width / 2 - home.left, spot.top + spot.height / 2 - home.top]
    : [vw / 2 - home.left, Math.min(h * .85, Math.max(h * .15, vh / 2 - home.top))]; // the point of the sheet nearest the middle of the screen
  const radius = Math.min(Math.sqrt(w * h / 30), Math.min(vw, vh) * .33);
  const steps = crumple(w, h, middle, radius); let made;
  const work = () => made || (made = steps.next().value, !!made);
  let stage, gl, draw, now;
  return {
    work, fits: () => (focus || scrollY === y) && innerWidth === vw && innerHeight === vh && sheet.isConnected && sheet.offsetHeight === h,
    // Sets up the drawing. Done before the click when there is time, because the first drawing of the hole makes the browser stop and think.
    warm() {
      if (draw) return; while (!work());
      stage = document.createElement('canvas'); gl = stage.getContext('webgl2', { antialias: true, premultipliedAlpha: true }); if (!gl) throw Error('no WebGL2');
      draw = painter(gl, made.nx, made.ny, printed(sheet, sheet.getBoundingClientRect()), w, h); now = new Float32Array(made.flat.length);
      stage.setAttribute('aria-hidden', 'true');
      stage.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none';
      if (focus) this.pose(1, { hole: fate(BALL + .7, [0, 0]) });
    },
    start() { this.warm(); document.body.append(stage); },
    // p: 0 is a ball, 1 is flat. hole: what the black hole is doing, see fate().
    pose(p, { slow = 0, born = 1, hole = null } = {}) {
      const { flat, frames, heart } = made, open = (1 - (1 - p) ** 2.4) * ease(-.1, .35, p), settle = ease(.45, 1, p);
      const k = (1 - open) * (frames.length - 1), i = Math.min(frames.length - 2, Math.floor(k)), f = k - i, A = frames[i], B = frames[i + 1];
      for (let j = 0; j < now.length; j++) { const v = A[j] + (B[j] - A[j]) * f; now[j] = v + (flat[j] - v) * settle; }
      const at = sheet.getBoundingClientRect(), centre = 1 - settle, hub = hole ? hole.hub : [0, 0]; // as a ball it sits in the middle of the screen, or on the hole
      draw(now, { middle, radius, born, hole, depth: Math.min(heart[i] + (heart[i + 1] - heart[i]) * f, radius) * (1 - settle),
        x: at.left + (innerWidth / 2 + hub[0] - at.left - middle[0]) * centre, y: at.top + (innerHeight / 2 + hub[1] - at.top - middle[1]) * centre,
        turn: (1 - ease(-.1, .62, p)) * (2.75 - .35 * slow), crumpled: 1 - ease(.25, 1, p) });
    },
    jolt(x, y) { stage.style.transform = x || y ? `translate(${x}px,${y}px)` : ''; },
    end() { stage?.remove(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

// The sound of leaving: a crack of lightning, paper scrunching, then risers that climb as the hole pulls harder.
// As it fills the screen, a soft thud lands and the rushing air turns into the rain of the forest on the Projects page (forest.js).
// Everything is made here from noise and simple tones, so there is no sound file to load. Phones on silent stay silent.
const VOLUME = .025; // 0 is silent, 1 is full volume
function sound(ctx) {
  const t0 = ctx.currentTime + .02, open = t0 + CREASE + .78, shut = t0 + FULL - .12, end = shut + 5;
  const out = ctx.createGain(), limit = ctx.createDynamicsCompressor(); out.gain.value = VOLUME;
  limit.threshold.value = -14; limit.ratio.value = 8; limit.attack.value = .003; limit.release.value = .12;
  const soft = ctx.createWaveShaper(); soft.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) * .95); // rounds off the loudest peaks, so the crack never distorts
  limit.connect(soft).connect(out).connect(ctx.destination);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  const chain = (...nodes) => { nodes.reduce((a, b) => (a.connect(b), b)); return nodes; };
  const filter = (type, f, Q = 1) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; return n; };
  const noise = (from, to) => { const n = ctx.createBufferSource(); n.buffer = hiss; n.loop = true; n.start(from, Math.random()); n.stop(to); return n; };
  const swell = (from, peak, top, power, away) => { // loudness that climbs to its peak, then melts away
    const g = ctx.createGain(), curve = Float32Array.from({ length: 64 }, (_, i) => top * (i / 63) ** power + .0001);
    g.gain.setValueAtTime(0, 0); g.gain.setValueCurveAtTime(curve, from, peak - from); g.gain.setTargetAtTime(0, peak, away); return g; };

  // 0. The word charging up, then the crack: a hard snap, a few splinters straight after, the air tearing, then thunder rolling away
  const snap = (at, loud, f, fade, type = 'highpass') => { const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + .0015); g.gain.setTargetAtTime(0, at + .002, fade);
    const s = filter(type, f, .8); chain(noise(at, at + fade * 8), s, g, limit); return s; };
  const hit0 = t0 + BOLT;
  chain(noise(t0, hit0 + .1), filter('bandpass', 5200, 2.5), swell(t0, hit0, .13, 2.6, .01), limit); // the air charging, with crackles that come faster and faster
  for (let i = 0; i < 16; i++) { const x = (i / 16) ** .55; snap(t0 + x * BOLT, .03 + .1 * x, 3000 + 2500 * Math.random(), .006); }
  snap(hit0, 3.2, 900, .022); snap(hit0, 2.4, 2600, .012);
  for (const [d, l] of [[.028, 1.5], [.047, .9], [.081, 1.7], [.115, .8], [.17, 1.1], [.21, .5]]) snap(hit0 + d, l, 700 + 2600 * Math.random(), .011);
  const tear = snap(hit0 + .004, 1.6, 3200, .13, 'bandpass'); tear.frequency.setValueAtTime(3200, hit0); tear.frequency.exponentialRampToValueAtTime(260, hit0 + .5);
  snap(hit0 + .01, 3.4, 150, .34, 'lowpass');
  // 1. Paper: dozens of tiny crackles, closer together as it tightens
  for (let i = 0; i < 95; i++) {
    const x = Math.random() ** .6, at = t0 + CREASE + x * (BALL - CREASE), len = .008 + Math.random() * .035, g = ctx.createGain();
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime((.4 + 1.5 * Math.random() ** 2) * (.35 + .65 * x), at + .002); g.gain.exponentialRampToValueAtTime(.001, at + len);
    chain(noise(at, at + len + .01), filter('bandpass', 1400 + Math.random() * 5200, 1.1), g, limit);
  }
  // 2. Riser: rushing air, sweeping upwards
  const air = filter('bandpass', 180, 1.4); air.frequency.setValueAtTime(180, open); air.frequency.exponentialRampToValueAtTime(6800, shut); air.frequency.exponentialRampToValueAtTime(2600, shut + 1.8);
  chain(noise(open, end), air, swell(open, shut, .75, 2.2, .7), limit);
  // 3. Riser: a dark chord sliding up two octaves, opening out as it goes.
  const lid = filter('lowpass', 160, 3); lid.frequency.setValueAtTime(160, open); lid.frequency.exponentialRampToValueAtTime(4200, shut); lid.frequency.exponentialRampToValueAtTime(330, shut + 2.2);
  const chord = swell(open - .25, shut, .2, 1.7, .4); chain(lid, chord, limit);
  for (const [f, to] of [[55, 220], [55.6, 220], [82.4, 330], [110.9, 440]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0); o.frequency.setValueAtTime(f, open); o.frequency.exponentialRampToValueAtTime(to, shut); o.connect(lid); o.start(open - .25); o.stop(end); }
  // 4. The rumble underneath, and the thud as it shuts
  chain(noise(open - .3, end), filter('lowpass', 95), swell(open - .3, shut, 1.1, 1.2, .4), limit);
  const thud = ctx.createOscillator(), hit = ctx.createGain(); thud.frequency.setValueAtTime(120, shut); thud.frequency.exponentialRampToValueAtTime(32, shut + .22);
  hit.gain.setValueAtTime(0, shut); hit.gain.linearRampToValueAtTime(.6, shut + .012); hit.gain.setTargetAtTime(0, shut + .06, .12); chain(thud, hit, limit); thud.start(shut); thud.stop(end);
  forest.start({ at: shut - .6, rise: 3 });
  return () => { out.gain.setTargetAtTime(0, ctx.currentTime, .1); forest.start({ rise: 1.5 }); }; // skipping ahead: straight to the forest
}

// The sound of the ball opening: hundreds of tiny crackles, thick while the paper moves fast and thinning out as it lies flat.
// They come in handfuls, the way paper does when it is pulled open. It lasts exactly as long as the opening, so it can start at any point of it.
function unscrunch(ctx) {
  const rate = ctx.sampleRate, long = HOLD + OPEN + .3, made = ctx.createBuffer(2, Math.ceil(rate * long), rate), any = (a = 1, b = 0) => a + (b - a) * Math.random();
  const grip = Array.from({ length: Math.ceil(long * 13) + 2 }, () => .25 + 1.3 * Math.random() ** 2); // how hard the hands pull, 13 times a second
  const busy = t => { const p = (t - HOLD) / OPEN, k = t * 13, i = Math.floor(k), hands = grip[i] + (grip[i + 1] - grip[i]) * (k - i);
    const pull = p < 0 ? .16 * ease(0, .15, t) : ease(-.05, .07, p) * Math.max(0, 1 - p) ** 1.5 + .3 * ease(.45, .62, p) * (1 - ease(.72, 1, p)); // the first tug, then the creases giving way
    return p > 1 ? 0 : pull * hands; };
  const L = made.getChannelData(0), R = made.getChannelData(1);
  for (let t = 0; t < long - .1; t += .001) for (let n = busy(t) * 2.6; n > 0; n--) { if (n < 1 && Math.random() > n) break;
    const loud = Math.min(.62, .055 / Math.random() ** .6), pan = any(.25, .75), w = 2 * Math.PI * any(1100, 6500) / rate, r = any(.82, .95), fade = rate * (.0006 + .0035 * loud * Math.random()), at = Math.floor((t + any() * .001) * rate); // one crackle: a speck of noise ringing in the sheet
    for (let i = 0, y1 = 0, y2 = 0; i < fade * 7; i++) { const y = any(-1, 1) * Math.exp(-i / fade) * (1 - r) * 3 + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = y; L[at + i] += y * loud * (1 - pan); R[at + i] += y * loud * pan; } }
  for (const d of [L, R]) { let low = 0, slow = 0, soft = 0; for (let i = 0; i < d.length; i++) { if (i % 64 === 0) soft = busy(i / rate); const x = any(-1, 1); low += (x - low) * .42; slow += (low - slow) * .09; d[i] = Math.tanh((d[i] + (low - slow) * soft * .11) * 1.5); } } // the sheet brushing against itself
  return made;
}

async function arrive() {
  window.unfolding = true;
  let b, air, paperSound, voice, clock = 0, done = false;
  // Browsers keep a page silent until the visitor has clicked, tapped or typed. So this plays at once where that is allowed; otherwise a tap brings it in, in step with the paper.
  const speak = () => { if (voice || done || !paperSound || air.state !== 'running') return;
    voice = air.createGain(); voice.gain.setValueAtTime(0, 0); voice.gain.setTargetAtTime(VOLUME * 1.1, air.currentTime, .01); const n = air.createBufferSource(); n.buffer = paperSound; n.connect(voice).connect(air.destination); n.start(0, clock); };
  try { if (!forest.off) { air = forest.context(); paperSound = unscrunch(air); air.addEventListener('statechange', speak); } } catch (e) { console.warn(e); }
  const wake = () => { if (air && !voice && !done) forest.context().resume().then(speak, () => {}); };
  const quiet = () => { done = true; if (!air) return; air.removeEventListener('statechange', speak); for (const e of ['pointerup', 'keydown']) removeEventListener(e, wake); voice?.gain.setTargetAtTime(0, air.currentTime, .06); forest.idle(); };
  try {
    b = ball(); while (!b.work());
    // Wait for the picture and fonts, but never for long.
    await Promise.race([Promise.allSettled([document.fonts.ready, frame.decode(), ...pictures.map(i => i.decode())]), new Promise(r => setTimeout(r, 1800))]);
    b.start();
  } catch (e) { console.warn(e); b?.end(); quiet(); return show(); }
  let last, hurry = 1;
  const rush = e => { if (air && !voice && /pointer|key/.test(e.type)) return; // the first tap turns the sound on
    hurry = 5; voice?.gain.setTargetAtTime(0, air.currentTime, .12); }; // scrolling, or another tap or key, opens it at once
  for (const e of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(e, rush, { passive: true });
  for (const e of ['pointerup', 'keydown']) addEventListener(e, wake);
  speak();
  requestAnimationFrame(function tick(t) {
    clock += Math.min(.05, (t - (last ?? t)) / 1000) * hurry; last = t;
    const p = Math.min(1, Math.max(0, (clock - HOLD) / OPEN));
    b.pose(p, { slow: clock, born: ease(0, .4, clock) });
    if (p < 1) return requestAnimationFrame(tick);
    show(); // the real page fades in over an identical picture of itself
    for (const e of ['wheel', 'touchmove', 'pointerdown', 'keydown']) removeEventListener(e, rush);
    quiet();
    setTimeout(b.end, 350);
  });
}
if (root.classList.contains('folded')) arrive();

// Leaving for the projects.
const door = paper.querySelector('a[href="/projects/"]');
if (!door || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
let spare, wait, leaving = false;
// Do the sums ahead of time, a little at a time, once the link is on screen and scrolling has stopped, so a click starts at once.
function prepare() {
  clearTimeout(wait);
  wait = setTimeout(function slice() {
    if (!door.isConnected) return; // the Projects are showing
    if (leaving || root.classList.contains('folded')) return void (wait = setTimeout(slice, 500));
    const at = door.getBoundingClientRect(); if (at.bottom < 0 || at.top > innerHeight) return;
    try {
      if (!forest.off) forest.grow().catch(() => {});
      if (!spare?.fits()) { spare?.end(); spare = ball(door); }
      for (const t = performance.now(); performance.now() - t < 6;) if (spare.work()) return Promise.allSettled([document.fonts.ready, frame.decode(), ...pictures.map(i => i.decode())]).then(() => { if (!leaving) try { spare?.warm(); } catch { spare?.end(); spare = null; } });
    } catch { return; }
    wait = setTimeout(slice, 12);
  }, 250);
}
for (const e of ['scroll', 'resize', 'load']) addEventListener(e, prepare, { passive: true });
prepare();

door.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opening in a new tab stays normal
  if (leaving) return e.preventDefault();
  let b;
  try { b = spare?.fits() ? spare : ball(door); b.start(); b.pose(1); } catch (err) { console.warn(err); b?.end(); return; } // the link then simply works
  e.preventDefault(); leaving = true; spare = null;
  root.classList.add('folded');
  let hush; try { if (!forest.off) { hush = sound(forest.context()); forest.keep(); } } catch (err) { console.warn(err); } // no sound is no problem
  const word = door.getBoundingClientRect(), struck = [word.left + word.width / 2 - innerWidth / 2, word.top + word.height / 2 - innerHeight / 2]; // from the middle of the screen
  const bolt = lightning(struck, door); struck[1] = bolt.heart - innerHeight / 2; // the hole opens in the heart of the word
  const next = fetchPage(door.href);
  const footer = document.querySelector('footer'), box = footer.getBoundingClientRect(); // the footer is dragged in too
  footer.style.transformOrigin = `${innerWidth / 2 + struck[0] * .5 - box.left}px ${innerHeight / 2 + struck[1] * .5 - box.top}px`;
  const drag = footer.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(0) rotate(50deg)' }], { duration: 1000, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' });
  drag.pause(); // moved by hand below, in step with the paper
  const rush = () => { hurry = 4; hush?.(); }; // another tap or key press skips ahead
  setTimeout(() => { if (leaving) for (const n of ['pointerdown', 'keydown']) addEventListener(n, rush); }, 300);
  const back = () => { removeEventListener('pagehide', quit); for (const n of ['pointerdown', 'keydown']) removeEventListener(n, rush); bolt.end(); b.end(); drag.cancel(); footer.style.transformOrigin = ''; show(); leaving = false; prepare(); };
  const quit = () => { back(); forest.stop(); };
  addEventListener('pagehide', quit); // so the Back button finds the page as it was
  let clock = 0, last, hurry = 1;
  requestAnimationFrame(function tick(t) {
    if (!leaving) return;
    clock += Math.min(.05, (t - (last ?? t)) / 1000) * hurry; last = t; drag.currentTime = 1000 * Math.min(1, Math.max(0, (clock - CREASE) / (BALL - CREASE)));
    bolt.draw(clock);
    const hit = clock - BOLT, kick = hit > 0 && hit < .3 ? 7 * Math.exp(-hit / .07) : 0; b.jolt(kick * .4 * Math.sin(hit * 95), kick * Math.cos(hit * 80)); // the page takes the blow
    b.pose(1 - Math.min(1, Math.max(0, (clock - CREASE) / (BALL - CREASE))), { hole: fate(clock, struck) });
    if (clock < GO) return requestAnimationFrame(tick);
    Promise.race([next, new Promise(r => setTimeout(r, 4000))]).then(page => {
      if (!leaving) return;
      if (page) { back(); return enter(page); }
      location.href = door.href; // could not fetch it: open it the normal way
      setTimeout(() => leaving && quit(), 8000); // if it never comes
    });
  });
});

// Opening a normal link cuts all sound, and phones will not let the next page start any by itself. So the Projects page is fetched during the
// animation and put in place of this one. The address, title and Back button behave as if the link had been followed.
async function fetchPage(url) {
  try {
    const answer = await fetch(url); if (!answer.ok) return;
    const doc = new DOMParser().parseFromString(await answer.text(), 'text/html'), body = doc.body, scripts = [...doc.scripts];
    const missing = [...doc.querySelectorAll('link[rel=stylesheet]')].filter(l => ![...document.querySelectorAll('link[rel=stylesheet]')].some(m => m.href === l.href));
    await Promise.race([Promise.all(missing.map(l => new Promise(done => { const n = l.cloneNode(); n.onload = n.onerror = done; document.head.append(n); }))), new Promise(r => setTimeout(r, 2500))]);
    document.adoptNode(body); // its pictures start loading
    return { url, body, scripts, title: doc.title, colour: doc.querySelector('meta[name=theme-color]').content };
  } catch (e) { console.warn(e); }
}
function enter(page) {
  const home = document.body, y = scrollY, title = document.title, bar = document.querySelector('meta[name=theme-color]'), colour = bar.content;
  const swap = (body, name, tint, top) => { root.replaceChild(body, document.body); document.title = name; bar.content = tint; scrollTo(0, top); forest.here = location.pathname; };
  history.pushState(null, '', page.url); window.began = performance.now();
  swap(page.body, page.title, page.colour, 0);
  for (const old of page.scripts) { // scripts in a fetched page do not run until they are made again
    if (old.src && old.src.includes('/forest.js')) continue; // already here
    const s = document.createElement('script'); if (old.src) s.src = old.src; else s.textContent = old.textContent; document.body.append(s);
  }
  forest.paint();
  forest.restore = () => { forest.restore = null; forest.stop(); swap(home, title, colour, y); requestAnimationFrame(() => scrollTo(0, y)); prepare(); };
}

// Everything about the black hole at a given moment. Sizes in pixels; hub is where it is, from the middle of the screen.
const LEAN = .2; // how far the disc tips, in radians
function fate(t, struck) {
  const vw = innerWidth, vh = innerHeight, size = Math.min(vw * .13, vh * .135), whole = Math.hypot(vw, vh) * 1.25;
  const grow = Math.min(1, Math.max(0, (t - GROW) / (FULL - GROW))), dive = grow ** 1.7;
  const early = size * (.1 * ease(BOLT + .12, CREASE + .1, t) + .22 * ease(CREASE, BALL, t) + .68 * ease(BALL - .15, BALL + .65, t));
  const radius = early * (whole / size) ** dive;
  // It drifts from the struck word to the middle. Then, as it grows, the view dives through the dark gap above the disc, so the end is pure black.
  const drift = 1 - ease(CREASE + .5, BALL + .45, t), gap = 1.3 * radius / 2.6 * ease(0, .55, grow);
  return { t, radius, full: size, hub: [struck[0] * drift + Math.sin(LEAN) * gap, struck[1] * drift + Math.cos(LEAN) * gap],
    spread: .12 * ease(CREASE, BALL, t) + .88 * ease(BALL - .1, BALL + .7, t), fall: Math.min(1, Math.max(0, (t - BALL + .1) / .8)),
    gone: Math.min(1, Math.max(0, (t - BALL + .25) / 1.15)), night: ease(BALL, BALL + .7, t), dawn: ease(FULL - .02, GO, t) };
}

// The lightning, aimed at the word. The page goes dark and the word starts to glow, drawing in light. A faint leader steps down from above, searching,
// while a small streamer reaches up from the word. They meet, and the bolt runs down exactly that path: the word turns white hot and cools like metal.
// One flash only, to be safe for people sensitive to flicker.
function lightning([sx, sy], link) {
  const cv = document.createElement('canvas'), k = Math.min(2, devicePixelRatio || 1), vw = innerWidth, vh = innerHeight, c = cv.getContext('2d');
  cv.width = vw * k; cv.height = vh * k; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:6;pointer-events:none';
  document.body.append(cv);
  // The word, exactly where it sits on the page
  const look = getComputedStyle(link), range = document.createRange(); range.selectNodeContents(link);
  const box = range.getBoundingClientRect(), wide = box.width, x1 = vw / 2 + sx, any = () => Math.random() * 2 - 1;
  const font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`; c.font = font;
  const m = c.measureText(link.textContent), up = m.fontBoundingBoxAscent, base = box.top + (box.height - up - m.fontBoundingBoxDescent) / 2 + up;
  const top = base - m.actualBoundingBoxAscent * .75, y1 = base - m.actualBoundingBoxAscent * .4; // where the bolt lands, and the heart of the word
  const jag = (a, b, rough) => { let line = [a, b]; // keep halving every stretch and knocking the middle sideways
    for (let n = Math.hypot(b[0] - a[0], b[1] - a[1]); n > 7; n /= 2) line = line.flatMap((p, i) => { if (!i) return [p]; const q = line[i - 1], dx = p[0] - q[0], dy = p[1] - q[1], m = any() * rough; return [[(p[0] + q[0]) / 2 - dy * m, (p[1] + q[1]) / 2 + dx * m], p]; });
    return line; };
  const meet = [x1, top - Math.min(70, vh * .08)]; // leader and streamer join just above the word
  const main = [...jag([x1 + (vw / 2 - x1) * .3 + any() * 30, -30], meet, .13), ...jag(meet, [x1, top], .16).slice(1)];
  const join = main.findIndex(p => p[0] === meet[0] && p[1] === meet[1]);
  const twigs = [.2, .36, .5, .64, .76].map((at, i) => { const n = Math.floor(join * at), p = main[n], way = i % 2 ? 1 : -1, long = vh * (.2 - .16 * at) * (1 + .25 * any()); // side branches: few, all leaning down, shorter near the word
    return [jag(p, [p[0] + way * long * (.55 + .15 * any()), p[1] + long], .2), .3, n / main.length]; });
  const motes = Array.from({ length: 30 }, () => { const a = Math.random() * Math.PI * 2; return [Math.cos(a) * (wide * .5 + 60 + 80 * Math.random()), Math.sin(a) * (50 + 70 * Math.random()), Math.random() * .6]; }); // light drawn into the word
  const sparks = Array.from({ length: 46 }, () => { const a = -Math.PI * (.08 + .84 * Math.random()), v = 140 + 560 * Math.random() ** 2; return [Math.cos(a) * v, Math.sin(a) * v, .25 + .45 * Math.random(), any() * wide * .3]; });
  const trace = (all, bright, reach = 1) => { // wide and faint first, then narrower and whiter
    for (const [width, colour, alpha] of [[78, '#4a6dff', .022], [60, '#4a6dff', .03], [45, '#5a7dff', .04], [33, '#6a8aff', .055], [23, '#7f9dff', .08], [15, '#9db2ff', .14], [9, '#c4d1ff', .4], [4.6, '#fff', 1]]) for (const [line, weight, from = 0] of all) {
      const n = Math.ceil(line.length * Math.min(1, reach - from)); if (n < 2 || (weight < .5 && width > 30)) continue; // thin branches need no wide glow
      c.globalAlpha = alpha * bright * Math.min(1, weight * 1.5); c.strokeStyle = colour; c.lineWidth = Math.max(.7, width * weight); c.beginPath();
      for (let i = 0; i < n; i++) c.lineTo(...line[i]); c.stroke(); } };
  const word = (colour, halo, blur, alpha) => { if (alpha < .02) return; c.globalAlpha = Math.min(1, alpha); c.font = font; c.fillStyle = colour; c.shadowColor = halo; c.shadowBlur = blur * k;
    c.fillText(link.textContent, box.left, base); c.fillRect(box.left, base + 4, wide, 2); c.shadowBlur = 0; };
  const glow = (r, squash, alpha, stops) => { if (alpha < .01) return; c.save(); c.translate(x1, y1); c.scale(1, squash); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); for (const [at, colour] of stops) g.addColorStop(at, colour); c.globalAlpha = alpha; c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); };
  const BLUE = [[0, 'rgba(170,195,255,.75)'], [.35, 'rgba(100,140,255,.25)'], [1, 'rgba(80,120,255,0)']], HOT = [[0, 'rgba(255,250,240,1)'], [.14, 'rgba(255,205,130,.8)'], [.42, 'rgba(255,110,40,.22)'], [1, 'rgba(255,95,31,0)']];
  let arcs = [], next = 0;
  const crawl = (t, reach, count) => { if (t > next) { next = t + .035; arcs = Array.from({ length: count }, () => { const a = [x1 + any() * wide * .55, y1 + any() * 9]; return [jag(a, [a[0] + any() * reach, a[1] - reach * (.3 + .5 * Math.random())], .4), .24]; }); } }; // small static arcs on the letters
  return {
    heart: y1, end: () => cv.remove(),
    draw(t) {
      const s = t - BOLT; if (s > 1.2) return cv.remove();
      c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, vw, vh); c.lineJoin = 'round'; c.lineCap = 'round';
      const dark = s < 0 ? .74 * ease(0, .34, t) : .6 * (1 - Math.exp(-s / .1)) * (1 - ease(.3, 1.1, s));
      c.fillStyle = `rgba(4,12,30,${dark})`; c.fillRect(0, 0, vw, vh); // everything but the word goes dark
      c.globalCompositeOperation = 'lighter';
      if (s < 0) {
        const p = t / BOLT, charge = ease(.05, 1, p);
        glow(wide * .9 + 60, .55, charge * .8, BLUE); word('#dfe8ff', '#7f9dff', 6 + 16 * charge, ease(0, .4, p));
        c.strokeStyle = '#c4d2ff'; c.lineWidth = 1.3; for (const [mx, my, wait] of motes) { const u = (p - wait) / .4; if (u <= 0 || u >= 1) continue; const a = 1 - u ** 2, b = 1 - Math.min(1, u + .12) ** 2; c.globalAlpha = .8 * u; c.beginPath(); c.moveTo(x1 + mx * a, y1 + my * a); c.lineTo(x1 + mx * b, y1 + my * b); c.stroke(); }
        crawl(t, 16 + 20 * charge, 1 + Math.round(3 * charge)); trace(arcs, .5 + .4 * charge);
        const steps = 7, down = Math.max(0, (p - .3) / .68) * steps, reach = (Math.floor(down) + ease(0, .45, down % 1)) / steps * join / main.length; // it comes down in steps
        if (reach > 0) { trace([[main, .55], ...twigs], .34, reach); const tip = main[Math.min(join, Math.floor(reach * main.length))]; c.globalAlpha = .9; c.fillStyle = '#eef2ff'; c.shadowColor = '#7f9dff'; c.shadowBlur = 14 * k; c.beginPath(); c.arc(tip[0], tip[1], 2.2, 0, 7); c.fill(); c.shadowBlur = 0; }
        const rise = ease(.72, 1, p); if (rise > 0) trace([[main.slice(join).reverse(), .5]], .6, rise); // the word reaches up
        return;
      }
      const flash = .5 * Math.exp(-s / .06); if (flash > .01) { c.globalAlpha = flash; c.fillStyle = '#dfe7ff'; c.fillRect(0, 0, vw, vh); }
      const stroke = Math.max(Math.exp(-Math.max(0, s - .08) / .06), s > .15 ? .85 * Math.exp(-(s - .15) / .1) : 0), all = [[main, 1.15], ...twigs]; // the bolt, then once more down the same path
      if (stroke > .02) trace(all, stroke);
      const trail = .3 * Math.exp(-s / .3); if (trail > .02) trace([[main, .4]], trail); // the air it passed through keeps glowing
      glow(260, .42, .7 * Math.exp(-s / .16), HOT); // light thrown across the paper
      glow(150, 1, Math.exp(-s / .26), HOT);
      const heat = Math.exp(-s / .13), left = 1 - ease(CREASE - BOLT - .08, CREASE - BOLT + .2, s); word(`rgb(255,${Math.round(110 + 140 * heat)},${Math.round(35 + 205 * heat)})`, '#ff6a1f', 10 + 20 * heat, left);
      if (s < .34) { crawl(t, 46, 5); trace(arcs, .8 * (1 - s / .34)); }
      c.strokeStyle = '#ffc98a'; c.lineWidth = 1.6; for (const [vx, vy, life, off] of sparks) { if (s > life) continue; const a = 1 - s / life, X = u => x1 + off + vx * u, Y = u => y1 + vy * u + 900 * u * u; c.globalAlpha = a; c.beginPath(); c.moveTo(X(Math.max(0, s - .025)), Y(Math.max(0, s - .025))); c.lineTo(X(s), Y(s)); c.stroke(); }
    },
  };
}

// A copy of the sheet with the page's pictures and words printed on it.
function printed(sheet, home) {
  const cv = document.createElement('canvas'); cv.width = sheet.width; cv.height = sheet.height;
  const c = cv.getContext('2d'), s = sheet.width / sheet.offsetWidth;
  c.drawImage(sheet, 0, 0); c.scale(s, s); c.translate(-home.left, -home.top);
  const put = (img, box) => { if (img.complete && img.naturalWidth) { const r = box.getBoundingClientRect(); c.drawImage(img, r.left, r.top, r.width, r.height); } };
  for (const i of pictures) { c.globalAlpha = +getComputedStyle(i).opacity; put(i, i); }
  c.globalAlpha = 1; put(frame, paper.querySelector('.print'));
  const mark = paper.querySelector('.fans'); // the highlighter behind the follower count, as in style.css
  if (mark && c.roundRect) {
    const r = mark.getBoundingClientRect(), em = parseFloat(getComputedStyle(mark).fontSize), ink = c.createLinearGradient(r.left, 0, r.right, 0);
    for (const [at, a] of [[0, .28], [.12, .55], [.88, .42], [1, .25]]) ink.addColorStop(at, `rgba(255,95,31,${a})`);
    c.fillStyle = ink; c.beginPath(); c.roundRect(r.left, r.top, r.width, r.height, [.5, .2, .6, .25].map(k => k * em)); c.fill();
  }
  const walk = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n; n = walk.nextNode();) {
    const el = n.parentElement, css = getComputedStyle(el); if (el.closest('.unseen')) continue;
    c.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const up = c.measureText('x').fontBoundingBoxAscent;
    const word = (from, to) => {
      range.setStart(n, from); range.setEnd(n, to);
      const r = range.getClientRects(); if (!r.length) return;
      if (r.length > 1 && to - from > 1) { for (let i = from; i < to; i++) word(i, i + 1); return; }
      c.fillStyle = css.color; c.fillText(n.data.slice(from, to), r[0].left, r[0].top + up);
      if (el.tagName === 'A') { c.fillStyle = css.textDecorationColor; c.fillRect(r[0].left, r[0].top + up + 4, r[0].width, parseFloat(css.textDecorationThickness) || 1.5); }
    };
    for (const m of n.data.matchAll(/\S+/g)) word(m.index, m.index + m[0].length);
  }
  return cv;
}

// Crumples a w by h sheet around the point "middle", one step at a time, and in the end hands over every stage, from flat to ball.
function* crumple(w, h, [cx, cy], ball) {
  let seed = 7; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const cell = Math.sqrt(w * h / 2200), nx = Math.round(w / cell) + 1, ny = Math.round(h / cell) + 1, N = nx * ny;
  const flat = new Float32Array(N * 3), P = new Float64Array(N * 3);
  const waves = Array.from({ length: 9 }, () => { const a = rnd() * 6.28, l = cell * (4 + 9 * rnd()); return [Math.cos(a) / l * 6.28, Math.sin(a) / l * 6.28, rnd() * 6.28]; });
  for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++, o += 3) {
    const x = i / (nx - 1) * w, y = j / (ny - 1) * h;
    flat[o] = P[o] = x; flat[o + 1] = P[o + 1] = y;
    for (const [a, b, c] of waves) P[o + 2] += Math.sin(a * x + b * y + c) * cell * .16;
  }
  const links = []; // pairs of points and how far apart they are: sides, diagonals, and longer ones that keep it stiff like paper
  const link = (i, j, a, b, stiff) => { if (i + a < 0 || i + a >= nx || j + b >= ny) return; const p = (j * nx + i) * 3, q = ((j + b) * nx + i + a) * 3; links.push([p, q, Math.hypot(flat[p] - flat[q], flat[p + 1] - flat[q + 1]), stiff]); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { link(i, j, 1, 0, 0); link(i, j, 0, 1, 0); link(i, j, 1, 1, 0); link(i, j, -1, 1, 0); link(i, j, 2, 0, 1); link(i, j, 0, 2, 1); }
  const L = links.length, a = new Int32Array(L), b = new Int32Array(L), len = new Float64Array(L), bend = new Uint8Array(L);
  links.forEach((l, i) => { a[i] = l[0]; b[i] = l[1]; len[i] = l[2]; bend[i] = l[3]; });
  const sides = Array.from({ length: 26 }, () => { const z = rnd() * 2 - 1, t = rnd() * 6.28, r = Math.sqrt(1 - z * z); return [r * Math.cos(t), r * Math.sin(t), z, .8 + .28 * rnd()]; });
  const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const frames = [new Float32Array(P)], heart = [0], STEPS = 72; // heart: how far in front of the sheet the ball's centre sits, so the sheet closes towards you, picture inside
  // Kept as small plain functions: Safari runs loops inside a function* very slowly.
  function step(s) {
    const R = far * (ball / far) ** Math.min(1, s / (STEPS - 6)), g = Math.min(1, s / 22), cz = R * .93 * g * g * (3 - 2 * g);
    for (let it = 0; it < 5; it++) { pullTogether(); keepInside(R, cz); }
    frames.push(new Float32Array(P)); heart.push(cz);
  }
  function pullTogether() {
      for (let i = 0; i < L; i++) {
        const p = a[i], q = b[i], x = P[q] - P[p], y = P[q + 1] - P[p + 1], z = P[q + 2] - P[p + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
        if (bend[i] && d > len[i] * .8) continue;
        const m = (d - len[i] * (bend[i] ? .8 : 1)) / d * (bend[i] ? .12 : .5);
        P[p] += x * m; P[p + 1] += y * m; P[p + 2] += z * m; P[q] -= x * m; P[q + 1] -= y * m; P[q + 2] -= z * m;
      }
  }
  function keepInside(R, cz) {
      for (let o = 0; o < N * 3; o += 3) {
        let x = P[o] - cx, y = P[o + 1] - cy, z = P[o + 2] - cz; const d = Math.sqrt(x * x + y * y + z * z);
        if (d > R) { x *= R / d; y *= R / d; z *= R / d; }
        if (d > R * .7) for (const [nx_, ny_, nz, r] of sides) { const e = x * nx_ + y * ny_ + z * nz - r * R; if (e > 0) { x -= nx_ * e; y -= ny_ * e; z -= nz * e; } }
        P[o] = x + cx; P[o + 1] = y + cy; P[o + 2] = z + cz;
      }
  }
  for (let s = 1; s <= STEPS; s++) { step(s); yield; }
  return { nx, ny, flat, frames, heart };
}

// Draws the bent sheet, lit from the top left, with its shadow, and the black hole.
function painter(gl, nx, ny, page, w, h) {
  const stage = gl.canvas;
  const build = (...sources) => { const program = gl.createProgram();
    sources.forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(program, s); });
    gl.linkProgram(program); return [program, new Proxy({}, { get: (o, n) => o[n] ??= gl.getUniformLocation(program, n) })]; };
  const [program, U] = build(`#version 300 es
precision highp float; layout(location=0) in vec3 at; layout(location=1) in vec3 normal; layout(location=2) in vec2 spot;
uniform vec2 view, corner, middle; uniform float turn, born, drop, depth, pull; uniform vec2 hub; out float fall; out vec3 pos, n; out vec2 uv; out float deep;
vec3 spin(vec3 v){ vec3 k = normalize(vec3(.45,1.,.25)); return v*cos(turn) + cross(k,v)*sin(turn) + k*dot(k,v)*(1.-cos(turn)); }
void main(){
  vec3 p = spin(at - vec3(middle,depth)) * (.82+.18*born); n = spin(normal); uv = spot; deep = length(p);
  p.xy += middle + corner - view*.5; p.z += depth; pos = p;
  float D = 1700., s = D/max(200., D-p.z); vec2 q = p.xy*s; q.y += drop*(1.-pull); q -= hub;
  fall = 0.; if (pull > 0.){ // one side goes first, so it is drawn out into a spiral
    float lag = .5 + .5*cos(atan(q.y,q.x) - .9); fall = clamp(pull*1.75 - .55*lag, 0., 1.);
    float c = cos(fall*fall*5.5), t = sin(fall*fall*5.5); q = mat2(c,t,-t,c)*q*pow(1.-fall,1.6);
    q.y += q.x*-.2*fall; q.y *= 1.-.6*fall; } // flattening into the disc
  q += hub;

  gl_Position = vec4(q.x/view.x*2., -q.y/view.y*2., drop > 0. ? .999 : -p.z/4000., 1.);
}`, `#version 300 es
precision highp float; in vec3 pos, n; in vec2 uv; in float deep, fall; out vec4 o;
uniform sampler2D page; uniform vec2 size; uniform float crumpled, born, drop, radius;
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec2 facet(vec2 p){ // paper breaks into small flat faces: each one leans its own way
  vec2 i = floor(p), best = vec2(0); float m = 9.;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 g = i+vec2(x,y), h = hash2(g), d = g+h-p; float l = dot(d,d); if (l < m){ m = l; best = hash2(g+71.)-.5; } }
  return best; }
void main(){
  vec4 c = texture(page, uv); if (c.a < .5) discard;
  if (drop > 0.){ o = vec4(vec3(.031,.118,.204)*.28, .28)*born*(1.-smoothstep(0.,.5,fall)); return; }
  c.rgb /= c.a;
  if (!gl_FrontFacing) c.rgb = vec3(.93,.87,.75) + (hash2(floor(uv*size*1.25)).x-.5)*.09; // the plain back, with the same fine grain
  vec2 q = uv*size;
  vec3 N = normalize(n)*(gl_FrontFacing ? 1. : -1.), sharp = -normalize(cross(dFdx(pos),dFdy(pos))); // rounded, and creased
  N = normalize(mix(N, sharp, .55*crumpled));
  N = normalize(N + crumpled*vec3(facet(q/61.)*.42 + facet(q/23.+9.)*.36, 0.));
  vec3 L = normalize(vec3(-.42,-.62,.72));
  float light = .42 + .58*max(0., dot(N,L))/L.z;
  light *= mix(1., smoothstep(.15,1.,deep/radius), .55*crumpled*crumpled);
  vec3 lit = min(c.rgb*min(light,1.2), 1.);
  o = vec4(mix(lit, lit*vec3(1.,.45,.2)*1.1, fall*fall*.85), 1.)*born;
}`);
  // The black hole. For every dot on the screen this follows a ray of light as gravity bends it past the hole, and adds up the
  // glowing gas it passes through. That bending is why the far side of the flat disc shows as an arch over the top and under the bottom.
  // Lengths are in hole radii; the dark circle comes out 2.6 across the middle because light passing closer than that never escapes.
  const QUAD = '#version 300 es\nvoid main(){ gl_Position = vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.); }', BOX = [22, 14.5], SHADOW = 2.6;
  const [light, G] = build(QUAD, `#version 300 es
precision highp float; out vec4 o; uniform vec2 res, lo, hi; uniform float time, spread;
float hash(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 e = vec2(0,1);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x), mix(hash(i+e.xyx),hash(i+e.yyx),f.x), f.y),
             mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x), mix(hash(i+e.xyy),hash(i+e.yyy),f.x), f.y), f.z); }
const float IN = 2.75;
vec4 gas(vec3 at, vec3 ray){
  float r = length(at.xz), edge = mix(IN, 9.8, spread); if (r < IN*.93 || r > edge) return vec4(0);
  float turn = atan(at.z,at.x) + time*9./pow(r,1.5); vec2 c = vec2(cos(turn),sin(turn));
  float wave = noise(vec3(c*1.2, r*.8))*1.5;                                       // long streaks, drawn out by the spinning
  float n = noise(vec3(c*1.4, r*3.4+wave))*.5 + noise(vec3(c*2.6+7., r*10.+wave*2.))*.34 + noise(vec3(c*5.+3., r*24.))*.16;
  float u = (r-IN)/(edge-IN), body = smoothstep(-.03,.06,u)*pow(max(0.,1.-u),.95);
  float dust = smoothstep(.25,.85,u)*noise(vec3(c*7., r*6.+wave));                    // the outer edge breaks up into brown dust
  float thick = body*(.32 + 2.1*n*n)*(1.-.75*dust);
  vec3 way = normalize(vec3(at.z,0.,-at.x)); float speed = sqrt(.5/(r-1.));            // gas coming towards you is a touch brighter
  float beam = pow(1./(1.+dot(way, normalize(ray))*speed*.3), 2.);
  float heat = pow(IN/r,.95)*(.10+3.1*n*n*n+.62*n)*beam*(1.-.45*dust);
  vec3 col = mix(vec3(.40,.17,.06), vec3(1.,.62,.33), smoothstep(.1,.42,heat)); col = mix(col, vec3(1.,.90,.76), smoothstep(.36,.85,heat));
  col *= .10 + heat*1.5;
  float a = clamp(thick*2.1,0.,.98); return vec4(col*a, a); }
void main(){
  vec2 p = mix(lo, hi, gl_FragCoord.xy/res); p = mat2(${Math.cos(LEAN)},${-Math.sin(LEAN)},${Math.sin(LEAN)},${Math.cos(LEAN)})*p;
  float b = length(p), lift = .11; vec3 up = vec3(0.,cos(lift),-sin(lift)), ahead = -vec3(0.,sin(lift),cos(lift));
  vec3 at = -ahead*15. + vec3(1,0,0)*p.x + up*p.y, ray = ahead, x = cross(at,ray); float spin = dot(x,x); vec4 sum = vec4(0); bool gone = false; int passes = 0;
  for (int i=0;i<120;i++){
    float r = length(at); if (r < 1.02){ gone = true; break; } if (r > 15.5 && dot(at,ray) > 0.) break;
    float dt = clamp((r-.6)*.11, .04, 1.1); ray -= 1.5*spin*at/pow(r,5.)*dt; vec3 next = at + ray*dt;
    if (at.y*next.y < 0. && ++passes < 3){ sum += (1.-sum.a)*gas(mix(at,next,at.y/(at.y-next.y)), ray); if (sum.a > .985) break; }
    at = next; }
  if (b > 12.) sum = vec4(0);
  float ring = exp(-abs(b-2.63)/.03)*.79*smoothstep(0.,.3,spread); // the thin circle of light that has gone right round
  if (gone) sum.a = 1.; else sum += (1.-sum.a)*vec4(1.,.86,.7,.6)*ring;
  o = vec4(1.-exp(-sum.rgb*1.3), sum.a);
}`);
  // Around it: first the dark closes in and drags the blue down with it, then the picture of the hole is laid on top, with a glow.
  const [space, S] = build(QUAD, `#version 300 es
precision highp float; out vec4 o; uniform vec2 view, hub, lo, hi; uniform float gone, night, scale, hole, dawn, near; uniform bool top; uniform sampler2D page;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float stars(vec2 p){ vec2 i = floor(p), f = fract(p)-.5; float h = hash(i); if (h < .955) return 0.; vec2 off = vec2(hash(i+7.),hash(i+13.))-.5; return exp(-dot(f-off*.6,f-off*.6)*330.)*(h-.95)*20.; }
void main(){
  vec2 q = gl_FragCoord.xy/scale - view*.5 - hub; float r = length(q);
  if (top){
    vec2 p = q/hole*${SHADOW}; vec4 c = vec4(0);
    if (hole > .5){ vec2 at = (p-lo)/(hi-lo), e = smoothstep(vec2(${BOX})*.5, vec2(${BOX})*.2, abs(p)); vec4 sharp = texture(page, at); float in_ = step(abs(at.x-.5),.5)*step(abs(at.y-.5),.5);
      c = sharp*in_; vec3 glow = vec3(0); for (int i=2;i<8;i++) glow += textureLod(page, clamp(at,0.,1.), float(i)).rgb*.115;
      c.rgb += glow*e.x*e.y*vec3(1.,.9,.8)*(1.-near); } // the haze of light around it
    o = mix(c, vec4(.043,.133,.212,1.), dawn); return; } // ends as the Projects page's own background
  float pull = hole*hole*1.7/max(r*r,1.); vec2 behind = q*(1.-pull); // light from behind is bent round the hole
  float bent = length(behind), a = atan(q.y,q.x);
  float left = length(view)*1.1*pow(1.-gone,1.7)+.001, arm = a*2. + log(bent+1.)*3.4 + gone*9.;
  float wisp = .5+.5*sin(arm) + .35*sin(a*5. + log(bent+1.)*8. + gone*16.);
  float dark = smoothstep(left*.25, left, bent*(.7+.5*wisp)) * smoothstep(0.,.12,gone);
  dark = max(dark, smoothstep(.8,1.,gone));
  vec3 sky = mix(vec3(.043,.133,.212), vec3(.006,.013,.022), night);
  sky += night*(vec3(.8,.88,1.)*(stars(behind/46.+3.)+.6*stars(behind/23.+31.)));
  o = vec4(sky*dark, dark);
}`);
  const picture = gl.createTexture(), lens = gl.createFramebuffer(); let size = [0, 0], quality = 1, before = 0, slow = 0;
  gl.useProgram(program);
  const N = nx * ny, normals = new Float32Array(N * 3), spots = new Float32Array(N * 2), tri = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i; spots[o * 2] = i / (nx - 1); spots[o * 2 + 1] = j / (ny - 1);
    if (i < nx - 1 && j < ny - 1) (i + j) % 2 ? tri.push(o, o + nx, o + 1, o + 1, o + nx, o + nx + 1) : tri.push(o, o + nx, o + nx + 1, o, o + nx + 1, o + 1); }
  const buffer = (slot, n, data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, n, gl.FLOAT, false, 0, 0); return b; };
  const where = buffer(0, 3), lean = buffer(1, 3); buffer(2, 2, spots);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return (P, s) => {
    const vw = innerWidth, vh = innerHeight, scale = Math.min(2, devicePixelRatio || 1), W = Math.round(vw * scale), H = Math.round(vh * scale);
    if (stage.width !== W || stage.height !== H) { stage.width = W; stage.height = H; }
    for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++, o += 3) {
      const l = i ? o - 3 : o, r = i < nx - 1 ? o + 3 : o, t = j ? o - nx * 3 : o, b = j < ny - 1 ? o + nx * 3 : o;
      const ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[b] - P[t], by = P[b + 1] - P[t + 1], bz = P[b + 2] - P[t + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, d = Math.sqrt(x * x + y * y + z * z) || 1;
      normals[o] = x / d; normals[o + 1] = y / d; normals[o + 2] = z / d;
    }
    const it = s.hole;
    const flat2d = (prog, blend) => { gl.useProgram(prog); gl.disable(gl.DEPTH_TEST); blend ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); };
    let lo, hi;
    const veil = top => { flat2d(space, true); gl.uniform2f(S.view, vw, vh); gl.uniform2f(S.hub, it.hub[0], -it.hub[1]); gl.uniform2f(S.lo, ...lo); gl.uniform2f(S.hi, ...hi); gl.uniform1f(S.scale, scale); gl.uniform1f(S.hole, it.radius);
      gl.uniform1i(S.top, top); gl.uniform1i(S.page, 1); gl.uniform1f(S.gone, it.gone); gl.uniform1f(S.night, it.night); gl.uniform1f(S.dawn, it.dawn); gl.uniform1f(S.near, ease(4, 9, it.radius / it.full));
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.useProgram(program); };
    if (it) { // the hole is drawn smaller, off screen, then enlarged; slower computers get a smaller one. Only the part on the screen (lo to hi) is worked out.
      const t = performance.now(); if (before && t - before > 26 && ++slow > 4) { quality = Math.max(.4, quality * .7); slow = 0; } before = t;
      const unit = Math.max(it.radius, .01) / SHADOW, edge = (sign, i) => sign * Math.min(BOX[i] / 2, Math.max(.5, ((i ? vh : vw) / 2 - sign * (i ? -it.hub[1] : it.hub[0])) / unit));
      lo = [edge(-1, 0), edge(-1, 1)]; hi = [edge(1, 0), edge(1, 1)];
      const wide = Math.min(1200, it.full / SHADOW * BOX[0] * Math.min(1.7, scale)) * quality, to = [Math.round(wide), Math.round(wide * BOX[1] / BOX[0])];
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, picture); gl.bindFramebuffer(gl.FRAMEBUFFER, lens);
      if (to[0] !== size[0]) { size = to; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ...to, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0); }
      flat2d(light, false); gl.viewport(0, 0, ...to); gl.uniform2f(G.res, ...to); gl.uniform2f(G.lo, ...lo); gl.uniform2f(G.hi, ...hi); gl.uniform1f(G.time, it.t); gl.uniform1f(G.spread, it.spread);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST); gl.useProgram(program);
    }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, where); gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, lean); gl.bufferData(gl.ARRAY_BUFFER, normals, gl.DYNAMIC_DRAW);
    if (it) veil(false);
    gl.uniform2f(U.view, vw, vh); gl.uniform2f(U.corner, s.x, s.y); gl.uniform2f(U.middle, ...s.middle); gl.uniform2f(U.size, w, h);
    gl.uniform1f(U.turn, s.turn); gl.uniform1f(U.born, s.born); gl.uniform1f(U.crumpled, s.crumpled); gl.uniform1f(U.radius, s.radius); gl.uniform1f(U.depth, s.depth); gl.uniform1f(U.pull, it ? it.fall : 0); gl.uniform2f(U.hub, ...(it ? it.hub : [0, 0]));
    gl.uniform1f(U.drop, 5 + 13 * s.crumpled); gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(U.drop, 0); gl.drawElements(gl.TRIANGLES, tri.length, gl.UNSIGNED_SHORT, 0);
    if (it) veil(true);
  };
}
})();
