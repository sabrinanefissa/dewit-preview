(() => {
  const d = document;
  const html = d.documentElement;
  const rmQ = matchMedia('(prefers-reduced-motion: reduce)');
  const phoneQ = matchMedia('(max-width: 767px)');
  const fineQ = matchMedia('(hover: hover) and (pointer: fine)');
  let RM = rmQ.matches;
  let PHONE = phoneQ.matches;
  const SAVE = !!(navigator.connection && navigator.connection.saveData);
  html.classList.toggle('rm', RM);
  if (RM) html.classList.remove('has-cover');

  const $ = (s, r = d) => r.querySelector(s);
  const $$ = (s, r = d) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const eio = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
  let vh = innerHeight;
  let vw = innerWidth;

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
  const clCap = $('#cl-cap');
  const revealTargets = () => $$('.chars, .lines, .fr, .outs, .arc, .num, .cu').filter((el) => el !== clCap || PHONE || RM);
  $$('.outs').forEach((list) => $$(':scope > li', list).forEach((li, i) => {
    li.style.setProperty('--i', i);
    const l = $('.outs__l', li);
    l.classList.add('lines');
    l.style.setProperty('--d0', `${80 + i * 100}ms`);
  }));
  lineEls.push(...$$('.outs__l'));
  const outsIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { $$('.outs__l', en.target).forEach(reveal); outsIO.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });

  /* videos: sources chosen by screen, played only while half in view; reduced motion and Save-Data keep the poster */
  const vids = $$('video.vid').map((v) => ({ v, box: v.closest('.cl__t, .hero__media, .reel__in, .vch__band, .close__panel, .door__w') || v, loaded: false, playing: false }));
  const heroSec = $('.hero');
  const stmtSec = $('#statement');
  const chIII = $('#hidden-multiplier');
  const loadVid = (o) => {
    if (o.loaded || RM || SAVE) return;
    const { v } = o;
    const phoneSrc = PHONE && v.dataset.ph;
    if (v.hasAttribute('data-phone-only') && !PHONE) return;
    o.loaded = true;
    const add = (src, type) => { const s = d.createElement('source'); s.src = src; s.type = type; v.appendChild(s); };
    if (phoneSrc) {
      v.poster = v.dataset.phPoster;
      add(phoneSrc, 'video/mp4');
    } else if (vw * (window.devicePixelRatio || 1) > 1400) {
      add(v.dataset.webm, 'video/webm');
      add(v.dataset.hd, 'video/mp4');
    } else {
      add(v.dataset.sd, 'video/mp4');
    }
    v.load();
  };
  const vidTick = () => {
    if (RM || SAVE) return;
    vids.forEach((o) => {
      if (o.v.hasAttribute('data-phone-only') && !PHONE) return;
      if (!o.box.offsetParent && o.box !== d.body) { if (o.playing) { o.v.pause(); o.playing = false; } return; }
      const r = o.box.getBoundingClientRect();
      if (r.height < 1) return;
      let bottom = Math.min(r.bottom, vh);
      if (o.box.classList.contains('vch__band')) bottom = Math.min(bottom, chIII.getBoundingClientRect().top);
      if (o.box.classList.contains('hero__media')) bottom = Math.min(bottom, stmtSec.getBoundingClientRect().top);
      const vis = Math.max(0, bottom - Math.max(r.top, 0)) / Math.min(r.height, vh);
      if (r.top < vh * 1.6 && r.bottom > -vh * 0.6) loadVid(o);
      const want = o.loaded && vis >= 0.5;
      if (want && !o.playing) { o.playing = true; const pr = o.v.play(); if (pr && pr.catch) pr.catch(() => { o.playing = false; }); }
      else if (!want && o.playing) { o.playing = false; o.v.pause(); }
    });
  };

  /* intro cover (S0, E1, E2) */
  const cover = $('#cover');
  const hero = heroSec;
  const coverArt = $('#cover-art');
  let coverOn = html.classList.contains('has-cover');
  let introDone = !coverOn;
  const timers = [];
  const cue = $('.cue');
  const finishIntro = () => {
    introDone = true;
    hero.classList.add('settled');
    html.classList.remove('has-cover');
    coverOn = false;
    cue.classList.add('in');
    try { sessionStorage.setItem('kn-intro', '1'); } catch (e) { /* storage off */ }
  };
  const endIntro = () => {
    if (introDone) return;
    introDone = true;
    timers.forEach(clearTimeout);
    cover.classList.add('go', 'skip');
    hero.classList.add('lit', 'flown');
    setTimeout(finishIntro, 300);
  };
  const startIntro = () => {
    if (!coverOn) { requestAnimationFrame(() => hero.classList.add('settled')); cue.classList.add('in'); return; }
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
    timers.push(setTimeout(finishIntro, hold + fly + 200));
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => window.addEventListener(t, endIntro, { once: true, passive: true }));
  };
  let ptrX = 0; let ptrY = 0; let artX = 0; let artY = 0;
  let mouseX = -999; let mouseY = -999;
  window.addEventListener('pointermove', (e) => {
    ptrX = (e.clientX / innerWidth - 0.5) * 2; ptrY = (e.clientY / innerHeight - 0.5) * 2;
    if (e.pointerType === 'mouse') { mouseX = e.clientX; mouseY = e.clientY; }
  }, { passive: true });

  /* header, chapter bar and bottom bar */
  const pbar = $('.pbar');
  const darks = $$('[data-tone="dark"]');
  const clStage = $('#cl-stage');
  let clDark = false;
  /* layout position, so a section lifted under the next one never counts */
  const docTop = (el) => { let t = 0; for (let n = el; n; n = n.offsetParent) t += n.offsetTop; return t; };
  const overDark = (y) => {
    if (clDark) { const r = clStage.getBoundingClientRect(); if (r.top <= y && r.bottom > y) return true; }
    return darks.some((el) => { const t = docTop(el) - scrollY; return t <= y && t + el.offsetHeight > y; });
  };
  let lastY = scrollY;
  const chapters = $$('.ch');
  const cbarLinks = $$('.cbar__a');
  const cbarMark = $('.cbar__mark');
  const cbarBook = $('.cbar__book');
  const pbook = $('.pbar__book');
  const idx = $('#index');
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

  /* phone sheets (keynote list and menu) */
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

  /* full outline dialogs: a hash per talk, Back closes */
  const base = () => location.pathname + location.search;
  let openDlg = null;
  let dlgOpener = null;
  const showOutline = (dlg, from, push) => {
    if (openDlg === dlg) return;
    if (openDlg) hideDlg(true);
    openDlg = dlg;
    dlgOpener = from || d.activeElement;
    dlg.showModal();
    $('.outline__in', dlg).scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('open')));
    if (lenis) lenis.stop();
    if (push) history.pushState({ outline: dlg.id }, '', `#${dlg.id}`);
  };
  const hideDlg = (silent) => {
    const dlg = openDlg;
    if (!dlg) return;
    openDlg = null;
    dlg.classList.remove('open');
    const v = $('video', dlg);
    if (v) v.pause();
    const end = () => { if (!openDlg || openDlg !== dlg) dlg.close(); };
    if (RM || dlg.classList.contains('player')) end(); else setTimeout(end, PHONE ? 250 : 500);
    if (lenis) lenis.start();
    if (location.hash === `#${dlg.id}`) history.replaceState(history.state, '', base());
    if (!silent && dlgOpener && dlgOpener.focus) dlgOpener.focus({ preventScroll: true });
  };
  const closeDlg = () => {
    if (!openDlg) return;
    const st = history.state;
    if (st && (st.outline === openDlg.id || st.player)) history.back(); else hideDlg();
  };
  $$('dialog.outline, dialog.player').forEach((dlg) => {
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDlg(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });
  });
  $$('[data-close-outline], [data-close-player]').forEach((b) => b.addEventListener('click', closeDlg));
  window.addEventListener('popstate', (e) => {
    const st = e.state || {};
    if (openSheet && !st.sheet) hideSheet();
    if (openDlg && st.outline !== openDlg.id && !(st.player && openDlg.classList.contains('player'))) hideDlg();
    if (st.outline && !openDlg) { const dlg = d.getElementById(st.outline); if (dlg) showOutline(dlg, null, false); }
  });

  /* the reel: dialog player with sound; phone goes straight to the native full-screen player */
  const player = $('#reel-player');
  const reelVideo = $('#reel-video');
  const openReel = (from) => {
    if (!reelVideo.src) { reelVideo.src = 'video/reel-720.mp4'; }
    if (openDlg) hideDlg(true);
    openDlg = player;
    dlgOpener = from;
    player.showModal();
    player.classList.add('open');
    if (lenis) lenis.stop();
    history.pushState({ player: 1 }, '');
    const pr = reelVideo.play();
    if (pr && pr.catch) pr.catch(() => {});
    if (PHONE) {
      if (reelVideo.requestFullscreen) reelVideo.requestFullscreen().catch(() => {});
      else if (reelVideo.webkitEnterFullscreen) reelVideo.webkitEnterFullscreen();
    }
  };
  $$('[data-reel]').forEach((b) => b.addEventListener('click', () => openReel(b)));
  d.addEventListener('fullscreenchange', () => { if (!d.fullscreenElement && openDlg === player && PHONE) closeDlg(); });
  reelVideo.addEventListener('webkitendfullscreen', () => { if (openDlg === player) closeDlg(); });

  /* in-page anchors (E16): chapters land on their title, under the bars */
  const targetY = (el) => {
    const isCh = el.classList.contains('ch');
    const anchor = isCh ? $('.ch__t', el) : el;
    const bars = PHONE ? hdr.offsetHeight : hdr.offsetHeight + (isCh ? cbar.offsetHeight : 0);
    let y = docTop(anchor) - bars - (isCh ? (PHONE ? 16 : 28) : 0);
    if (el.classList.contains('ch--after-band')) y = Math.max(y, docTop($('#vch')) + $('#vch').offsetHeight - bars - (PHONE ? 16 : 28));
    return y;
  };
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const t = id && d.getElementById(id);
    if (!t) return;
    e.preventDefault();
    if (t.tagName === 'DIALOG') { showOutline(t, a, true); return; }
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

  /* index hover: the hovered arch leads, the others step back */
  const arcade = $('.arcade');
  $$('.arc').forEach((arc) => {
    arc.addEventListener('pointerenter', () => { if (!fineQ.matches || PHONE) return; arc.classList.add('hov'); arcade.classList.add('has-hov'); });
    arc.addEventListener('pointerleave', () => { arc.classList.remove('hov'); arcade.classList.remove('has-hov'); });
  });
  const arcI = $('#arc-i');
  const arcs = $$('.arc');
  arcade.addEventListener('scroll', () => {
    if (!PHONE) return;
    const step = arcs[1].offsetLeft - arcs[0].offsetLeft;
    arcI.textContent = String(clamp(Math.round(arcade.scrollLeft / step), 0, 2) + 1);
  }, { passive: true });

  /* FX3 collage: geometry of the five tiles */
  const clSec = $('#collage');
  const clC = $('#cl-c');
  const clCin = $('#cl-cin');
  const tiles = {
    lt: $('.cl__t--lt'), lb: $('.cl__t--lb'), rt: $('.cl__t--rt'), rb: $('.cl__t--rb'),
  };
  let G = null;
  const place = (el, x, y, w, h) => { Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }); };
  const clLayout = () => {
    Object.values(tiles).forEach((t) => { t.style.transform = ''; t.style.opacity = ''; });
    Object.assign(clC.style, { transform: '', transformOrigin: '', clipPath: '' });
    clCin.style.transform = '';
    if (PHONE) {
      const cx = vw / 2; const cy = 260;
      const cw = 220; const ch = 293; const sw = 130; const sh = 173;
      place(clC, cx - cw / 2, cy - ch / 2, cw, ch);
      clC.style.clipPath = '';
      place(tiles.lb, cx - cw / 2 - 12 - sw, cy - sh / 2, sw, sh);
      place(tiles.rt, cx + cw / 2 + 12, cy - sh / 2, sw, sh);
      G = { phone: true, cx, cy };
      return;
    }
    Object.assign(clC.style, { left: '', top: '', width: '', height: '' });
    const top = hdr.offsetHeight;
    const k = Math.min(1, (vh * 0.7) / 554, (vw * 0.3) / 432);
    const tw = 432 * k; const th = 554 * k; const g = 40 * k; const half = 308 * k;
    const cx = vw / 2; const cy = top + (vh - top) / 2;
    const x0 = cx - tw / 2; const y0 = cy - th / 2;
    place(tiles.lt, x0 - g - 360 * k, cy - half, 360 * k, 240 * k);
    place(tiles.lb, x0 - g - 252 * k, cy + half - 336 * k, 252 * k, 336 * k);
    place(tiles.rt, x0 + tw + g, cy - half, 252 * k, 336 * k);
    place(tiles.rb, x0 + tw + g, cy + half - 240 * k, 360 * k, 240 * k);
    clC.style.transformOrigin = `${cx}px ${cy}px`;
    G = { phone: false, cx, cy, x0, y0, tw, th };
  };
  let capShown = false;
  const clApply = (p) => {
    if (!G) return;
    if (G.phone) {
      const e = eio(clamp(p));
      clC.style.transform = `scale(${lerp(1, 360 / 220, e).toFixed(4)})`;
      tiles.lb.style.transform = `translate3d(${(-19.444 * e).toFixed(3)}vw, 0, 0)`;
      tiles.rt.style.transform = `translate3d(${(19.444 * e).toFixed(3)}vw, 0, 0)`;
      return;
    }
    const a = eio(clamp(p / 0.35));
    const bRaw = clamp((p - 0.35) / 0.45);
    const b = eio(bRaw);
    const s = 8.333 * a + (60 - 8.333) * b;
    const op = (1 - clamp((bRaw - 0.7) / 0.3)).toFixed(3);
    [['lt', -1], ['lb', -1], ['rt', 1], ['rb', 1]].forEach(([k, dir]) => {
      const t = tiles[k];
      t.style.transform = `translate3d(${(dir * s).toFixed(3)}vw, 0, 0)`;
      t.style.opacity = op;
      const inner = t.firstElementChild;
      inner.style.transform = `translate3d(0, ${((-0.06 + 0.12 * a) * t.offsetHeight).toFixed(2)}px, 0)`;
    });
    const k = 1 - b;
    clC.style.clipPath = `inset(${(G.y0 * k).toFixed(2)}px ${((vw - G.x0 - G.tw) * k).toFixed(2)}px ${((vh - G.y0 - G.th) * k).toFixed(2)}px ${(G.x0 * k).toFixed(2)}px)`;
    clC.style.transform = `scale(${(1 + 0.12 * a - 0.12 * b).toFixed(4)})`;
    clCin.style.transform = `scale(${(1.25 - 0.25 * b).toFixed(4)})`;
    clDark = b > 0.5;
    const capOn = p >= 0.8;
    clCap.classList.toggle('on', capOn);
    if (capOn && !capShown) { capShown = true; reveal(clCap); }
  };
  /* layout position, so the hand-off lift never winds the collage back */
  const clProgress = () => {
    const top = docTop(clSec) - scrollY;
    if (PHONE) return range(vh * 0.3889 - top, 0, vh * 0.3889);
    return clamp(-top / Math.max(clSec.offsetHeight - vh, 1));
  };
  /* reduced motion: a still spread, then the photo as a full band with its caption */
  const clStatic = () => {
    if (!RM || $('.cl__rmband')) return;
    if (PHONE) { clApply(1); return; }
    clApply(0.35);
    clC.style.clipPath = `inset(${G.y0}px ${vw - G.x0 - G.tw}px ${vh - G.y0 - G.th}px ${G.x0}px)`;
    clC.style.transform = 'none';
    clCin.style.transform = 'none';
    const band = d.createElement('div');
    band.className = 'cl__rmband';
    band.setAttribute('data-tone', 'dark');
    band.appendChild($('picture', clCin).cloneNode(true));
    $('img', band).alt = '';
    band.appendChild(clCap);
    clSec.appendChild(band);
  };

  /* scroll scenes, one loop */
  const heroMedia = $('#hero-media');
  const stmt = $('#stmt');
  const blurs = $$('.blur');
  const reliefs = $$('.pr');
  const quoteQ = $('.quote__q');
  let wds = [];
  let qShown = 0;
  const reelSec = $('#reel');
  const reelCard = $('#reel-card');
  const reelIn = $('#reel-in');
  const reelHead = $('#reel-head');
  const vch = $('#vch');
  const vchVid = $('#vch-media .vid');
  const door = $('#door');
  const doorW = $('#door-w');
  let doorShown = 0;
  const closePanel = $('#close-panel');
  const closeMedia = $('#close-media');
  const closeBook = $('#close-book');
  let hv = 0; let hvWant = 0;
  let ccx = 50; let ccy = 50; let cFrom = [50, 50]; let cTo = [50, 50]; let cT0 = 0;
  const setCircleTarget = (x, y, now) => {
    if (Math.abs(x - cTo[0]) < 0.5 && Math.abs(y - cTo[1]) < 0.5) return;
    cFrom = [ccx, ccy]; cTo = [x, y]; cT0 = now;
  };
  closeBook.addEventListener('pointerenter', () => { hvWant = 1; });
  closeBook.addEventListener('pointerleave', () => { if (d.activeElement !== closeBook) hvWant = 0; });
  closeBook.addEventListener('focus', () => { hvWant = 1; });
  closeBook.addEventListener('blur', () => { hvWant = 0; });
  const handoffs = [[hero, stmtSec, 0.10], [clSec, idx, 0.10], ...chapters.map((c) => [c, c.nextElementSibling, 0.06])];
  const cur = $('#cur');
  const curT = $('#cur-t');
  let curX = -200; let curY = -200; let curOn = false; let curLastScroll = -1; let curCheck = 0;
  let lastT = performance.now();

  const cursorTick = (now) => {
    const want = fineQ.matches && !PHONE && !RM;
    html.classList.toggle('has-cur-ui', want);
    if (!want || mouseX < -900) return;
    if (scrollY !== curLastScroll || now - curCheck > 120) {
      curLastScroll = scrollY; curCheck = now;
      const el = d.elementFromPoint(mouseX, mouseY);
      const tgt = el && el.closest('[data-cursor]');
      const blocked = el && el.closest('a, button, .tcard') && !(tgt && tgt.contains(el.closest('a, button, .tcard')));
      const on = !!tgt && !blocked && !openDlg;
      if (on && curT.textContent !== tgt.dataset.cursor) curT.textContent = tgt.dataset.cursor;
      if (on !== curOn) { curOn = on; cur.classList.toggle('on', on); }
    }
    if (curX < -100) { curX = mouseX; curY = mouseY; }
    curX += (mouseX - curX) * 0.2;
    curY += (mouseY - curY) * 0.2;
    cur.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
  };

  const scenes = (now) => {
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    vidTick();
    if (RM) return;
    const y = scrollY;
    const desk = !PHONE;

    /* E17 hand-off: the outgoing section lifts a little while the next one rises over it */
    handoffs.forEach(([out, next, lift]) => {
      if (!desk || !next) { out.style.transform = ''; return; }
      const nr = next.getBoundingClientRect();
      const p = range(vh - nr.top, 0, vh);
      if (p <= 0 || nr.bottom < 0) { out.style.transform = ''; return; }
      out.style.transform = `translate3d(0, ${(p * vh * (1 - lift)).toFixed(2)}px, 0)`;
    });

    /* FX2 hero parallax: half speed (phone 0.2) */
    if (y < vh * 1.2) heroMedia.style.translate = `0 ${(desk ? -0.4 * y : 0.2 * y).toFixed(2)}px`;
    cue.classList.toggle('gone', y > 100);

    /* statement title settles as it arrives: -5 spacing to 0 */
    if (desk) {
      const r = stmtSec.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const sp = 40 * Math.min(1, vw / 1440);
        stmt.style.transform = `translate3d(0, ${(-5 * sp * clamp(r.top / vh)).toFixed(2)}px, 0)`;
      }
    } else stmt.style.transform = '';

    /* FX3 collage */
    clApply(clProgress());

    /* FX5 reel card grows to the screen */
    const rr = reelSec.getBoundingClientRect();
    if (desk) {
      if (rr.bottom > 0 && rr.top < vh) {
        const p = clamp(-rr.top / Math.max(rr.height - vh, 1));
        const e = eio(p);
        const side = 26.66 * (1 - e);
        reelCard.style.clipPath = `inset(0 ${side.toFixed(3)}% 0 ${side.toFixed(3)}%)`;
        const y0 = Math.max(0.42 * vh, reelHead.offsetTop + reelHead.offsetHeight + 32);
        reelCard.style.transform = `translate3d(0, ${(y0 * (1 - e)).toFixed(2)}px, 0)`;
        reelIn.style.transform = `scale(${(1.25 - 0.25 * e).toFixed(4)})`;
        const q = clamp(p / 0.5);
        reelHead.style.transform = `translate3d(0, ${(-0.5 * vh * q).toFixed(2)}px, 0)`;
        reelHead.style.opacity = (1 - q).toFixed(3);
        reelHead.style.visibility = q >= 1 ? 'hidden' : '';
      }
    } else {
      const cr = reelCard.getBoundingClientRect();
      const e = eio(range(vh - cr.top, 0, vh * 0.75));
      const side = 11 * (1 - e);
      reelCard.style.clipPath = `inset(0 ${side.toFixed(3)}vw 0 ${side.toFixed(3)}vw)`;
      reelCard.style.transform = '';
      reelIn.style.transform = '';
      reelHead.style.transform = ''; reelHead.style.opacity = ''; reelHead.style.visibility = '';
    }

    /* E8 blur-in on full-bleed media, never on text */
    const sharpAt = desk ? 0.4 : 0.6;
    blurs.forEach((m) => {
      const r = m.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      const b = range(0.9 * vh - r.top, 0, (0.9 - sharpAt) * vh);
      m.style.filter = b < 1 ? `blur(${(10 * (1 - b)).toFixed(2)}px)` : 'none';
      m.style.opacity = (0.75 + 0.25 * b).toFixed(3);
    });

    /* E9 parallax inside the 108% box, measured over the chapter's whole stay */
    const vr = vch.getBoundingClientRect();
    if (vr.bottom > 0 && vr.top < vh) {
      const p = range(vh - vr.top, 0, vh + vr.height - vh);
      const amp = vh * 0.04 * (desk ? 1 : 0.4);
      vchVid.style.setProperty('--bp', `${(amp - 2 * amp * p).toFixed(2)}px`);
    }

    /* E6 plum relief drift */
    if (desk) reliefs.forEach((rl) => {
      const sec = rl.parentElement;
      if (sec.classList.contains('reel__stage')) return;
      const r = sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const lim = r.height * 0.075;
      rl.style.setProperty('--rd', `${clamp(r.top * 0.12, -lim, lim).toFixed(2)}px`);
    });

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

    /* FX7 the meet doorway widens, with a 1.5s catch-up */
    if (desk) {
      const r = door.getBoundingClientRect();
      const start = 0.35 * vh + 0.55 * r.height;
      const end = Math.min(start - 1, vh - 0.65 * r.height);
      const target = range(start - r.top, 0, start - end);
      doorShown += (target - doorShown) * (1 - Math.exp(-dt / 0.5));
      if (Math.abs(target - doorShown) < 0.0005) doorShown = target;
      doorW.style.setProperty('--dw', `${(33.33 + 66.67 * doorShown).toFixed(3)}%`);
    } else doorW.style.removeProperty('--dw');

    /* FX8 the close panel opens as a circle */
    const pr = closePanel.getBoundingClientRect();
    if (pr.bottom > 0 && pr.top < vh) {
      const rS = 100 * range(0.85 * vh - pr.top, 0, 0.6 * vh);
      const step = dt / 0.4;
      hv = hvWant > hv ? Math.min(hvWant, hv + step) : Math.max(hvWant, hv - step);
      const r = rS + (100 - rS) * (desk ? hv : 0);
      let tx = 50; let ty = 50;
      if (desk && mouseX >= pr.left && mouseX <= pr.right && mouseY >= pr.top && mouseY <= pr.bottom) {
        tx = clamp(((mouseX - pr.left) / pr.width) * 100, 30, 70);
        ty = clamp(((mouseY - pr.top) / pr.height) * 100, 30, 70);
      }
      setCircleTarget(tx, ty, now);
      const ct = clamp((now - cT0) / 400);
      ccx = lerp(cFrom[0], cTo[0], ct); ccy = lerp(cFrom[1], cTo[1], ct);
      closePanel.style.setProperty('--r', `${r.toFixed(2)}%`);
      closePanel.style.setProperty('--cx', `${ccx.toFixed(2)}%`);
      closePanel.style.setProperty('--cy', `${ccy.toFixed(2)}%`);
      const mp = range(vh - pr.top, 0, vh + pr.height);
      closeMedia.style.setProperty('--my', `${(33.333 * mp).toFixed(3)}%`);
    }

    /* E2 relief drifts with the pointer on the cover */
    if (coverOn && desk) {
      artX += (ptrX * 8 - artX) * 0.05;
      artY += (ptrY * 8 - artY) * 0.05;
      coverArt.setAttribute('transform', `translate(${artX.toFixed(2)} ${artY.toFixed(2)})`);
    }
  };

  const finalStates = () => {
    [heroMedia, stmt, ...handoffs.map((h) => h[0])].forEach((el) => { el.style.transform = ''; el.style.translate = ''; });
    blurs.forEach((m) => { m.style.filter = ''; m.style.opacity = ''; });
    reliefs.forEach((r) => r.style.removeProperty('--rd'));
    wds.forEach((w) => { w.style.opacity = ''; });
    [reelCard, reelIn, reelHead].forEach((el) => { el.style.transform = ''; el.style.clipPath = ''; el.style.opacity = ''; el.style.visibility = ''; });
    if (!PHONE) reelCard.style.clipPath = 'none';
    closePanel.style.removeProperty('--r');
    doorW.style.removeProperty('--dw');
    vids.forEach((o) => { o.v.pause(); o.playing = false; });
    hero.classList.add('settled');
    clStatic();
    revealTargets().forEach(reveal);
  };

  const loop = (t) => {
    if (lenis) lenis.raf(t);
    if (tween) tween(t);
    barsTick(scrollY);
    scenes(t);
    cursorTick(t);
    requestAnimationFrame(loop);
  };

  /* resize and preference changes */
  let lastW = innerWidth;
  const onResize = () => {
    vh = innerHeight;
    vw = innerWidth;
    PHONE = phoneQ.matches;
    if (innerWidth !== lastW) { lastW = innerWidth; if (!RM) resplit(); }
    setupLenis();
    clLayout();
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
  clLayout();
  if (!RM && !SAVE) vids.filter((o) => o.v.hasAttribute('data-eager')).forEach(loadVid);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Promise.race([d.fonts ? d.fonts.ready : Promise.resolve(), wait(1200)]).then(() => {
    if (!RM) { resplit(); wordEls.forEach(splitWords); }
    wds = RM ? [] : $$('.wd', quoteQ);
    placeMark();
    clLayout();
    startIntro();
    const hashDlg = location.hash && d.getElementById(location.hash.slice(1));
    if (hashDlg && hashDlg.tagName === 'DIALOG' && hashDlg.classList.contains('outline')) {
      history.replaceState(null, '', base());
      showOutline(hashDlg, null, true);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (RM) { finalStates(); return; }
      revealTargets().forEach((el) => revealIO.observe(el));
      $$('.outs').forEach((o) => outsIO.observe(o));
    }));
  });
  requestAnimationFrame(loop);
})();
