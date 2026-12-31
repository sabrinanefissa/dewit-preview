(() => {
  const opening = document.querySelector(".home-opening");
  if (!opening) return;

  const stage = opening.querySelector(".home-opening__stage");
  const film = opening.querySelector(".home-film");
  const cover = opening.querySelector(".home-cover");
  const video = film.querySelector("video");
  const toggle = film.querySelector("button");
  const controls=film.querySelector(".film-controls");
  const sound=controls.querySelector(".film-sound");
  const nameLine=cover.querySelector(".home-cover__name");
  const details=cover.querySelector(".home-cover__actions");
  const reel = cover.querySelector("[data-video]");
  const nav = document.querySelector("#nav");
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 900px) and (min-height: 641px)");
  const filmFrame=film.querySelector(".film-frame");
  let userPaused = false;
  let filmVisible = true;
  let frame;

  function introduce() {
    if (!reduced.matches) opening.classList.add("is-introduced");
  }

  if (root.classList.contains("has-cover")) {
    window.addEventListener("coverdone", introduce, { once: true });
  } else {
    introduce();
  }

  function playFilm() {
    if (reduced.matches || userPaused || !filmVisible) return;
    if (!video.hasAttribute("src")) {
      const small = matchMedia("(max-width: 767px)").matches;
      const webm = video.canPlayType('video/webm; codecs="vp9"');
      video.src = small ? video.dataset.small : webm ? video.dataset.webm : video.dataset.mp4;
    }
    video.play().catch(() => {});
  }

  video.addEventListener("playing", () => {
    video.classList.add("has-played");
    controls.hidden = false;
  });

  let excerpt=false;
  let original;
  function updateButtons(){
    toggle.toggleAttribute("data-paused",userPaused);
    toggle.setAttribute("aria-label",userPaused?"Play background video":"Pause background video");
    sound.toggleAttribute("data-audible",!video.muted);
    sound.setAttribute("aria-label",video.muted?"Play with sound":"Mute background video");
  }
  function restoreLoop(){
    if(!excerpt)return;
    excerpt=false;
    video.muted=true;
    video.loop=true;
    video.src=original;
    updateButtons();
    playFilm();
  }
  video.addEventListener("ended",restoreLoop);
  video.addEventListener("error",restoreLoop);
  sound.addEventListener("click",()=>{
    if(!video.muted){
      video.muted=true;
    }else{
      if(!excerpt){
        original=video.src;
        excerpt=true;
        video.loop=false;
        video.src=matchMedia("(max-width:767px)").matches?
          "assets/video/hero-speech-small.mp4":"assets/video/hero-speech.mp4";
      }
      video.muted=false;
      userPaused=false;
      video.play().catch(()=>{if(!userPaused && filmVisible) restoreLoop()});
    }
    updateButtons();
  });
  toggle.addEventListener("click",()=>{
    userPaused=!userPaused;
    if(userPaused) video.pause();
    else playFilm();
    updateButtons();
  });
  document.addEventListener("play",e=>{
    if(e.target!==video && e.target.tagName==="VIDEO" && !e.target.muted){
      video.muted=true;
      updateButtons();
    }
  },true);
  function align(){
    const useActions=wide.matches && details.offsetLeft+details.offsetWidth+100<cover.clientWidth-nameLine.offsetLeft;
    const row=useActions?details:nameLine;
    const center=row.getBoundingClientRect().top+row.offsetHeight/2-film.getBoundingClientRect().top;
    const end=cover.inert;
    controls.style.setProperty("--controls-y",(end?filmFrame.offsetTop+filmFrame.offsetHeight-Math.min(38,filmFrame.offsetHeight*.2):Math.min(film.clientHeight-24,center))+"px");
    controls.style.setProperty("--controls-x",(end?Math.min(14,filmFrame.offsetWidth*.04):Math.max(0,nameLine.offsetLeft-11-(stage.clientWidth-film.clientWidth)/2))+"px");
  }
  new ResizeObserver(align).observe(cover);
  document.fonts.ready.then(align);
  window.addEventListener("coverdone",align);
  video.addEventListener("playing",align);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      filmVisible = entry.isIntersecting;
      if (filmVisible) playFilm();
      else {video.pause();video.muted=true;updateButtons();}
    }).observe(filmFrame);
  } else {
    playFilm();
  }

  reel.addEventListener("click", (event) => {
    if (window.dwMainOk && document.querySelector(".lb__frame")) event.preventDefault();
  });

  const clamp = (value) => Math.max(0, Math.min(1, value));

  const testimony = document.querySelector(".home-testimony");
  const canvas=stage.querySelector(".number-window");
  const ctx=canvas.getContext("2d");
  const slot=stage.querySelector(".home-proof__lead strong");
  const smooth=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
  const mix=(a,b,p)=>a+(b-a)*p;
  const display=getComputedStyle(slot).fontFamily;
  const channels=film.querySelectorAll('#film-shadows feComponentTransfer > *');
  let lastLight=-1;
  let lastPaint="",shown=0,previous=0;
  function draw(now) {
    frame=undefined;
    nav?.classList.toggle("home-nav--film",testimony.getBoundingClientRect().bottom>nav.offsetHeight);
    if(reduced.matches||!opening.classList.contains('is-scroll'))return;
    const box=stage.getBoundingClientRect();
    const w=stage.clientWidth,h=stage.clientHeight;
    const target=clamp(-opening.getBoundingClientRect().top/Math.max(1,opening.offsetHeight-h));
    // A scroll after idle starts with one frame, not the entire idle interval.
    const dt=now-previous>48 ? 16.67 : Math.min(32,now-previous);
    previous=now;
    if((!shown && target===1) || box.bottom<=0 || Math.abs(target-shown)<.00035) shown=target;
    else {
      const delta=(target-shown)*(1-Math.exp(-dt/78));
      const limit=dt/650;
      shown+=Math.min(limit,Math.max(-limit,delta));
    }
    if(shown!==target)queueDraw();
    const p=shown;
    const clear=smooth(p,.01,.18), aperture=smooth(p,.105,.32);
    const settle=smooth(p,.455,.63), scene=smooth(p,.455,.705);
    const set=(key,value)=>stage.style.setProperty('--'+key,value);
    set('cover-opacity',1-clear);
    set('recede',1-.16*clear);
    set('film-shade',1-clear);
    set('window-phase',smooth(p,.27,.38)*(1-smooth(p,.46,.53)));
    const light=smooth(p,.16,.32)*(1-smooth(p,.51,.68));
    set('lift-film',smooth(p,.24,.35)*(1-smooth(p,.48,.66)));
    set('light',light);
    if(light!==lastLight){
      lastLight=light;
      film.classList.toggle('is-framed',light>0);
      channels.forEach(channel=>{
        channel.setAttribute('amplitude',1-.21*light);
        channel.setAttribute('exponent',1-.43*light);
        channel.setAttribute('offset',.18*light);
      });
    }
    set('evidence',smooth(p,.55,.64));
    set('copy-in',smooth(p,.665,.76));
    set('scene',scene);
    set('talks',smooth(p,.7,.81));
    set('years',smooth(p,.755,.86));
    set('control-alpha',1-smooth(p,.44,.51)+smooth(p,.665,.75));
    cover.inert=p>=.18 && !cover.contains(document.activeElement);
    controls.inert=p>=.51 && p<.665;
    align();
    const dpr=Math.min(devicePixelRatio||1,2);
    const id=[w,h,dpr,p,document.fonts.status].join(':');
    if(lastPaint===id)return;
    lastPaint=id;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    if(!aperture)return;
    const r=slot.getBoundingClientRect();
    const label='7,000';
    ctx.font='350 200px '+display;
    if('letterSpacing' in ctx)ctx.letterSpacing='3px';
    const m=ctx.measureText(label);
    const plus=ctx.measureText('+');
    const plusScale=mix(.87,.57,settle);
    const digits=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
    const plusWidth=plus.actualBoundingBoxLeft+plus.actualBoundingBoxRight;
    const gap=mix(18,6,settle);
    const mw=digits+gap+plusWidth*plusScale;
    const mh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    const stretch=Math.min(1.52,Math.max(1,h/w*.74));
    const initial=Math.min(w*.935/(digits+18+plusWidth*.87),h*.60/(mh*stretch));
    const final=Math.min(r.width/(digits+6+plusWidth*.57),r.height/mh);
    const scale=mix(initial*Math.exp(1.05*(1-smooth(p,.085,.36))),final,settle);
    const x=mix(w/2,r.left-box.left+final*mw/2,settle);
    const y=mix(h*.47,r.top-box.top+r.height-final*mh/2,settle);
    const sy=scale*mix(stretch,1,settle);
    set('caption-top',(h*.47+initial*mh*stretch*.5+Math.min(h*.05,34))+'px');
    const plum=ctx.createLinearGradient(0,0,0,h);
    plum.addColorStop(0,'#120a1c');plum.addColorStop(.45,'#1a1026');plum.addColorStop(1,'#251630');
    ctx.save();
    ctx.fillStyle=plum;ctx.globalAlpha=aperture*(1-smooth(p,.515,.68));ctx.fillRect(0,0,w,h);
    ctx.translate(x,y);ctx.scale(scale,sy);
    const left=m.actualBoundingBoxLeft-mw/2;
    const baseline=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='destination-out';
    ctx.lineJoin="round";
    ctx.lineWidth=14*(1-settle)+.01;
    ctx.strokeText(label,left,baseline);
    ctx.fillText(label,left,baseline);
    ctx.save();
    ctx.translate(-mw/2+digits+gap,baseline-m.actualBoundingBoxAscent*mix(.5,.68,settle));
    ctx.scale(plusScale,plusScale);
    const py=(plus.actualBoundingBoxAscent-plus.actualBoundingBoxDescent)/2;
    ctx.lineWidth+=3.2*settle;
    ctx.strokeText('+',plus.actualBoundingBoxLeft,py);
    ctx.fillText('+',plus.actualBoundingBoxLeft,py);
    ctx.restore();
    // The mask fades to transparent, so paint only the glyphs over the shrinking film.
    if(settle>0){
      ctx.globalCompositeOperation="source-over";
      ctx.globalAlpha=smooth(p,.455,.575);
      ctx.fillStyle=ctx.strokeStyle='#f4ede1';
      ctx.strokeText(label,left,baseline);
      ctx.fillText(label,left,baseline);
      ctx.fillStyle=ctx.strokeStyle='#e3d6e6';
      ctx.translate(-mw/2+digits+gap,baseline-m.actualBoundingBoxAscent*mix(.5,.68,settle));
      ctx.scale(plusScale,plusScale);
      ctx.lineWidth+=3.2*settle;
      ctx.strokeText("+",plus.actualBoundingBoxLeft,py);
      ctx.shadowBlur=18*dpr;
      ctx.shadowColor="rgba(169,133,230,.65)";
      ctx.fillText("+",plus.actualBoundingBoxLeft,py);
    }
    ctx.restore();
  }
  document.fonts.ready.then(()=>{lastPaint="";queueDraw()});
  function queueDraw() {
    if (frame === undefined) frame = requestAnimationFrame(draw);
  }

  const short=matchMedia("(max-height: 527px)");
  short.addEventListener("change",syncPreferences);
  function syncPreferences() {
    opening.classList.toggle("is-scroll", !reduced.matches && !short.matches);
    if(short.matches || reduced.matches) {
      stage.removeAttribute("style");

      controls.inert=cover.inert=false;
      lastPaint="";
      lastLight=-1;
      shown=0;
      film.classList.remove("is-framed");
      align();
    }
    queueDraw();
    if (reduced.matches) {
      opening.classList.remove("is-introduced");

      video.pause();
      video.classList.remove("has-played");
      controls.hidden = true;
    } else {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        video.classList.add("has-played");
        controls.hidden = false;
      }
      playFilm();
    }
  }

  cover.addEventListener("focusout", queueDraw);
  reduced.addEventListener("change", syncPreferences);
  window.addEventListener("scroll", queueDraw, { passive: true });
  window.addEventListener("resize", queueDraw);
  syncPreferences();
})();



/* Match Keynotes E13, including its phone and reduced motion behavior. */
(() => {
 const section=document.querySelector('.home-testimony');
 const quote=section.querySelector('blockquote');
 const by=section.querySelector('figcaption');
 const phone=matchMedia('(max-width:767px)');
 const still=matchMedia('(prefers-reduced-motion:reduce)');
 const words=[];
 for(const p of quote.querySelectorAll('p')){
   const tokens=p.textContent.split(' ');
   p.replaceChildren();
   tokens.forEach((token,i)=>{
     const w=document.createElement('span');
     w.textContent=token;
     if(i) p.append(' ');
     p.append(w);
     words.push(w);
   });
 }
 if('IntersectionObserver' in window){
   const reveal=new IntersectionObserver(entries=>{
     if(entries.some(e=>e.isIntersecting)){by.classList.add('in'); reveal.disconnect();}
   },{rootMargin:'0px 0px -8% 0px'});
   reveal.observe(by);
   section.classList.add('reveal-ready');
 }
 let shown=0,last=0,frame=0;
 function update(now){
   frame=0;
   const dt=Math.min(.1,(now-last)/1000);
   last=now;
   const clamp=n=>Math.max(0,Math.min(1,n));
   const target=phone.matches||still.matches?1:clamp((.85*innerHeight-quote.getBoundingClientRect().top)/(.4*innerHeight));
   shown+=(target-shown)*(1-Math.exp(-dt/(.8/3)));
   if(still.matches||phone.matches||Math.abs(target-shown)<.0005) shown=target;
   const total=(words.length-1)*.35+1;
   words.forEach((w,i)=>{
     const value=(.3+.7*clamp(shown*total-i*.35)).toFixed(3);
     if(Number(w.style.opacity)!==Number(value)) w.style.opacity=value;
   });
   if(shown!==target) schedule();
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(update);}
 for(const name of ['resize','scroll','pageshow']) window.addEventListener(name,schedule,{passive:true});
 still.addEventListener('change',schedule);
 document.fonts.ready.then(schedule);
 schedule();
})();
