// "Your phone is linging": two rings and a spoken line on the visitor's first click, once per visit.
// Browsers block sound before a click. A first click on a link rings on the page it opens instead.
(() => {
const get = (s, k) => { try { return s.getItem(k); } catch { return null; } }, set = (s, k, v) => { try { s.setItem(k, v); } catch {} };
let muted = get(localStorage, 'muted') === '1', rung = get(sessionStorage, 'ring') === 'done', audio, timer;

function hush() {
  clearTimeout(timer); audio?.close(); audio = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
function say(words, volume) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(words); u.lang = 'en-US'; u.pitch = 1.3; u.volume = volume; speechSynthesis.speak(u);
}
function ring() {
  rung = true; set(sessionStorage, 'ring', 'done');
  const a = audio ||= new AudioContext(), t = a.currentTime + .05; a.resume();
  for (const at of [0, .9]) for (let i = 0; i < 12; i++) for (const f of [1180, 1480]) {
    const o = a.createOscillator(), g = a.createGain(), s = t + at + i * .045;
    o.type = 'triangle'; o.frequency.value = i % 2 ? f : f * 1.19;
    g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(.07, s + .005); g.gain.exponentialRampToValueAtTime(.0001, s + .09);
    o.connect(g).connect(a.destination); o.start(s); o.stop(s + .1);
  }
  say(' ', 0); // phones only allow speech later if some was started by the tap itself
  timer = setTimeout(() => say('Your phone is linging!', 1), 1650);
}

const button = document.createElement('button');
button.className = 'mute'; button.type = 'button';
const label = () => { button.textContent = muted ? 'Sound off' : 'Sound on'; button.setAttribute('aria-pressed', !muted); button.setAttribute('aria-label', 'Sound'); };
button.addEventListener('click', () => { muted = !muted; set(localStorage, 'muted', muted ? '1' : '0'); if (muted) hush(); label(); });
label(); document.body.prepend(button);

function first(e) {
  if (rung || muted || e.button > 0 || e.target.closest?.('.mute')) return;
  const link = e.target.closest?.('a');
  if (!link) return ring();
  if (link.origin === location.origin) set(sessionStorage, 'ring', 'next');
}
addEventListener('pointerup', first); addEventListener('click', first);
addEventListener('pagehide', hush);

if (!rung && !muted && get(sessionStorage, 'ring') === 'next') { // arrived from a click on another page
  const a = audio = new AudioContext();
  const go = () => { if (a.state === 'running' && !rung && !muted) ring(); };
  a.onstatechange = go; go();
}
})();
