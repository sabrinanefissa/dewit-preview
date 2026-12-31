(() => {
  const stories = [...document.querySelectorAll('.encounters > section')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  function draw() {
    frame = 0;
    for (const story of stories) {
      const {top} = story.getBoundingClientRect();
      const entry = Math.min(1, Math.max(0, (top / innerHeight - .12) / .88));
      story.style.setProperty('--entry', entry.toFixed(4));
    }
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function sync() {
    for (const type of ['scroll', 'resize', 'pageshow']) {
      if (reduced.matches) window.removeEventListener(type, request);
      else window.addEventListener(type, request, {passive:true});
    }
    request();
  }
  reduced.addEventListener('change', sync);
  sync();
})();
