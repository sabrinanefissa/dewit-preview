(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches || navigator.connection?.saveData || !window.IntersectionObserver) return;
  const root = document.documentElement;
  const hero = document.querySelector('.hc-hero');
  const photos = [...document.querySelectorAll('.hc-mount')];
  const quote = document.querySelector('.hc-quote__q');
  const words = [];
  quote?.querySelectorAll('.hc-quote__l').forEach(line => {
    line.replaceChildren(...line.textContent.split(/(\s+)/).map(part => {
      if (!part.trim()) return part;
      const word = document.createElement('span');
      word.textContent = part;
      words.push(word);
      return word;
    }));
  });
  const observer = new IntersectionObserver(entries => entries.forEach(({target,isIntersecting}) => {
    if (!isIntersecting) return;
    target.classList.remove('hc-wait');
    observer.unobserve(target);
  }));
  document.querySelectorAll('[data-rv]:not(.hc-mount,.hc-quote__l)').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('hc-rise','hc-wait');
    observer.observe(el);
  });
  root.classList.add('hc-motion');
  // Start the sequence when the curved rows have come into view.
  // A jump straight to the audience should still play the entrance.
  const house = document.querySelector('.hc-house');
  const clamp = p => Math.min(1,Math.max(0,p));
  let frame, previous = 0, shown = 0;
  function request(){ if (!frame) frame = requestAnimationFrame(update); }
  function update(now){
    frame = 0;
    const h = innerHeight;
    const still = reduce.matches;
    const target = still || !quote || innerWidth < 768 ? 1 : clamp((.85*h-quote.getBoundingClientRect().top)/(.4*h));
    const leave = still || !hero ? 0 : clamp(-hero.getBoundingClientRect().top/h);
    const positions = photos.map(el => still ? 1 : clamp((h-el.getBoundingClientRect().top)/(Math.min(.82*h,el.clientHeight*.85)||1)));
    if (house) {
      const rect = house.getBoundingClientRect();
      if (rect.top >= h) house.classList.remove('hc-filled');
      else if (rect.top <= h - Math.min(.55*rect.height,.62*h)) house.classList.add('hc-filled');
    }
    hero?.style.setProperty('--leave',leave);
    photos.forEach((el,i) => el.style.setProperty('--open',positions[i]));
    if (shown !== target || !previous) {
      shown += (target-shown)*(1-Math.exp(-Math.min(50,now-previous)/(800/3)));
      if (still || innerWidth < 768 || Math.abs(target-shown)<.0005) shown=target;
      words.forEach((word,i) => {
        const p=clamp(shown*((words.length-1)*.35+1)-i*.35);
        word.style.opacity=(.3+.7*p).toFixed(3);
      });
      if (shown !== target) request();
    }
    previous = now;
  }
  ['scroll','resize','load','pageshow','coverdone'].forEach(event => window.addEventListener(event,request,{passive:true}));
  reduce.addEventListener?.('change',request);
  request();
})();
