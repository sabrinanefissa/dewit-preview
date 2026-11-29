(() => {
  const d = document;
  const html = d.documentElement;
  const rmQ = matchMedia('(prefers-reduced-motion: reduce)');
  const phoneQ = matchMedia('(max-width: 767px)');
  const fineQ = matchMedia('(hover: hover) and (pointer: fine)');
  let RM = rmQ.matches;
  let PHONE = phoneQ.matches;
  html.classList.toggle('rm', RM);
  if (RM) html.classList.remove('has-cover');

  const $ = (s, r = d) => r.querySelector(s);
  const $$ = (s, r = d) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a));
  let vh = innerHeight;

  /* cubic-bezier easing for the anchor scroll */
  const bezier = (x1, y1, x2, y2) => {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      let t = x;
      for (let i = 0; i < 8; i += 1) { const e = sx(t) - x; const s = dx(t); if (Math.abs(e) < 1e-5 || !s) break; t -= e / s; }
      return sy(clamp(t));
    };
  };
  const anchorEase = bezier(0.25, 0, 0.35, 1);

  /* smooth scroll on desktop only */
  let lenis = null;
  const setupLenis = () => {
    const want = !RM && !PHONE && typeof window.Lenis === 'function';
    if (want && !lenis) lenis = new window.Lenis({ lerp: 0.1, syncTouch: false });
    if (!want && lenis) { lenis.destroy(); lenis = null; }
  };
  setupLenis();

  let tween = null;
  const scrollToY = (y, done) => {
    y = Math.max(0, Math.min(y, html.scrollHeight - vh));
    const dist = Math.abs(y - scrollY);
    const dur = Math.min(dist * 0.0012, 3);
    if (RM || dur < 0.05) { window.scrollTo(0, y); if (done) done(); return; }
    if (lenis) { lenis.scrollTo(y, { duration: dur, easing: anchorEase, onComplete: () => done && done() }); return; }
    const from = scrollY;
    const t0 = performance.now();
    tween = (now) => {
      const p = clamp((now - t0) / (dur * 1000));
      window.scrollTo(0, from + (y - from) * anchorEase(p));
      if (p >= 1) { tween = null; if (done) done(); }
    };
  };
  const stopTween = () => { tween = null; };
  window.addEventListener('wheel', stopTween, { passive: true });
  window.addEventListener('touchstart', stopTween, { passive: true });

  const hdr = $('#hdr');
  const cbar = $('#cbar');

  /* splitting: characters (E3), lines (E4) and words (E13); the source markup comes back once the reveal ends */
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const readWords = (el) => {
    const words = [];
    let gap = false;
    const walk = (node, tag) => {
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) {
          n.textContent.split(/([ \t\n]+)/).forEach((part) => {
            if (!part) return;
            if (/^[ \t\n]+$/.test(part)) { gap = true; return; }
            words.push({ t: part, tag, gap: gap && words.length > 0 });
            gap = false;
          });
        } else if (n.nodeType === 1 && n.tagName !== 'WBR') {
          const t = n.tagName === 'EM' ? 'em' : n.tagName === 'STRONG' ? 'strong' : n.classList.contains('tm') ? 'tm' : tag;
          walk(n, t);
        }
      });
    };
    walk(el, '');
    return words;
  };
  const wrapTag = (w, inner) => (w.tag === 'em' ? `<em>${inner}</em>` : w.tag === 'strong' ? `<strong>${inner}</strong>` : w.tag === 'tm' ? `<span class="tm">${inner}</span>` : inner);
  const brk = (ws, j) => (j && ws[j].gap ? ' ' : j && /\/$/.test(ws[j - 1].t) ? '<wbr>' : '');
  const measureLines = (el, words) => {
    el.innerHTML = words.map((w, i) => `${brk(words, i)}<span class="w" data-i="${i}">${wrapTag(w, esc(w.t))}</span>`).join('');
    const lines = [];
    let top = null;
    $$('.w', el).forEach((sp) => {
      const t = sp.getBoundingClientRect().top;
      if (top === null || Math.abs(t - top) > 6) { lines.push([]); top = t; }
      lines[lines.length - 1].push(words[Number(sp.dataset.i)]);
    });
    return lines;
  };
  const restore = (el) => { el.innerHTML = el.dataset.src; el.classList.add('is-done'); };
  const splitLines = (el) => {
    if (el.classList.contains('is-done')) return;
    if (!el.dataset.src) el.dataset.src = el.innerHTML;
    el.classList.remove('is-split');
    el.innerHTML = el.dataset.src;
    const lines = measureLines(el, readWords(el));
    el.innerHTML = lines.map((ws, i) => `<span class="ln" style="--li:${i}"><span class="ln__in">${ws.map((w, j) => `${brk(ws, j)}${wrapTag(w, esc(w.t))}`).join('')}</span></span>`).join('');
    el.dataset.dur = String(1500 + (lines.length - 1) * 100 + 200);
    el.classList.add('is-split');
  };
  const splitChars = (el) => {
    if (el.classList.contains('is-done')) return;
    if (!el.dataset.src) el.dataset.src = el.innerHTML;
    el.classList.remove('is-split');
    el.innerHTML = el.dataset.src;
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    const lines = measureLines(el, readWords(el));
    const dur = PHONE ? 0.9 : 1.4;
    let offset = 0;
    let last = 0;
    const out = lines.map((ws) => {
      const lineDelay = 1.85 * offset * 0.02;
      let ci = 0;
      const body = ws.map((w, j) => {
        const chars = Array.from(w.t).map((ch) => {
          const delay = lineDelay + ci * 0.02;
          last = Math.max(last, delay);
          const s = `<span class="c" style="--cd:${delay.toFixed(3)}s;--cy:${Math.min(10 * (ci + 1), 60)}%">${esc(ch)}</span>`;
          ci += 1;
          return s;
        }).join('');
        return `${brk(ws, j)}<span class="w">${wrapTag(w, chars)}</span>`;
      }).join('');
      offset += ci;
      return `<span class="ln" aria-hidden="true"><span class="ln__in">${body}</span></span>`;
    }).join('');
    el.innerHTML = out;
    el.style.setProperty('--cdur', `${dur}s`);
    el.dataset.dur = String(Math.round((last + dur) * 1000) + 100);
    el.classList.add('is-split');
  };
  const splitWords = (el) => {
    if (el.classList.contains('is-split')) return;
    let n = 0;
    $$('p', el).forEach((p) => {
      const words = readWords(p);
      p.innerHTML = words.map((w, i) => `${brk(words, i)}<span class="wd" data-n="${n++}">${wrapTag(w, esc(w.t))}</span>`).join('');
    });
    el.classList.add('is-split');
  };
  const charEls = $$('.chars');
  const lineEls = $$('.lines');
  const wordEls = $$('.words');
  const resplit = () => { charEls.forEach(splitChars); lineEls.forEach(splitLines); };

  /* in-view reveals, once each */
  const reveal = (el) => {
    if (el.classList.contains('in')) return;
    el.classList.add('in');
    if ((el.classList.contains('chars') || el.classList.contains('lines')) && !RM) {
      setTimeout(() => restore(el), Number(el.dataset.dur || 1800));
    }
  };
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { reveal(en.target); revealIO.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  const revealTargets = () => $$('.chars, .lines, .fr, .outs, .arc, .num, .meet__ph');
  $$('.outs').forEach((list) => $$(':scope > li', list).forEach((li, i) => {
    li.style.setProperty('--i', i);
    const l = $('.outs__l', li);
    l.classList.add('lines');
    l.style.setProperty('--d0', `${80 + i * 100}ms`);
  }));
  lineEls.push(...$$('.outs__l'));
  /* outcome lines reveal with their list */
  const outsIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { $$('.outs__l', en.target).forEach(reveal); outsIO.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });

  /* intro cover (S0, E1, E2) */
  const cover = $('#cover');
  const hero = $('.hero');
  const coverArt = $('#cover-art');
  let coverOn = html.classList.contains('has-cover');
  let introDone = !coverOn;
  const timers = [];
  const cue = $('.cue');
  const endIntro = () => {
    if (introDone) return;
    introDone = true;
    timers.forEach(clearTimeout);
    cover.classList.add('go', 'skip');
    hero.classList.add('lit', 'flown');
    setTimeout(() => { html.classList.remove('has-cover'); coverOn = false; cue.classList.add('in'); }, 300);
    try { sessionStorage.setItem('kn-intro', '1'); } catch (e) { /* storage off */ }
  };
  const startIntro = () => {
    if (!coverOn) { cue.classList.add('in'); return; }
    const word = $('.cover__word');
    if (PHONE) {
      const w = word.getComputedTextLength ? word.getComputedTextLength() : 0;
      if (w > innerWidth * 0.92) cover.style.setProperty('--cw', `${(30 * innerWidth * 0.92 / w).toFixed(2)}vw`);
    }
    cover.classList.add('ready');
    hero.classList.add('lit');
    const hold = PHONE ? 500 : 900;
    const fly = PHONE ? 1200 : 1500;
    if (PHONE) $('.cover__svg').style.transitionDuration = `${fly / 1000}s, .8s`;
    timers.push(setTimeout(() => { cover.classList.add('go'); hero.classList.add('flown'); }, hold));
    timers.push(setTimeout(() => {
      introDone = true;
      html.classList.remove('has-cover');
      coverOn = false;
      cue.classList.add('in');
      try { sessionStorage.setItem('kn-intro', '1'); } catch (e) { /* storage off */ }
    }, hold + fly + (PHONE ? 200 : 200)));
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => window.addEventListener(t, endIntro, { once: true, passive: true }));
  };
  let ptrX = 0; let ptrY = 0; let artX = 0; let artY = 0;
  window.addEventListener('pointermove', (e) => { ptrX = (e.clientX / innerWidth - 0.5) * 2; ptrY = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });

  /* header, chapter bar and bottom bar */
  const pbar = $('.pbar');
  const darks = $$('[data-tone="dark"]');
  /* layout position, so a section lifted under the next one never counts */
  const overDark = (y) => darks.some((el) => { let t = -scrollY; for (let n = el; n; n = n.offsetParent) t += n.offsetTop; return t <= y && t + el.offsetHeight > y; });
  let lastY = scrollY;
  const chapters = $$('.ch');
  const cbarLinks = $$('.cbar__a');
  const cbarMark = $('.cbar__mark');
  const cbarBook = $('.cbar__book');
  const pbook = $('.pbar__book');
  const idx = $('.idx');
  let current = null;
  [cbarBook, pbook].forEach((b) => { b.dataset.label = b.textContent; });
  const placeMark = () => {
    const a = cbarLinks.find((l) => l.dataset.for === current);
    cbar.classList.toggle('has-cur', !!a);
    if (!a) return;
    cbarMark.style.setProperty('--mx', `${a.offsetLeft + 16}px`);
    cbarMark.style.setProperty('--mw', `${a.offsetWidth - 32}px`);
  };
  const setCurrent = (id) => {
    if (id === current) return;
    current = id;
    cbarLinks.forEach((l) => { if (l.dataset.for === id) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
    placeMark();
    const t = id && d.getElementById(id);
    [cbarBook, pbook].forEach((b) => {
      if (t) {
        b.href = t.dataset.book;
        b.textContent = 'Book this talk';
        b.setAttribute('aria-label', `Book this talk: ${t.querySelector('h2').textContent}`);
      } else {
        b.href = b.dataset.default;
        b.textContent = b.dataset.label;
        b.removeAttribute('aria-label');
      }
    });
  };
  const barsTick = (y) => {
    const mid = hdr.offsetHeight / 2;
    hdr.classList.toggle('is-glass', y > 24 || PHONE);
    hdr.classList.toggle('is-night', !coverOn && overDark(mid));
    if (PHONE) {
      pbar.classList.toggle('is-night', !coverOn && overDark(vh - 36));
      if (!RM && y > 60 && y > lastY + 4) d.body.classList.add('hdr-hidden');
      else if (y < lastY - 4 || y <= 60) d.body.classList.remove('hdr-hidden');
    } else d.body.classList.remove('hdr-hidden');
    lastY = y;
    const line = vh * 0.45;
    let id = null;
    chapters.forEach((c) => { const r = c.getBoundingClientRect(); if (r.top <= line && r.bottom > line) id = c.id; });
    setCurrent(id);
    if (!PHONE) {
      const first = chapters[0].getBoundingClientRect();
      const lastR = chapters[chapters.length - 1].getBoundingClientRect();
      const on = idx.getBoundingClientRect().bottom < hdr.offsetHeight && lastR.bottom > hdr.offsetHeight + 120;
      cbar.classList.toggle('is-on', on);
      cbar.classList.toggle('is-night', on && overDark(hdr.offsetHeight + 26));
      const total = lastR.bottom - first.top - vh;
      cbar.style.setProperty('--pg', clamp(-first.top / Math.max(total, 1)).toFixed(4));
    }
  };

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
    d.body.style.overflow = 'hidden';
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
    d.body.style.overflow = '';
    if (!silent && opener) opener.focus({ preventScroll: true });
  };
  const closeSheet = () => { if (!openSheet) return; if (history.state && history.state.sheet) history.back(); else hideSheet(); };
  window.addEventListener('popstate', () => hideSheet());
  $$('[aria-controls^="sheet-"]').forEach((b) => b.addEventListener('click', () => showSheet(d.getElementById(b.getAttribute('aria-controls')), b)));
  back.addEventListener('click', closeSheet);
  $$('.sheet__x').forEach((b) => b.addEventListener('click', closeSheet));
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

  /* in-page anchors (E16): chapters land on their title, under the bars */
  const docTop = (el) => { let t = 0; for (let n = el; n; n = n.offsetParent) t += n.offsetTop; return t; };
  const targetY = (el) => {
    const isCh = el.classList.contains('ch');
    const anchor = isCh ? $('.ch__t', el) : el;
    const bars = PHONE ? hdr.offsetHeight : hdr.offsetHeight + (isCh ? cbar.offsetHeight : 0);
    return docTop(anchor) - bars - (isCh ? (PHONE ? 16 : 28) : 0);
  };
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const t = id && d.getElementById(id);
    if (!t) return;
    e.preventDefault();
    endIntro();
    const go = () => scrollToY(targetY(t), () => {
      const h = $('h1, h2', t) || t;
      h.setAttribute('tabindex', '-1');
      h.focus({ preventScroll: true });
    });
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

  /* details open and close (E12) */
  $$('.more').forEach((det) => {
    const sum = $('summary', det);
    const body = $('.more__b', det);
    let anim = null;
    sum.addEventListener('click', (e) => {
      if (RM) return;
      e.preventDefault();
      if (anim) anim.cancel();
      if (!det.open) {
        det.open = true;
        const h = body.scrollHeight;
        anim = body.animate([{ height: '0px', clipPath: 'inset(0 0 100% 0)' }, { height: `${h}px`, clipPath: 'inset(0 0 0% 0)' }], { duration: 600, easing: 'cubic-bezier(.65,0,.35,1)' });
        anim.onfinish = () => { anim = null; };
      } else {
        const h = body.offsetHeight;
        anim = body.animate([{ height: `${h}px`, clipPath: 'inset(0 0 0% 0)' }, { height: '0px', clipPath: 'inset(0 0 100% 0)' }], { duration: 400, easing: 'cubic-bezier(.22,1,.36,1)' });
        anim.onfinish = () => { det.open = false; anim = null; };
      }
    });
  });

  /* index hover: the hovered arch leads, the others step back */
  const arcade = $('.arcade');
  $$('.arc').forEach((arc) => {
    arc.addEventListener('pointerenter', () => { if (!fineQ.matches || PHONE) return; arc.classList.add('hov'); arcade.classList.add('has-hov'); });
    arc.addEventListener('pointerleave', () => { arc.classList.remove('hov'); arcade.classList.remove('has-hov'); });
  });
  /* phone index counter */
  const arcI = $('#arc-i');
  const arcs = $$('.arc');
  arcade.addEventListener('scroll', () => {
    if (!PHONE) return;
    const step = arcs[1].offsetLeft - arcs[0].offsetLeft;
    arcI.textContent = String(clamp(Math.round(arcade.scrollLeft / step), 0, 2) + 1);
  }, { passive: true });

  /* scroll scenes, one loop */
  const heroMedia = $('#hero-media');
  const blurs = $$('.blur');
  const bands = $$('.band');
  const reliefs = $$('.relief');
  const driftA = $$('.drift-a');
  const driftT = $$('.drift-t');
  const quoteQ = $('.quote__q');
  let wds = [];
  let qShown = 0;
  const closeEl = $('#close');
  const closeMedia = $('#close-media');
  const handoffs = [[hero, $('#statement'), 0.10], ...chapters.map((c) => [c, c.nextElementSibling, 0.06])];
  let lastT = performance.now();

  const scenes = (now) => {
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    if (RM) return;
    const y = scrollY;
    const desk = !PHONE;

    /* E17 hand-off: the outgoing section lifts only a little while the next one rises over it */
    handoffs.forEach(([out, next, lift]) => {
      if (!desk || !next) { out.style.transform = ''; return; }
      const nr = next.getBoundingClientRect();
      const p = range(vh - nr.top, 0, vh);
      if (p <= 0 || nr.bottom < 0) { out.style.transform = ''; return; }
      out.style.transform = `translate3d(0, ${(p * vh * (1 - lift)).toFixed(2)}px, 0)`;
    });

    /* hero photo parallax: half speed (phone 0.2) */
    if (y < vh * 1.2) {
      /* desktop: the section already lags 0.9 of the scroll, so -0.4 leaves the photo at half speed */
      heroMedia.style.translate = `0 ${(desk ? -0.4 * y : 0.2 * y).toFixed(2)}px`;
    }
    cue.classList.toggle('gone', y > 100);

    /* E8 blur-in, never on text */
    const sharpAt = desk ? 0.4 : 0.6;
    blurs.forEach((m) => {
      const r = m.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const b = range(0.9 * vh - r.top, 0, (0.9 - sharpAt) * vh);
      m.style.filter = b < 1 ? `blur(${(10 * (1 - b)).toFixed(2)}px)` : 'none';
      m.style.opacity = (0.75 + 0.25 * b).toFixed(3);
    });

    /* E9 band parallax inside the 108% box */
    bands.forEach((bnd) => {
      const r = bnd.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const p = range(vh - r.top, 0, vh + r.height);
      const amp = r.height * 0.04 * (desk ? 1 : 0.4);
      $('.band__img', bnd).style.setProperty('--bp', `${(amp - 2 * amp * p).toFixed(2)}px`);
    });

    /* E6 relief drift */
    if (desk) reliefs.forEach((rl) => {
      const sec = rl.parentElement;
      const r = sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const lim = r.height * 0.075;
      rl.style.setProperty('--rd', `${clamp(r.top * 0.12, -lim, lim).toFixed(2)}px`);
    });

    /* E10 column micro-drift */
    if (desk) {
      const drift = (el, k) => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        const off = (r.top + r.height / 2) - vh / 2;
        el.style.transform = `translate3d(0, ${(-off * k).toFixed(2)}px, 0)`;
      };
      driftA.forEach((el) => drift(el, 0.06));
      driftT.forEach((el) => drift(el, 0.03));
    }

    /* E13 quote words brighten, with a 0.8s catch-up */
    if (wds.length) {
      const r = quoteQ.getBoundingClientRect();
      const target = desk ? range(0.85 * vh - r.top, 0, 0.4 * vh) : 1;
      qShown += (target - qShown) * (1 - Math.exp(-dt / (0.8 / 3)));
      if (Math.abs(target - qShown) < 0.0005) qShown = target;
      const n = wds.length;
      const st = 0.35;
      const total = (n - 1) * st + 1;
      wds.forEach((w, i) => {
        const p = clamp(qShown * total - i * st);
        w.style.opacity = (0.3 + 0.7 * p).toFixed(3);
      });
    }

    /* E15 close photo uncovers as the close rises */
    const cr = closeEl.getBoundingClientRect();
    if (cr.top < vh && cr.bottom > 0) {
      const p = range(vh - cr.top, 0, vh);
      closeMedia.style.transform = `translate3d(0, ${(-50 * (1 - p)).toFixed(3)}%, 0)`;
    }

    /* E2 relief drifts with the pointer on the cover */
    if (coverOn && desk) {
      artX += (ptrX * 8 - artX) * 0.05;
      artY += (ptrY * 8 - artY) * 0.05;
      coverArt.setAttribute('transform', `translate(${artX.toFixed(2)} ${artY.toFixed(2)})`);
    }
  };

  const finalStates = () => {
    [heroMedia, closeMedia, ...driftA, ...driftT, ...handoffs.map((h) => h[0])].forEach((el) => { el.style.transform = ''; el.style.translate = ''; });
    blurs.forEach((m) => { m.style.filter = ''; m.style.opacity = ''; });
    reliefs.forEach((r) => r.style.removeProperty('--rd'));
    wds.forEach((w) => { w.style.opacity = ''; });
    revealTargets().forEach(reveal);
  };

  const loop = (t) => {
    if (lenis) lenis.raf(t);
    if (tween) tween(t);
    barsTick(scrollY);
    scenes(t);
    requestAnimationFrame(loop);
  };

  /* resize and preference changes */
  let lastW = innerWidth;
  const onResize = () => {
    vh = innerHeight;
    PHONE = phoneQ.matches;
    if (innerWidth !== lastW) { lastW = innerWidth; if (!RM) resplit(); }
    setupLenis();
    placeMark();
    if (!PHONE) d.body.classList.remove('hdr-hidden');
  };
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(onResize, 120); });
  rmQ.addEventListener('change', () => {
    RM = rmQ.matches;
    html.classList.toggle('rm', RM);
    setupLenis();
    if (RM) { endIntro(); finalStates(); }
  });

  /* boot: split once the fonts are in, then start the intro and the observers */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Promise.race([d.fonts ? d.fonts.ready : Promise.resolve(), wait(1200)]).then(() => {
    if (!RM) { resplit(); wordEls.forEach(splitWords); }
    wds = RM ? [] : $$('.wd', quoteQ);
    placeMark();
    startIntro();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (RM) { finalStates(); return; }
      revealTargets().forEach((el) => revealIO.observe(el));
      $$('.outs').forEach((o) => outsIO.observe(o));
    }));
  });
  requestAnimationFrame(loop);
})();
