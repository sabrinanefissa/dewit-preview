/* Home sections (hm-*): entrances, the through-line, what people say, the
   count-up, the credibility wall and the booking steps. Progressive
   enhancement; all motion respects prefers-reduced-motion. The hidden
   entrance states in css/home-sections.css apply only once html.hm-js is
   set, as the last line here. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;

  /* ---- Entrances ---- */
  var revealEls = [].slice.call(document.querySelectorAll(".hm-reveal"));
  if (reduce || !hasIO) {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var ro = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); obs.unobserve(e.target); } });
    }, { threshold: 0.05, rootMargin: "0px 0px 10% 0px" });
    revealEls.forEach(function (el) { ro.observe(el); });
  }

  /* ---- Image entrances: a clip-path wipe and a blur to focus, armed only
     on images that start well below the fold, so nothing on screen hides */
  (function () {
    var els = [].slice.call(document.querySelectorAll(".hm-clip, .hm-focus"));
    if (!els.length || reduce) return;
    var armed = els.filter(function (e) {
      if (e.getBoundingClientRect().top > innerHeight * 1.05) { e.classList.add("is-armed"); return true; }
      return false;
    });
    if (!armed.length) return;
    function check() {
      for (var i = armed.length - 1; i >= 0; i--) {
        if (armed[i].getBoundingClientRect().top < innerHeight * 0.9) { armed[i].classList.add("is-in"); armed.splice(i, 1); }
      }
      if (!armed.length) window.removeEventListener("scroll", check);
    }
    window.addEventListener("scroll", check, { passive: true });
    check();
  })();

  /* ---- Count-up: the markup carries the final figures; they drop to 0
     only when the count will run ---- */
  (function () {
    function fmt(n) { return n >= 1000 ? n.toLocaleString("en-US") : String(n); }
    var nums = [].slice.call(document.querySelectorAll("[data-hm-count]"));
    if (!nums.length || reduce || !hasIO) return;
    function run(el) {
      var t = parseFloat(el.getAttribute("data-hm-count")), suf = el.getAttribute("data-suffix") || "";
      var dur = 1500, s = null;
      (function step(ts) {
        if (!s) s = ts;
        var p = Math.min((ts - s) / dur, 1), e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(Math.round(t * e)) + suf;
        if (p < 1) requestAnimationFrame(step);
      })(0);
    }
    nums.forEach(function (el) { el.textContent = "0"; });
    var so = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (e) { if (e.isIntersecting) { run(e.target); obs.unobserve(e.target); } });
    }, { threshold: 0.6 });
    nums.forEach(function (el) { so.observe(el); });
  })();

  /* Each meaning comes into focus below its spoken phrase. */
  const story=document.getElementById('carrying');
  if(story && !reduce && hasIO){
    const seen=new IntersectionObserver((entries,observer)=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        entry.target.classList.add('is-seen');
        observer.unobserve(entry.target);
      }
    },{threshold:.28});
    story.querySelectorAll('.spoken-pair').forEach((el,i)=>{
      el.style.setProperty('--delay',(matchMedia('(max-width:620px)').matches?210:200+i*145)+'ms');
      seen.observe(el);
    });
    let queued=false;
    function focusPhoto(){
      queued=false;
      const r=story.getBoundingClientRect();
      if(r.bottom<0 || r.top>innerHeight)return;
      story.style.setProperty('--distance',Math.min(1,Math.max(0,r.top/innerHeight)).toFixed(3));
    }
    function queuePhoto(){if(!queued){queued=true;requestAnimationFrame(focusPhoto)}}
    addEventListener('scroll',queuePhoto,{passive:true});
    addEventListener('resize',queuePhoto);
    focusPhoto();
  }

})();

/* One continuous path passes through all five numbered stops. */
(() => {
 const section=document.querySelector('#thread');
 if(!section)return;
 const chapters=Array.from(section.querySelectorAll('.hm-station'));
 const svg=section.querySelector('svg'),ink=section.querySelector('.hm-thread__drawn');
 const pulse=section.querySelector('.hm-thread__pulse');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const compact=matchMedia('(max-width:740px)');
 let height,length,points,frame,dirty=true,visible=true;
 function measure(rect){
   const w=rect.width;
   height=rect.height;
   svg.setAttribute('viewBox','0 0 '+w+' '+height);
   points=chapters.map(el=>{
     const b=el.querySelector('.hm-station__dot').getBoundingClientRect();
     return {x:b.left+b.width/2-rect.left,y:b.top+b.height/2-rect.top};
   });
   const phone=compact.matches;
   const route=[{x:w*(phone ? .22 : .405),y:0},...points,{x:w*(phone ? .24 : .52),y:height}];
   const bends=phone?[.02,.135,.025,.129,.025,.14]:[.465,.565,.31,.60,.35,.485];
   let d='M'+route[0].x+' 0';
   route.slice(1).forEach((b,i)=>{
     const a=route[i],dy=b.y-a.y;
     if(!phone && (i===0 || i===points.length)){
       d+=' C'+a.x+' '+(a.y+.42*dy)+' '+b.x+' '+(a.y+.50*dy)+' '+b.x+' '+b.y;
       return;
     }
     const x=bends[i]*w;
     d+=' C'+a.x+' '+(a.y+.33*dy)+' '+x+' '+(a.y+.32*dy)+' '+x+' '+(a.y+.50*dy);
     d+=' S'+b.x+' '+(a.y+.67*dy)+' '+b.x+' '+b.y;
   });
   svg.querySelectorAll('path').forEach(path=>path.setAttribute('d',d));
   length=ink.getTotalLength();
   ink.style.strokeDasharray=length;
   dirty=false;
   visible=true;
 }
 function render(){
   frame=0;
   const rect=section.getBoundingClientRect();
   if(!rect.height)return;
   if(dirty)measure(rect);
   if(!visible && (rect.bottom<0 || rect.top>innerHeight))return;
   visible=rect.bottom>=0 && rect.top<=innerHeight;
   section.classList.add('is-tracing');
   const raw=innerHeight*.59-rect.top;
   const y=reduce.matches?height:Math.min(height,Math.max(0,raw));
   let lo=0,hi=length;
   if(y>0 && y<height){
     for(let i=0;i<16;i++){
       const mid=(lo+hi)/2;
       if(ink.getPointAtLength(mid).y<y)lo=mid;
       else hi=mid;
     }
   }
   const pos=y===height?length:y===0?0:(lo+hi)/2;
   ink.style.strokeDashoffset=length-pos;
   const pt=ink.getPointAtLength(pos);
   pulse.style.transform='translate3d('+pt.x+'px,'+pt.y+'px,0)';
   pulse.style.opacity=y>0&&y<height&&points.every(p=>Math.abs(p.y-y)>18)?1:0;
   chapters.forEach((el,i)=>{
     const delta=points[i].y-y;
     el.classList.toggle('is-lit',delta<=0);
     const phase=Math.max(0,Math.min(1,delta/(innerHeight*.65)));
     el.style.setProperty('--approach',phase.toFixed(4));
   });
 }
 function request(){if(!frame)frame=requestAnimationFrame(render)}
 function rebuild(){dirty=true;request()}
 if('ResizeObserver' in window)new ResizeObserver(rebuild).observe(section);
 window.addEventListener('resize',rebuild,{passive:true});
 window.addEventListener('scroll',request,{passive:true});
 reduce.addEventListener('change',rebuild);
 document.fonts.ready.then(rebuild);
 rebuild();
})();

/* ===== What happens when you book: the scene holds, the steps advance ===== */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  [].slice.call(document.querySelectorAll(".hm-steps__track")).forEach(function (track) {
    var stills = track.querySelectorAll(".hm-steps__still");
    var items = track.querySelectorAll(".hm-steps__list li");
    var TOTAL = Math.min(stills.length, items.length);
    if (!TOTAL) return;
    var current = -1, ticking = false;

    function setActive(idx) {
      if (idx === current) return;
      for (var i = 0; i < TOTAL; i++) {
        stills[i].classList.toggle("is-on", i === idx);
        items[i].classList.toggle("is-on", i === idx);
      }
      current = idx;
    }
    function measure() {
      ticking = false;
      var r = track.getBoundingClientRect(), span = track.offsetHeight - window.innerHeight;
      var p = span > 0 ? Math.min(Math.max(-r.top / span, 0), 1) : 0;
      setActive(Math.min(TOTAL - 1, Math.floor(p * TOTAL)));
    }
    function onScroll() { if (ticking) return; ticking = true; requestAnimationFrame(measure); }

    /* the remaining stills load before the scene arrives, so a crossfade
       never lands on a blank frame */
    function preload() {
      for (var i = 1; i < TOTAL; i++) {
        stills[i].setAttribute("loading", "eager");
        var im = new Image();
        if (stills[i].srcset) im.srcset = stills[i].srcset;
        im.sizes = stills[i].sizes || "100vw";
        im.src = stills[i].src;
      }
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (e) {
        if (!e[0].isIntersecting) return;
        io.disconnect(); preload();
      }, { rootMargin: "800px 0px" });
      io.observe(track);
    } else { preload(); }

    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll, { passive: true });
    measure();
  });
})();

/* ===== Credibility wall: two rows of tiles, then the seam opens =====
   768px and up with motion: the section is a pinned track on the page's
   scroll spine (js/main.js). The first lane's rows drift in opposite
   directions across the whole pass; each tile's cover lifts away as the
   section arrives, in a stagger along the row; then the rows part to the
   stage's top and bottom, the first heading leaves, and the second lane
   opens out of the seam, its heading and tiles rising in turn. All of it
   is scrubbed, so it runs backwards on the way up.
   Every tile answers with the card: hover or focus on a pointer device,
   a tap on touch. Phones and reduced motion: no pin, plain rows. */
(function () {
  "use strict";
  var sec = document.querySelector(".hm-orgband");
  if (!sec) return;
  var stage = sec.querySelector(".hm-orgband__stage");
  var card = sec.querySelector(".hm-card");
  var wall = sec.querySelector(".hm-wall"), seen = sec.querySelector(".hm-seen");
  var tiles = [].slice.call(sec.querySelectorAll(".hm-tile"));
  if (!stage || !card || !tiles.length) return;
  var cName = card.querySelector("b"), cQuote = card.querySelector("p"), cBy = card.querySelector("cite");

  function clamp(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function seg(p, a, b) { return clamp((p - a) / (b - a)); }

  /* ---- the card ---- */
  var cur = null, curBy = "";
  function lifted(t) { var c = parseFloat(t.style.getPropertyValue("--cover")); return !(c > 0.5); }
  function place(t) {
    var s = stage.getBoundingClientRect(), r = t.getBoundingClientRect();
    var w = card.offsetWidth, h = card.offsetHeight;
    var x = Math.max(8, Math.min(r.left - s.left + r.width / 2 - w / 2, s.width - w - 8));
    var above = r.top - s.top - h - 10;
    var y = above > 0 ? above : r.bottom - s.top + 10;
    card.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
  }
  function show(t, by) {
    if (t && !lifted(t)) t = null;
    if (cur === t) { if (t) curBy = by; return; }
    if (cur) cur.classList.remove("on");
    cur = t; curBy = t ? by : "";
    card.classList.toggle("on", !!t);
    sec.classList.toggle("is-card", !!t);
    if (!t) return;
    t.classList.add("on");
    cName.textContent = t.getAttribute("data-n") || "";
    cQuote.textContent = t.getAttribute("data-q") || "";
    cBy.textContent = t.getAttribute("data-by") || "";
    place(t);
  }
  tiles.forEach(function (t) {
    t.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") show(t, "pointer"); });
    t.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && curBy === "pointer") show(null); });
    t.addEventListener("click", function () { show(cur === t && !t.matches(":hover") ? null : t, "tap"); });
    if (t.tagName === "BUTTON") {
      t.addEventListener("focus", function () { if (t.matches(":focus-visible")) show(t, "focus"); });
      t.addEventListener("blur", function () { if (cur === t) show(null); });
    }
  });
  document.addEventListener("keydown", function (e) { if (cur && (e.key === "Escape" || e.key === "Esc")) show(null); });
  document.addEventListener("pointerdown", function (e) { if (cur && !e.target.closest(".hm-tile")) show(null); }, { passive: true });
  /* the tiles move with the page, so a card from the pointer or a tap lets
     go as soon as it scrolls; one from the keyboard follows its tile */
  function onMove() {
    if (!cur) return;
    if (curBy === "focus") place(cur); else show(null);
  }
  window.addEventListener("scroll", onMove, { passive: true });
  [].slice.call(sec.querySelectorAll(".hm-wall__row, .hm-seen__tiles")).forEach(function (row) {
    row.addEventListener("scroll", onMove, { passive: true });
  });

  /* ---- the pinned pass ---- */
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var wide = window.matchMedia("(min-width: 768px)");
  var rows = wall ? [].slice.call(wall.querySelectorAll(".hm-wall__row")) : [];
  var title = wall && wall.querySelector(".hm-orgband__h");
  var seenH = seen && seen.querySelector(".hm-orgband__h");
  var seenTiles = seen ? [].slice.call(seen.querySelectorAll(".hm-tile")) : [];
  var covered = [];
  rows.forEach(function (row) {
    [].slice.call(row.children).forEach(function (t, i) { covered.push({ el: t, s: (i % 6) * 0.12, v: -1 }); });
  });
  if (reduce || rows.length < 2 || !seen) return;

  function quart(t) { return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; }
  function cubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function out(t) { return 1 - Math.pow(1 - t, 3); }
  function pageY(el) { var y = 0; for (var n = el; n; n = n.offsetParent) y += n.offsetTop; return y; }

  var pin = false;
  var vh = 1, top = 0, H = 1, wA = 0, wB = 0, mA = 0, mB = 0, eT = 0, eB = 0, Hh = 1;
  function measure() {
    vh = window.innerHeight || 1;
    top = pageY(sec); H = sec.offsetHeight;
    if (!pin) return;
    var box = rows[0].parentNode, nav = document.querySelector(".nav");
    wA = rows[0].scrollWidth; wB = rows[1].scrollWidth;
    Hh = stage.clientHeight;
    mA = box.offsetTop + rows[0].offsetTop + rows[0].offsetHeight / 2;
    mB = box.offsetTop + rows[1].offsetTop + rows[1].offsetHeight / 2;
    eT = (nav ? nav.offsetHeight : 64) + 24 + rows[0].offsetHeight / 2;
    eB = rows[1].offsetHeight / 2 + 24;
  }
  function fade(el, t, d) {
    el.style.opacity = t.toFixed(3);
    el.style.transform = t < 1 ? "translateY(" + (d * (1 - t)).toFixed(1) + "px)" : "";
  }
  function clear() {
    rows.concat(title ? [title] : [], seenH ? [seenH] : [], seenTiles).forEach(function (el) {
      el.style.transform = ""; el.style.opacity = "";
    });
    seen.style.clipPath = "";
    covered.forEach(function (o) { o.el.style.removeProperty("--cover"); o.v = -1; });
  }
  function render(p, y) {
    if (!pin) return;
    /* the drift: across the whole pass, the rows in opposite directions */
    var xa = -0.3 * wA * p, xb = -0.3 * wB * (1 - p);
    /* the covers: from the section's top at mid-screen to half a screen
       past the top, each tile in its turn along the row */
    var ct = clamp((y - (top - vh * 0.5)) / vh) * 1.1;
    for (var i = 0; i < covered.length; i++) {
      var o = covered[i], v = Math.round((1 - cubic(clamp((ct - o.s) / 0.5))) * 1000) / 1000;
      if (v !== o.v) { o.v = v; o.el.style.setProperty("--cover", v); }
    }
    /* the hand-off, while the stage is held */
    var q = clamp((y - top) / Math.max(1, H - vh));
    var e = quart(seg(q, 0.26, 0.6)), et = quart(seg(q, 0.26, 0.54));
    rows[0].style.transform = "translate3d(" + xa.toFixed(1) + "px," + ((eT - mA) * e).toFixed(1) + "px,0)";
    rows[1].style.transform = "translate3d(" + xb.toFixed(1) + "px," + ((Hh - eB - mB) * e).toFixed(1) + "px,0)";
    if (title) { title.style.transform = "translateY(" + ((eT - mA - 40) * et).toFixed(1) + "px)"; title.style.opacity = (1 - et).toFixed(3); }
    var c = (50 * (1 - e)).toFixed(2);
    seen.style.clipPath = "inset(" + c + "% 0 " + c + "% 0)";
    if (seenH) fade(seenH, out(seg(q, 0.4, 0.56)), 14);
    seenTiles.forEach(function (t, k) { fade(t, out(seg(q, 0.46 + 0.035 * k, 0.6 + 0.035 * k)), 16); });
  }
  function setPin() {
    var on = wide.matches && !!window.spkSpine;
    if (on === pin) return;
    pin = on;
    sec.classList.toggle("is-pin", pin);
    if (!pin) clear();
    show(null);
    if (window.spkSpine) window.spkSpine.measure();
  }
  /* a keyboard visitor reaching the second lane is taken to where it is open */
  seen.addEventListener("focusin", function () {
    if (!pin) return;
    var y = top + 0.8 * (H - vh), now = window.scrollY || 0;
    if (now >= y - 4) return;
    if (window.spkLenis && window.spkLenis.scrollTo) window.spkLenis.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
  });
  function init() {
    if (!window.spkSpine) return;
    setPin();
    window.spkSpine.add({
      start: function () { measure(); return top - vh; },
      end: function () { return top + H; },
      update: render
    });
    if (wide.addEventListener) wide.addEventListener("change", setPin);
    else if (wide.addListener) wide.addListener(setPin);
    tiles.forEach(function (t) {
      var im = t.querySelector("img");
      if (im && !im.complete) im.addEventListener("load", function () { if (pin) window.spkSpine.measure(); });
    });
  }
  /* the spine is set up by js/main.js, which runs after this file */
  if (window.spkSpine) init();
  else document.addEventListener("DOMContentLoaded", init);
})();

document.documentElement.classList.add("hm-js");

/* The third stop uses Stephen's reel. Keep it silent and only run it in view. */
(() => {
  const clip = document.querySelector('.lead-stage');
  if (!clip) return;
  const button = clip.nextElementSibling;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches || !!navigator.connection?.saveData;
  let visible = false;
  function reflect() {
    button.setAttribute('aria-label', clip.paused ? 'Play Lead Human video' : 'Pause Lead Human video');
    button.classList.toggle('is-playing', !clip.paused);
  }
  function sync() {
    if (!visible || paused || document.hidden) {
      clip.pause();
      return;
    }
    clip.play().catch(reflect);
  }
  button.hidden = false;
  button.addEventListener('click', () => {
    paused = !clip.paused;
    sync();
  });
  clip.addEventListener('playing', reflect);
  clip.addEventListener('pause', reflect);
  reduced.addEventListener('change', () => { paused = reduced.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  if (window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(clip);
  } else {
    visible = true;
    sync();
  }
})();
