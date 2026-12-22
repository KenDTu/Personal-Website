// Makes the drop-down code sections glide open and closed. Without this file they still work, just instantly.
(() => {
if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // respects the visitor's "reduce motion" setting
for (const box of document.querySelectorAll('details')) {
  const bar = box.querySelector('summary');
  let run, opening;
  bar.addEventListener('click', e => {
    e.preventDefault();
    const from = box.offsetHeight; // where it is now, even halfway through
    opening = run ? !opening : !box.open;
    run?.cancel();
    box.open = true;
    const full = box.offsetHeight, shut = bar.offsetHeight + box.offsetHeight - box.clientHeight, to = opening ? full : shut;
    box.classList.toggle('closing', !opening);
    const trim = opening && window.growPaper?.(); // draw the longer sheet first, so it is there as the page grows
    box.style.overflow = 'hidden';
    run = box.animate({ height: [from + 'px', to + 'px'] }, { duration: Math.min(850, 380 + Math.abs(to - from) * .15), easing: 'cubic-bezier(.35,0,.15,1)' });
    if (trim) trim();
    run.onfinish = () => { run = null; box.open = opening; box.style.overflow = ''; box.classList.remove('closing'); };
  });
}
})();
