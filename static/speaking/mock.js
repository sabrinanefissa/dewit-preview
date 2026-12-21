(() => {
  const d = document;
  const html = d.documentElement;
  const rmQ = matchMedia('(prefers-reduced-motion: reduce)');
  const phoneQ = matchMedia('(max-width: 767px)');
  let RM = rmQ.matches;
  let PHONE = phoneQ.matches;
  html.classList.toggle('rm', RM);

  const $ = (s, r = d) => r.querySelector(s);
  const $$ = (s, r = d) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);

  let vh = innerHeight;
  let svh = vh;
  const probe = d.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:-9px;width:1px;height:100svh;visibility:hidden;pointer-events:none';
  d.body.appendChild(probe);
  const measure = () => { vh = innerHeight; svh = probe.offsetHeight || vh; };
  measure();

  /* smooth scroll */
  let lenis = null;
  const setupLenis = () => {
    const want = !RM && !PHONE && typeof window.Lenis === 'function';
    if (want && !lenis) lenis = new window.Lenis({ lerp: 0.1, syncTouch: false });
    if (!want && lenis) { lenis.destroy(); lenis = null; }
  };
  setupLenis();

  const expoOut = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
  let tween = null;
  const scrollToY = (y, done) => {
    y = Math.max(0, Math.min(y, d.documentElement.scrollHeight - vh));
    const dist = Math.abs(y - scrollY);
    const dur = Math.min(dist * 0.0008, 1.6);
    if (RM || dur < 0.05) { window.scrollTo(0, y); if (done) done(); return; }
    if (lenis) { lenis.scrollTo(y, { duration: dur, easing: expoOut, onComplete: () => done && done() }); return; }
    const from = scrollY;
    const t0 = performance.now();
    tween = (now) => {
      const p = clamp((now - t0) / (dur * 1000));
      window.scrollTo(0, from + (y - from) * expoOut(p));
      if (p >= 1) { tween = null; if (done) done(); }
    };
  };
  const scrollToEl = (el, done) => {
    const gap = el.closest('.planners__kit') ? 104 : 72;
    scrollToY(el.getBoundingClientRect().top + scrollY - gap, done);
  };

  /* header */
  const hdr = $('#hdr');
  const pbar = $('.pbar');
  let lastY = scrollY;
  const headerTick = (y) => {
    hdr.classList.toggle('is-glass', y > 80);
    if (PHONE && !RM) {
      if (y > 50 && y > lastY + 4) d.body.classList.add('hdr-hidden');
      else if (y < lastY - 4 || y <= 50) d.body.classList.remove('hdr-hidden');
    } else d.body.classList.remove('hdr-hidden');
    lastY = y;
  };

  /* line split for masked heading reveals */
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const splitLines = (el) => {
    if (!el.dataset.src) el.dataset.src = el.innerHTML;
    el.classList.remove('is-split');
    el.innerHTML = el.dataset.src;
    const words = [];
    let gap = false;
    const walk = (node, em) => {
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { gap = true; return; }
            words.push({ t: part, em, gap: gap && words.length > 0 });
            gap = false;
          });
        } else if (n.nodeType === 1) walk(n, em || n.tagName === 'EM');
      });
    };
    walk(el, false);
    const word = (w) => (w.em ? `<em class="lit">${esc(w.t)}</em>` : esc(w.t));
    el.innerHTML = words.map((w, i) => `${w.gap ? ' ' : ''}<span class="wd" data-i="${i}">${word(w)}</span>`).join('');
    const lines = [];
    let top = null;
    $$('.wd', el).forEach((s) => {
      const t = s.getBoundingClientRect().top;
      if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; }
      lines[lines.length - 1].push(words[Number(s.dataset.i)]);
    });
    el.innerHTML = lines.map((ws, i) => {
      const inner = ws.map((w, j) => `${j && w.gap ? ' ' : ''}${word(w)}`).join('');
      return `<span class="ln" style="--li:${i}"><span class="ln__in">${inner}</span></span>`;
    }).join('');
    el.classList.add('is-split');
  };
  const splits = $$('.split');

  /* in-view reveals, once each */
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('show'); revealIO.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  $$('.rv, .evts').forEach((el) => revealIO.observe(el));
  const closeH = $('.close__h');
  const closeIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('show'); closeIO.unobserve(en.target); } });
  }, { threshold: 0.7 });
  closeIO.observe(closeH);

  /* the reel */
  const vid = $('.reel__video');
  const player = $('#reel-player');
  const track = vid.textTracks && vid.textTracks[0];
  const ctl = (k) => $(`.ctl[data-ctl="${k}"]`);
  const chaps = $$('.chap');
  let srcSet = false;
  let started = false;
  let userPaused = false;
  let wantsPlay = false;
  const setCaptions = (on) => { if (track) track.mode = on ? 'showing' : 'hidden'; ctl('captions').setAttribute('aria-pressed', String(on)); };
  const ensureSrc = () => {
    if (srcSet) return;
    const px = innerWidth * (window.devicePixelRatio || 1);
    vid.src = `${vid.getAttribute(PHONE ? 'data-src-mobile' : px > 1280 ? 'data-src-1080' : 'data-src-720')}#t=${Number(vid.dataset.start) || 0}`;
    vid.preload = 'metadata';
    srcSet = true;
  };
  const syncUI = () => {
    ctl('play').setAttribute('aria-pressed', String(!vid.paused));
    ctl('sound').setAttribute('aria-pressed', String(!vid.muted));
  };
  ['play', 'pause', 'volumechange'].forEach((ev) => vid.addEventListener(ev, syncUI));
  vid.addEventListener('timeupdate', () => {
    const t = vid.currentTime;
    let cur = -1;
    chaps.forEach((c, i) => { if (t >= Number(c.dataset.playFrom)) cur = i; });
    chaps.forEach((c, i) => c.setAttribute('aria-current', String(i === cur && !vid.paused)));
  });
  const seek = (t) => {
    if (vid.readyState >= 1) vid.currentTime = t;
    else vid.addEventListener('loadedmetadata', () => { vid.currentTime = t; }, { once: true });
  };
  const playFrom = (t, scroll) => {
    ensureSrc();
    started = true;
    userPaused = false;
    wantsPlay = true;
    vid.muted = false;
    setCaptions(true);
    seek(t);
    const p = vid.play();
    if (p && p.catch) p.catch(() => {});
    if (scroll) {
      const r = player.getBoundingClientRect();
      if (r.top < 60 || r.bottom > vh) scrollToEl(player);
    }
  };
  ctl('play').addEventListener('click', () => {
    ensureSrc();
    if (vid.paused) { userPaused = false; started = true; vid.play().catch(() => {}); } else { userPaused = true; vid.pause(); }
  });
  ctl('sound').addEventListener('click', () => { vid.muted = !vid.muted; if (!vid.muted) setCaptions(true); });
  ctl('captions').addEventListener('click', () => setCaptions(!(track && track.mode === 'showing')));
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-play-from]');
    if (b) playFrom(Number(b.dataset.playFrom), true);
  });
  setCaptions(false);
  new IntersectionObserver((en) => { if (en[0].isIntersecting) ensureSrc(); }, { rootMargin: '100% 0px' }).observe(player);
  new IntersectionObserver((en) => {
    const vis = en[0].isIntersecting;
    if (vis) {
      if (RM || userPaused) return;
      if (!started) { ensureSrc(); started = true; }
      if (vid.paused) vid.play().catch(() => {});
    } else if (!vid.paused) {
      vid.pause();
    }
  }, { threshold: 0.5 }).observe(player);

  /* sheets */
  const back = $('.scrimback');
  let openSheet = null;
  let opener = null;
  const focusables = (el) => $$('a[href], button:not([disabled])', el).filter((n) => n.offsetParent !== null);
  const showSheet = (sheet, from) => {
    if (openSheet) hideSheet(true);
    openSheet = sheet;
    opener = from;
    back.hidden = false;
    sheet.hidden = false;
    requestAnimationFrame(() => { back.classList.add('open'); sheet.classList.add('open'); });
    const f = focusables(sheet)[0];
    if (f) f.focus({ preventScroll: true });
    if (lenis) lenis.stop();
    history.pushState({ sheet: sheet.id }, '');
  };
  const hideSheet = (silent) => {
    const s = openSheet;
    if (!s) return;
    openSheet = null;
    s.classList.remove('open');
    back.classList.remove('open');
    const end = () => { s.hidden = true; back.hidden = true; };
    if (RM) end(); else setTimeout(end, 300);
    if (lenis) lenis.start();
    if (!silent && opener) opener.focus({ preventScroll: true });
  };
  const closeSheet = () => { if (!openSheet) return; if (history.state && history.state.sheet) history.back(); else hideSheet(); };
  window.addEventListener('popstate', () => hideSheet());
  $$('[aria-controls^="sheet-"]').forEach((b) => b.addEventListener('click', () => showSheet(d.getElementById(b.getAttribute('aria-controls')), b)));
  back.addEventListener('click', closeSheet);
  d.addEventListener('keydown', (e) => {
    if (!openSheet) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
    if (e.key === 'Tab') {
      const f = focusables(openSheet);
      if (!f.length) return;
      if (e.shiftKey && d.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && d.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* in-page anchors */
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const t = id && d.getElementById(id);
    if (!t) return;
    e.preventDefault();
    if (t.classList.contains('disc') && !t.classList.contains('is-open')) {
      t.classList.add('is-open');
      $('.disc__b', t).setAttribute('aria-expanded', 'true');
    }
    const go = () => scrollToEl(t, () => { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); });
    if (openSheet) {
      const viaHistory = history.state && history.state.sheet;
      hideSheet(true);
      if (viaHistory) {
        window.addEventListener('popstate', () => setTimeout(go, 20), { once: true });
        history.back();
        return;
      }
    }
    go();
  });

  /* planners: phone tabs, disclosures, bio length, copy */
  const tabs = $$('.ptab');
  const panels = $$('[data-tabpanel]');
  const selectTab = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p) => p.classList.toggle('is-on', p.id === tab.getAttribute('aria-controls')));
    if (focus) tab.focus();
    const kit = $('.planners__kit');
    const r = kit.getBoundingClientRect();
    if (r.top < 0) window.scrollTo(0, r.top + scrollY - 120);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', (e) => {
      const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (k) { e.preventDefault(); selectTab(tabs[(i + k + tabs.length) % tabs.length], true); }
    });
  });
  const panelRoles = () => {
    panels.forEach((p) => { if (PHONE) p.setAttribute('role', 'tabpanel'); else p.removeAttribute('role'); });
    if (!PHONE) panels.forEach((p) => p.classList.add('is-on'));
    else { const sel = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0]; selectTab(sel); }
  };
  $$('.disc__b').forEach((b) => b.addEventListener('click', () => {
    const disc = b.closest('.disc');
    const open = !disc.classList.contains('is-open');
    disc.classList.toggle('is-open', open);
    b.setAttribute('aria-expanded', String(open));
  }));
  const segs = $$('.seg__o');
  const pickBio = (btn, focus) => {
    segs.forEach((s) => { const on = s === btn; s.setAttribute('aria-checked', String(on)); s.tabIndex = on ? 0 : -1; });
    $$('[data-bio-t]').forEach((t) => { t.hidden = t.dataset.bioT !== btn.dataset.bio; });
    if (focus) btn.focus();
  };
  segs.forEach((s, i) => {
    s.addEventListener('click', () => pickBio(s));
    s.addEventListener('keydown', (e) => {
      const k = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (k) { e.preventDefault(); pickBio(segs[(i + k + segs.length) % segs.length], true); }
    });
  });
  const live = $('#pl-live');
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (err) {
      const ta = d.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px';
      d.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = d.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
      return ok;
    }
  };
  $$('[data-copy]').forEach((b) => {
    const label = b.textContent;
    let timer = 0;
    b.addEventListener('click', async () => {
      const text = b.dataset.copy === 'bio'
        ? $('[data-bio-t]:not([hidden]) .bio__t').textContent
        : $$('[data-intro] p').map((p) => p.textContent).join('\n\n');
      if (!(await copyText(text))) return;
      b.textContent = b.dataset.done;
      live.textContent = b.dataset.done;
      clearTimeout(timer);
      timer = setTimeout(() => { b.textContent = label; live.textContent = ''; }, 2000);
    });
  });

  /* scroll-driven scenes, one loop */
  const stage = $('#stage');
  const stageImg = $('.stage__img');
  const stageScrim = $('.stage__scrim');
  const lift = $('.hero__lift');
  const quote = $('.quote');
  const light = [$('.trusted'), $('.planners')];
  const qTop = $('.quote__top');
  const qVeil = $('.quote__veil');
  const qFig = $('.quote__fig');
  const unsaid = $('.unsaid');
  const uMedia = $('.unsaid__media');
  const uHead = $('.unsaid__h');
  const uBody = $('.unsaid__body');
  const lines = $$('.line');
  const wall = $('.wall');
  let wallY = 0;
  const rooms = $('.rooms');
  const roomsIn = $('.rooms__in');
  const roomsImg = $('.rooms__img');
  const planners = $('.planners');
  const band = $('.close__band');
  const bandIn = $('.close__media');
  let qs = 0;

  /* keep the planners photo's face in the gap between the lead and the kit, at or near 1x */
  const plImg = $('.planners__img');
  const plLead = $('.planners__lead');
  const plKit = $('.planners__kit');
  const FACE = { x0: 650, x1: 860, y0: 430, y1: 690, w: 1536, h: 2303 };
  const fitPlannersPhoto = () => {
    if (PHONE || innerWidth < 1024) { plImg.removeAttribute('style'); return; }
    const vw = d.documentElement.clientWidth;
    const lead = plLead.getBoundingClientRect().right;
    const kit = plKit.getBoundingClientRect().left - 28;
    const mid = (lead + kit) / 2;
    const cover = Math.max(vw / FACE.w, svh / FACE.h);
    let best = null;
    for (let s = cover; s <= Math.max(1, cover) * 1.1 + 1e-6; s += 0.005) {
      const W = FACE.w * s;
      const fc = ((FACE.x0 + FACE.x1) / 2) * s;
      const off = clamp(fc - mid, 0, W - vw);
      const gap = Math.min(FACE.x0 * s - off - lead, kit - (FACE.x1 * s - off));
      if (gap >= 40) { best = { s, off, gap }; break; }
      if (!best || gap > best.gap + 0.5) best = { s, off, gap };
    }
    const W = FACE.w * best.s;
    const H = FACE.h * best.s;
    plImg.style.cssText = `width:${W.toFixed(1)}px;height:${H.toFixed(1)}px;left:${(-best.off).toFixed(1)}px;top:${(-0.22 * (H - svh)).toFixed(1)}px;object-fit:fill`;
  };

  const roomsFit = () => {
    rooms.classList.remove('is-free');
    if (!PHONE && !RM && roomsIn.scrollHeight > svh) rooms.classList.add('is-free');
  };

  const scenes = () => {
    const desk = !PHONE;
    const qb = quote.getBoundingClientRect();
    const hH = hdr.offsetHeight;
    const over = (y) => light.some((el) => { const b = el.getBoundingClientRect(); return b.top < y && b.bottom > y; });
    hdr.classList.toggle('is-day', over(hH * 0.5) || (qb.top < hH * 0.5 && qb.bottom > hH * 0.5 && (!desk || RM || qs > 0.6)));
    pbar.classList.toggle('is-day', PHONE && (over(vh - 32) || (qb.top < vh - 32 && qb.bottom > vh - 32)));
    if (RM) return;

    const sTop = stage.getBoundingClientRect().top;
    const sIn = -sTop;
    if (sTop < vh && stage.getBoundingClientRect().bottom > 0) {
      const push = range(sIn, 0, svh);
      stageScrim.style.opacity = (1 - push).toFixed(4);
      if (desk) {
        const lp = range(sIn, 0, 0.6 * svh);
        lift.style.transform = `translate3d(0, ${(-12 * lp).toFixed(3)}vh, 0)`;
        lift.style.opacity = (1 - lp).toFixed(4);
        stageImg.style.transform = `scale(${(1 + 0.12 * push).toFixed(4)})`;
      } else {
        lift.style.transform = ''; lift.style.opacity = ''; stageImg.style.transform = '';
      }
    }


    if (desk) {
      const qr = qb;
      const p = clamp((vh - qr.top) / (qr.height - vh));
      qs += (p - qs) * 0.12;
      if (Math.abs(p - qs) < 0.0005) qs = p;
      const open = range(qs, 0, 0.6);
      qTop.style.clipPath = `inset(0 0 0 ${(55 * (1 - open)).toFixed(3)}%)`;
      qVeil.style.opacity = range(qs, 0.45, 0.65).toFixed(4);
      const c = range(qs, 0.5, 0.7);
      qFig.style.opacity = c.toFixed(4);
      qFig.style.transform = `translate3d(0, ${(24 * (1 - c)).toFixed(2)}px, 0)`;
      if (qs > 0.5) quote.classList.add('words-on');
    } else {
      qTop.style.clipPath = ''; qVeil.style.opacity = ''; qFig.style.opacity = ''; qFig.style.transform = '';
      if (qb.top < vh * 0.8) quote.classList.add('words-on');
    }

    const ur = unsaid.getBoundingClientRect();
    if (ur.top < vh && ur.bottom > 0) {
      if (desk) {
        const b = range(0.9 * vh - ur.top, 0, 0.5 * vh);
        const drift = range(0.4 * vh - ur.top, 0, ur.height - 0.6 * vh);
        uMedia.style.filter = b < 1 ? `blur(${(10 * (1 - b)).toFixed(2)}px)` : 'none';
        uMedia.style.opacity = (0.75 + 0.25 * b).toFixed(4);
        uMedia.style.transform = `translate3d(0, ${(-6 * drift).toFixed(3)}vh, 0)`;
        const hb = uHead.getBoundingClientRect().bottom;
        const bt = uBody.getBoundingClientRect().top;
        const off = hb - bt + 48;
        if (off > 0) {
          const m = `linear-gradient(180deg, transparent ${off.toFixed(1)}px, #000 ${(off + 64).toFixed(1)}px)`;
          uBody.style.webkitMaskImage = m; uBody.style.maskImage = m;
        } else { uBody.style.webkitMaskImage = ''; uBody.style.maskImage = ''; }
      } else {
        uMedia.style.filter = ''; uMedia.style.opacity = ''; uMedia.style.transform = '';
        const off = 0.34 * vh - uBody.getBoundingClientRect().top;
        const m = off > 0 ? `linear-gradient(180deg, transparent ${off.toFixed(1)}px, #000 ${(off + 64).toFixed(1)}px)` : '';
        uBody.style.webkitMaskImage = m; uBody.style.maskImage = m;
      }
      const lo = 0.4 * vh, hi = 0.6 * vh, ramp = 0.15 * vh;
      lines.forEach((ln) => {
        const r = ln.getBoundingClientRect();
        const c = r.top + Math.min(r.height, 120) / 2;
        const dist = c < lo ? lo - c : c > hi ? c - hi : 0;
        ln.style.opacity = (1 - (desk ? 0.35 : 0.15) * smooth(clamp(dist / ramp))).toFixed(4);
      });
    }

    if (desk) {
      const wr = wall.getBoundingClientRect();
      wallY = Math.max(-16, Math.min(16, (wr.top - wallY + wr.height / 2 - vh / 2) * 0.06));
      wall.style.transform = `translate3d(0, ${wallY.toFixed(2)}px, 0)`;
    } else { wallY = 0; wall.style.transform = ''; }

    const pr = planners.getBoundingClientRect();
    if (desk) {
      const span = vh + rooms.offsetHeight;
      const rp = clamp(1 - pr.top / span);
      if (pr.top > 0) roomsImg.style.transform = `translate3d(0, ${(-10 + 20 * rp).toFixed(3)}%, 0)`;
    } else {
      roomsImg.style.transform = '';
    }

    if (desk) {
      const br = band.getBoundingClientRect();
      const fp = range(vh - br.top, 0, br.height);
      bandIn.style.transform = `translate3d(0, ${(-30 * (1 - fp)).toFixed(3)}%, 0)`;
    } else bandIn.style.transform = '';
  };

  const finalStates = () => {
    [lift, stageImg, qTop, qVeil, qFig, uMedia, roomsImg, bandIn, uBody, wall].forEach((el) => {
      el.style.transform = ''; el.style.opacity = ''; el.style.filter = ''; el.style.clipPath = '';
      el.style.maskImage = ''; el.style.webkitMaskImage = '';
    });
    lines.forEach((l) => { l.style.opacity = ''; });
    stageScrim.style.opacity = '';
    quote.classList.add('words-on');
  };

  const loop = (t) => {
    if (lenis) lenis.raf(t);
    if (tween) tween(t);
    const y = scrollY;
    headerTick(y);
    scenes();
    requestAnimationFrame(loop);
  };

  /* resize and preference changes */
  let lastW = innerWidth;
  const onResize = () => {
    measure();
    PHONE = phoneQ.matches;
    setupLenis();
    if (innerWidth !== lastW) { lastW = innerWidth; splits.forEach(splitLines); }
    roomsFit();
    panelRoles();
    fitPlannersPhoto();
  };
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(onResize, 120); });
  rmQ.addEventListener('change', () => {
    RM = rmQ.matches;
    html.classList.toggle('rm', RM);
    setupLenis();
    if (RM) { finalStates(); if (!vid.paused && vid.muted) vid.pause(); }
    roomsFit();
  });

  /* background footage: loads only when allowed, plays only while its section is on screen; the poster stays otherwise */
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  $$('video.bgv').forEach((v) => {
    if (PHONE && v.dataset.posterPhone) v.poster = v.dataset.posterPhone;
    if (RM || saveData) return;
    const from = Number(v.dataset.from) || 0;
    const to = Number(v.dataset.to) || 0;
    let loaded = false;
    const load = () => {
      if (loaded) return;
      loaded = true;
      const add = (src, type) => { const s = d.createElement('source'); s.src = src + (from ? `#t=${from}` : ''); s.type = type; v.appendChild(s); };
      if (PHONE) add(v.dataset.srcPhone, 'video/mp4');
      else {
        if (v.dataset.srcWebm) add(v.dataset.srcWebm, 'video/webm');
        add(v.dataset.src, 'video/mp4');
      }
      v.load();
    };
    if (to) {
      v.addEventListener('timeupdate', () => { if (v.currentTime >= to || v.currentTime < from - 1) v.currentTime = from; });
      v.addEventListener('ended', () => { v.currentTime = from; v.play().catch(() => {}); });
    }
    v.addEventListener('playing', () => v.classList.add('is-live'));
    const section = v.closest('section, footer');
    new IntersectionObserver((en) => {
      if (en[0].isIntersecting) {
        load();
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      } else if (!v.paused) v.pause();
    }, { rootMargin: '10% 0px' }).observe(section);
  });

  /* boot */
  if (RM) finalStates();
  panelRoles();
  roomsFit();
  fitPlannersPhoto();
  const heroImg = stageImg;
  const imgReady = heroImg.complete ? Promise.resolve() : new Promise((r) => { heroImg.addEventListener('load', r, { once: true }); heroImg.addEventListener('error', r, { once: true }); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Promise.race([Promise.all([d.fonts ? d.fonts.ready : Promise.resolve(), imgReady]), wait(2500)]).then(() => {
    splits.forEach(splitLines);
    roomsFit();
    fitPlannersPhoto();
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.add('loaded')));
  });
  requestAnimationFrame(loop);
})();
