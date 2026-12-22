// Hover videos and video players for the Projects pages.
(() => {
const VOLUME = .7; // for hover sound: 0 is silent, 1 is full volume
const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // visitors who asked for no movement

// A picture marked data-clip="file" plays that video in its place while the mouse is over it.
// Inside something marked data-sound, the video has its sound on and plays when the mouse is anywhere over that whole item.
// Phones have no hover, so they never download these.
const ready = go => document.readyState === 'complete' ? go() : addEventListener('load', go);
if (matchMedia('(hover: hover)').matches) ready(() => {
  for (const box of document.querySelectorAll('[data-clip]')) {
    const loud = box.closest('[data-sound]'), area = loud || box;
    if (still && !loud) continue;
    const clip = document.createElement('video');
    let over = false, fade;
    clip.playsInline = true;
    clip.muted = clip.loop = !loud;
    clip.preload = 'auto';
    clip.src = box.dataset.clip;
    clip.addEventListener('ended', () => clip.classList.remove('on'));
    box.append(clip);

    area.addEventListener('pointerenter', async e => {
      if (e.pointerType !== 'mouse') return;
      over = true;
      clearInterval(fade);
      clip.currentTime = 0;
      clip.volume = VOLUME;
      clip.muted = !loud || window.forest?.off; // the Sound button silences this too
      try {
        await clip.play().catch(e => {
          if (e.name !== 'NotAllowedError' || !over) throw e;
          // Browsers block sound until the visitor has clicked somewhere. Play silently, and turn the sound on at that first click.
          clip.muted = true;
          addEventListener('pointerup', () => { if (over) clip.muted = false; }, { once: true });
          return clip.play();
        });
        clip.classList.toggle('on', over && !still); // shown only once it is moving
      } catch {} // if it cannot play, the picture simply stays
    });
    area.addEventListener('pointerleave', () => {
      over = false;
      clip.classList.remove('on');
      clearInterval(fade);
      fade = setInterval(() => { // fade the sound with the picture, then stop
        if (clip.volume > .06) clip.volume -= .05; else { clearInterval(fade); clip.pause(); }
      }, 20);
    });
    addEventListener('pagehide', () => { over = false; clearInterval(fade); clip.classList.remove('on'); clip.pause(); });
  }
});

// Starting one video pauses the other.
const videos = [...document.querySelectorAll('video[controls]')];
for (const v of videos) v.addEventListener('play', () => videos.forEach(o => o !== v && o.pause()));
})();
