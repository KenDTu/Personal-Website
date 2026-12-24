// The rainforest on the Projects page, and the round "Sound" button that turns it on and off.
// The rushing air of the black hole (crumple.js) turns into its rain. Everything is made here from noise and simple tones, so there is no sound file to load.
(() => {
const LEVEL = .17; // how loud: 0 is silent
const LONG = 40, BLEND = 4; // seconds before it repeats, and how long the end takes to melt into the start
let ctx, level, aside, playing = false, rest, grown, turn = 0;
const memory = { get: () => { try { return sessionStorage.sound; } catch {} }, set: v => { try { sessionStorage.sound = v; } catch {} } }; // for this visit only

function context() {
  if (!ctx) { ctx = new AudioContext(); ctx.addEventListener('statechange', paint); }
  clearTimeout(rest); ctx.resume().catch(() => {});
  return ctx;
}

// Makes the forest once, ahead of time, away from the page's own work.
function grow() { return grown ??= (async () => {
  const rate = 44100, off = new OfflineAudioContext(2, rate * (LONG + BLEND), rate), all = LONG + BLEND;
  let seed = 7; const any = (a = 1, b = 0) => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return a + (b - a) * ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const link = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
  const gain = v => { const g = off.createGain(); g.gain.value = v; return g; };
  const filter = (type, f, Q = .7) => { const n = off.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; return n; };
  const side = p => { const n = off.createStereoPanner(); n.pan.value = p; return n; };
  const make = (secs, fill) => { const b = off.createBuffer(2, rate * secs, rate); for (const c of [0, 1]) fill(b.getChannelData(c), c); return b; };
  // The air between the trees: sounds sent through this seem further away
  const trees = off.createConvolver(), wet = gain(.5); trees.buffer = make(.8, d => { let low = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; low += ((Math.random() * 2 - 1) - low) * (.7 - .55 * t); d[i] = low * (1 - t) ** 3.2; } });
  link(trees, wet, off.destination);

  // 1. Rain on leaves high above: a soft hiss that comes and goes, and a gentle wash behind it
  const hiss = make(9, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  const rain = (chain, loud, swing) => { const n = off.createBufferSource(), g = gain(loud); n.buffer = hiss; n.loop = true; n.start(0, any(0, 8));
    for (let t = 0; t < all; t += 5) g.gain.setTargetAtTime(loud * any(1 - swing, 1 + swing), t, 2); link(n, ...chain, g, off.destination); };
  rain([filter('highpass', 700), filter('lowpass', 2600, .4)], .021, .35);
  rain([filter('highpass', 260), filter('lowpass', 900)], .017, .3);
  // 2. Drops: hundreds of small taps on leaves, and a small stream bubbling along
  const drops = make(all, (d, c) => { for (let n = 0; n < all * 32; n++) { const at = Math.floor(any(0, d.length - 4000)), loud = .012 + .075 * any() ** 5, dull = any(.12, .6), len = any(150, 900); let low = 0;
    for (let i = 0; i < len * 4; i++) { low += ((Math.random() * 2 - 1) - low) * dull; d[at + i] += low * loud * Math.exp(-i / len * 1.6) * Math.min(1, i / 12); } }
    for (let n = 0; n < all * 16; n++) { const at = Math.floor(any(0, d.length - 6000)), f = any(520, 1500), loud = .004 + .02 * any() ** 3, len = rate * any(.012, .035); let turn = 0; // one bubble: a tiny note that rises
      for (let i = 0; i < len * 4 && i < 6000; i++) { turn += f * (1 + .22 * i / len / 4) / rate * 2 * Math.PI; d[at + i] += Math.sin(turn) * loud * Math.exp(-i / len * 1.3) * Math.min(1, i / 60); } } });
  const tap = off.createBufferSource(); tap.buffer = drops; link(tap, filter('highpass', 500), off.destination); link(tap, gain(.15), trees); tap.start();
  // Anything that sings: path is [seconds from the start, pitch, loudness]. far: 0 is close by, 1 is deep in the forest. Kept short, light and high:
  // low notes, long slides and big echoes are what make a forest sound eerie
  const sing = (at, path, { pan = 0, far = .6, loud = .1 } = {}) => {
    const o = off.createOscillator(), g = gain(0), p = side(pan), last = path.at(-1)[0];
    if (at + last > all) return;
    o.frequency.setValueAtTime(path[0][1], at); g.gain.setValueAtTime(0, at);
    for (const [t, f, a] of path) { if (t) o.frequency.linearRampToValueAtTime(f, at + t); g.gain.linearRampToValueAtTime(a * loud, at + t + .004); }
    g.gain.linearRampToValueAtTime(0, at + last + .03);
    link(o, g, p, gain((1 - far) * .7), off.destination); link(p, gain(.25 + far * .5), trees); o.start(at); o.stop(at + last + .05); };
  const often = (from, gap, go) => { for (let t = from; t < all; t += any(gap[0], gap[1])) go(t); };
  // 3. Insects: a faint, airy shimmer rather than a ringing note
  for (const [f, pan] of [[5200, -.6], [6100, .6]]) { const n = off.createBufferSource(), g = gain(.012); n.buffer = hiss; n.loop = true; n.start(0, any(0, 8));
    for (let t = 0; t < all; t += 4) g.gain.setTargetAtTime(any(.003, .013), t, 1.5); link(n, filter('bandpass', f, 9), g, side(pan), off.destination); }
  // 4. Small songbirds. Each has its own short tune and place in the trees, and sings it once or twice, as real ones do
  const tune = (t, notes, o) => { let d = 0; for (const [f, secs, gap] of notes) { sing(t + d, [[0, f * .97, 0], [secs * .3, f * 1.03, 1], [secs * .75, f, .7], [secs, f * .96, 0]], o); d += secs + gap; } return d; };
  const birds = [
    [[[2640, .11, .05], [3300, .11, .05], [2970, .16, .05]], { pan: -.55, far: .5, loud: .078 }],                                   // three soft whistles
    [[[3500, .06, .05], [4100, .06, .04], [3500, .06, .05], [4400, .08, .04], [3900, .1, .05]], { pan: .6, far: .45, loud: .058 }], // a cheerful warble
    [Array.from({ length: 7 }, () => [3700, .045, .035]), { pan: .15, far: .6, loud: .05 }],                                       // a light trill
    [[[4300, .07, .11], [4300, .07, .11]], { pan: -.2, far: .4, loud: .05 }],                                                     // two chirps
  ];
  let n = 0; often(1.4, [1.9, 4.2], t => { const [notes, o] = birds[n++ * 3 % 4]; const d = tune(t, notes, o); if (any() < .4) tune(t + d + .3, notes, o); });

  const long = await new Promise((done, fail) => { off.oncomplete = e => done(e.renderedBuffer); off.startRendering()?.catch?.(fail); });
  const loop = off.createBuffer(2, rate * LONG, rate), edge = rate * BLEND; // melt the end into the start, so it can go round for ever
  for (const c of [0, 1]) { const from = long.getChannelData(c), to = loop.getChannelData(c); to.set(from.subarray(0, to.length));
    for (let i = 0; i < edge; i++) { const x = i / edge * Math.PI / 2; to[i] = from[i] * Math.sin(x) + from[to.length + i] * Math.cos(x); } }
  return loop;
})(); }

async function start({ at = 0, rise = 1.8 } = {}) {
  const mine = ++turn; playing = true; paint();
  let sound; try { sound = await grow(); } catch (e) { console.warn(e); playing = false; return paint(); }
  if (mine !== turn) return; // turned off, or started again, while it was being made
  if (!level) {
    level = ctx.createGain(); level.gain.value = 0; aside = ctx.createGain(); level.connect(aside).connect(ctx.destination);
    const n = ctx.createBufferSource(); n.buffer = sound; n.loop = true; n.connect(level); n.start();
  }
  level.gain.cancelScheduledValues(ctx.currentTime); level.gain.setTargetAtTime(LEVEL, Math.max(at, ctx.currentTime), rise / 3);
}
function stop(fade = .15) {
  if (!playing) return;
  playing = false; turn++; level?.gain.cancelScheduledValues(ctx.currentTime); level?.gain.setTargetAtTime(0, ctx.currentTime, fade); paint();
  clearTimeout(rest); rest = setTimeout(() => ctx.suspend(), fade * 7000);
}
const on = () => playing && ctx.state === 'running';
function paint() { const b = document.querySelector('.sound'); if (!b || !window.AudioContext) return;
  b.hidden = false; b.setAttribute('aria-checked', on()); b.querySelector('span').textContent = on() ? 'Sound on' : 'Sound off'; }
// Bringing in another page without leaving this one, so that the sound never breaks: used by crumple.js and tv.js.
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
function swap(body, name, tint, top) {
  document.documentElement.replaceChild(body, document.body); document.title = name; document.querySelector('meta[name=theme-color]').content = tint; scrollTo(0, top); forest.here = location.pathname;
}
window.forest = { context, grow, start, stop, idle: () => { clearTimeout(rest); if (!playing) rest = setTimeout(() => ctx?.suspend(), 600); }, paint, get off() { return memory.get() === 'off'; }, keep: () => memory.set('on'), here: location.pathname, restore: null, leave: null, fetchPage, swap };

document.addEventListener('click', e => {
  if (e.target.closest?.('.sound')) { if (on()) { memory.set('off'); stop(); } else { memory.set('on'); context(); start(); } return; }
  const link = e.target.closest?.('a[href]'); // leaving: fade instead of a hard cut
  if (playing && link && !link.target && !link.getAttribute('href').startsWith('#') && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) level?.gain.setTargetAtTime(0, ctx.currentTime, .04);
});
// Step aside while a video with sound is playing, such as Für Elise.
for (const n of ['play', 'pause', 'ended', 'volumechange', 'emptied']) addEventListener(n, () => aside?.gain.setTargetAtTime([...document.querySelectorAll('video')].some(v => !v.paused && !v.muted) ? 0 : 1, ctx.currentTime, .15), true);
// Quiet while the visitor is in another tab or app.
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : playing && ctx.resume().catch(() => {}); });
addEventListener('pagehide', () => ctx?.suspend());
addEventListener('pageshow', e => { if (e.persisted && playing) { context(); start(); } });
// The black hole brings the Projects in without loading a new page, so that the sound never breaks. This keeps the Back button right.
addEventListener('popstate', () => {
  if (location.pathname === forest.here) return;
  if (forest.restore && location.pathname === '/') return forest.leave ? forest.leave() : forest.restore();
  try { sessionStorage.back = 1; } catch {}
  location.reload();
});

paint();
if (document.querySelector('.sound')) addEventListener('load', () => setTimeout(() => grow().catch(() => {}), 1200)); // ready before the button is pressed
// Coming back to the Projects with the sound left on: carry on, if the browser allows it before a click.
if (document.querySelector('.sound') && memory.get() === 'on' && window.AudioContext) {
  context(); start();
  setTimeout(() => { if (ctx.state !== 'running') { playing = false; ctx.suspend(); paint(); } }, 500);
}
})();
