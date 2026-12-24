// Projects page: going Home switches the page off like an old television. The screen sweeps in towards the middle, snaps to a bright line,
// shrinks to a dot, blips, and goes dark. Out of the dark comes the home page as a ball of paper, which opens out (crumple.js).
// Works for the Home link and the browser's Back button. Visitors who ask for less motion, or open Home in a new tab, get a normal link.
(() => {
// Seconds from the click: the sweep ends and the picture snaps flat, it is a line, the line is a dot, the blip has faded, the home page may come.
const SNAP = .6, LINE = .8, DOT = 1, FADED = 1.42, GO = 1.55;
const SMALL = .66, WIDE = .84;  // how far the sweep shrinks the page, and how wide the line is: 1 is the whole screen
const VOLUME = .08;             // 0 is silent, 1 is full volume
const DARK = '#03080d';
const root = document.documentElement, body = document.body;
if (!window.forest?.swap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const part = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a))), mix = (a, b, x) => a + (b - a) * x;
let going = false, page;
const fetchHome = () => page ??= forest.fetchPage('/').then(p => { // the scripts too, so they are ready when it is dark
  for (const s of p?.scripts || []) if (s.src) { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = s.src; document.head.append(l); }
  return p; });

function off() {
  if (going) return; going = true;
  if (!forest.restore) fetchHome(); // came straight to this page, so the home page is not here yet
  const vw = root.clientWidth, vh = innerHeight, y = scrollY, k = Math.min(2, devicePixelRatio || 1), below = Math.max(0, body.offsetHeight - y - vh);
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = vw * k; cv.height = vh * k; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:20;transition:opacity .55s';
  root.append(cv); root.style.background = DARK; // outside the page, so it stays while the page is swapped
  body.style.transformOrigin = `${vw / 2}px ${y + vh / 2}px`; body.style.willChange = 'transform'; body.style.pointerEvents = 'none';
  let hush; try { if (!forest.off) hush = sound(forest.context()); } catch (e) { console.warn(e); } // no sound is no problem
  const still = e => e.preventDefault(), rush = () => { hurry = 4; hush?.(); }; // another tap or key press skips ahead
  for (const n of ['wheel', 'touchmove']) addEventListener(n, still, { passive: false });
  const timer = setTimeout(() => { for (const n of ['pointerdown', 'keydown']) addEventListener(n, rush); }, 300);
  const tidy = () => { clearTimeout(timer); for (const n of ['wheel', 'touchmove']) removeEventListener(n, still); for (const n of ['pointerdown', 'keydown']) removeEventListener(n, rush);
    removeEventListener('pagehide', undo); root.style.background = ''; body.removeAttribute('style'); };
  const undo = () => { tidy(); cv.remove(); going = false; }; // so the Back button finds the page as it was
  addEventListener('pagehide', undo);

  let clock = 0, last, hurry = 1;
  requestAnimationFrame(function tick(t) {
    clock += Math.min(.05, (t - (last ?? t)) / 1000) * hurry; last = t;
    draw(clock);
    if (clock < GO) return requestAnimationFrame(tick);
    home();
  });

  function draw(t) {
    const sweep = part(0, SNAP, t) ** 2.4, snap = part(SNAP, LINE, t) ** 1.6, pinch = part(LINE, DOT, t), fade = part(DOT, FADED, t);
    const sx = mix(mix(1, SMALL, sweep), WIDE, snap) * (1 - pinch ** 1.5), sy = mix(1, SMALL, sweep) * (1 - snap), round = 34 * Math.min(1, sweep * 2.5);
    const w = Math.max(sx * vw, 3), h = Math.max(sy * vh, 3), left = (vw - w) / 2, top = (vh - h) / 2, r = Math.min(round, h / 2);
    const screen = () => { c.beginPath(); c.roundRect ? c.roundRect(left, top, w, h, r) : c.rect(left, top, w, h); };
    if (snap < 1) { body.style.transform = `scale(${sx},${sy})`; body.style.clipPath = `inset(${y}px 0 ${below}px 0 round ${r / sx}px / ${r / sy}px)`; }
    else body.style.visibility = 'hidden';
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, vw, vh); c.globalAlpha = 1; c.shadowBlur = 0;
    if (snap < 1) { // the page with fine lines across it, like a screen, getting brighter as it is squeezed
      c.save(); screen(); c.clip();
      c.fillStyle = `rgba(2,8,14,${.3 * Math.min(1, sweep * 3)})`; for (let i = top; i < top + h; i += 4) c.fillRect(left, i, w, 1.6);
      c.fillStyle = `rgba(226,240,255,${.1 * sweep + .9 * snap ** 1.5})`; c.fillRect(left, top, w, h); c.restore();
    }
    const glow = snap ** 2 * (1 - fade); if (glow < .01) return;
    c.globalAlpha = glow; c.fillStyle = '#fff'; c.shadowColor = '#8cc4ff';
    if (pinch < 1) for (const blur of [46, 16]) { c.shadowBlur = blur * k; screen(); c.fill(); }
    if (pinch > .7) { // the blip: the dot flares once, then dies away
      const flare = part(.7, 1, pinch) * (fade < .18 ? .55 + .45 * fade / .18 : (1 - part(.18, 1, fade)) ** 2), size = 14 + 96 * flare; c.shadowBlur = 0; c.globalAlpha = flare;
      const spot = (rx, ry, stops) => { c.save(); c.translate(vw / 2, vh / 2); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); stops.forEach(([at, colour]) => g.addColorStop(at, colour)); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore(); };
      spot(size, size, [[0, '#fff'], [.09, '#fff'], [.2, 'rgba(170,212,255,.6)'], [.5, 'rgba(90,150,230,.16)'], [1, 'rgba(60,120,210,0)']]);
      spot(size * 2.6, 5, [[0, '#fff'], [.4, 'rgba(170,212,255,.5)'], [1, 'rgba(90,150,230,0)']]);
    }
  }

  async function home() {
    const found = forest.restore || await Promise.race([fetchHome(), new Promise(r => setTimeout(r, 4000))]);
    if (!going) return;
    if (!found) { location.href = '/'; return; } // could not fetch it: open it the normal way
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.shadowBlur = 0; c.fillStyle = DARK; c.fillRect(0, 0, cv.width, cv.height); // stays dark until the ball is ready
    const light = () => { clearTimeout(late); removeEventListener('unfold', light); cv.style.pointerEvents = 'none'; cv.style.opacity = 0; setTimeout(() => cv.remove(), 600); };
    const late = setTimeout(() => { if (!window.unfolding) root.classList.remove('folded'); light(); }, 4000); // never leave the page hidden
    addEventListener('unfold', light); // sent by crumple.js
    if (location.pathname !== '/') history.pushState(null, '', '/'); // the Back button has done this already
    tidy(); root.classList.add('folded'); forest.leave = null;
    if (forest.restore) return forest.restore(true);
    forest.stop(); forest.swap(found.body, found.title, found.colour, 0);
    for (const old of found.scripts) { // scripts in a fetched page do not run until they are made again
      if (!old.src || old.src.includes('/forest.js')) continue; // already here
      const s = document.createElement('script'); s.async = false; s.src = old.src; document.body.append(s);
    }
  }
}

// The sound of an old television being switched off, in step with the picture: air drawn in as the page shrinks, the heavy clunk of the switch as it
// snaps flat, the electric whine falling away as the line shrinks, a blip for the dot, then a few ticks of static as the glass cools.
function sound(ctx) {
  const t = ctx.currentTime + .02, out = ctx.createGain(), soft = ctx.createWaveShaper(); out.gain.value = VOLUME;
  soft.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5)); soft.connect(out).connect(ctx.destination); // rounds off the loudest peaks
  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const shape = (...points) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, 0); for (const [at, v] of points) g.gain.linearRampToValueAtTime(v, t + at); return g; }; // points: [second, loudness]
  const noise = (from, to, type, f1, f2, Q, g) => { const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); n.buffer = hiss; n.loop = true; f.type = type; f.Q.value = Q;
    f.frequency.setValueAtTime(f1, t + from); f.frequency.exponentialRampToValueAtTime(f2, t + to); n.connect(f).connect(g).connect(soft); n.start(t + from, Math.random() * .5); n.stop(t + to); };
  const note = (from, to, type, f1, f2, g) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t + from); o.frequency.exponentialRampToValueAtTime(f2, t + to); o.connect(g).connect(soft); o.start(t + from); o.stop(t + to); };
  // The sweep
  noise(0, SNAP + .06, 'bandpass', 240, 2400, 1.1, shape([0, 0], [SNAP * .25, .3], [SNAP * .6, .5], [SNAP - .02, 1.1], [SNAP + .06, 0]));
  // The switch: a hard click, a knock from the wooden case, and a low thump that phones too small for it still catch through the knock
  noise(SNAP, SNAP + .03, 'highpass', 2600, 2200, .7, shape([SNAP, 0], [SNAP + .001, 1.1], [SNAP + .03, 0]));
  noise(SNAP, SNAP + .12, 'bandpass', 420, 260, 3, shape([SNAP, 0], [SNAP + .003, 2.4], [SNAP + .12, 0]));
  note(SNAP, SNAP + .24, 'sine', 170, 48, shape([SNAP, 0], [SNAP + .006, 1.2], [SNAP + .09, .5], [SNAP + .24, 0]));
  // The picture collapsing: a whine that falls away, a thinner one just above it, and the crackle around them
  note(SNAP + .01, DOT + .06, 'sawtooth', 3400, 70, shape([SNAP + .01, 0], [SNAP + .03, .2], [LINE, .15], [DOT + .06, 0]));
  note(SNAP + .01, DOT + .02, 'sine', 7800, 240, shape([SNAP + .01, 0], [SNAP + .04, .3], [LINE, .24], [DOT + .02, 0]));
  noise(SNAP + .01, DOT, 'bandpass', 6800, 900, 1.4, shape([SNAP + .01, 0], [SNAP + .03, .8], [LINE, .35], [DOT, 0]));
  // The dot
  note(DOT + .02, DOT + .2, 'sine', 1500, 520, shape([DOT + .02, 0], [DOT + .03, .5], [DOT + .08, .28], [DOT + .2, 0]));
  // The glass cooling: ticks that come further and further apart
  for (const [n, at] of [.16, .21, .27, .35, .45, .57].entries()) noise(DOT + at, DOT + at + .012, 'highpass', 3800, 3200, .8, shape([DOT + at, 0], [DOT + at + .001, .6 - n * .08], [DOT + at + .012, 0]));
  return () => out.gain.setTargetAtTime(0, ctx.currentTime, .04);
}

for (const link of body.querySelectorAll('a[href="/"]')) {
  for (const n of ['pointerenter', 'focus']) link.addEventListener(n, () => forest.restore || fetchHome(), { once: true }); // a head start
  link.addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opening in a new tab stays normal
    e.preventDefault(); off();
  });
}
forest.leave = off; // used by the Back button, see the end of forest.js
})();
