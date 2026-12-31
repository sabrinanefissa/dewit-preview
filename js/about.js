/* About page motion. Everything here only changes how content that is
   already on the page is shown; with reduced motion nothing is armed and
   every end state stands. */
(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var wide = matchMedia("(min-width: 768px)");
  var root = document.documentElement;
  function vh() { return window.innerHeight; }

  /* the story sits on the cream ground, so it takes ink like the other cream sections */
  var main = document.getElementById("main");
  if (main && main.querySelector(":scope > .ab-story")) {
    var iv = main.getAttribute("data-ivory");
    main.setAttribute("data-ivory", (iv ? iv + ", " : "") + ".ab-story");
  }

  /* display headings: every letter becomes its own piece so it can move;
     the heading keeps its words for screen readers through aria-label */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function letters(el) {
    if (!el || reduce) return;
    var n = 0;
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 1) { walk(c); return; }
        if (c.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        c.nodeValue.split(/(\s+)/).forEach(function (t) {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(" ")); return; }
          var w = document.createElement("span"); w.className = "ab-wd"; w.setAttribute("aria-hidden", "true");
          t.split("").forEach(function (ch) {
            var s = document.createElement("span"); s.className = "ab-ch"; s.textContent = ch;
            s.style.setProperty("--c", n++);
            s.style.setProperty("--sy", (rnd() * 1.5 - 0.75).toFixed(2));
            s.style.setProperty("--sr", (rnd() * 24 - 12).toFixed(1) + "deg");
            w.appendChild(s);
          });
          frag.appendChild(w);
        });
        node.replaceChild(frag, c);
      });
    })(el);
    el.classList.add("ab-split");
  }
  var heroH = document.querySelector(".ab-portrait__h");
  var mediaHead = document.querySelector(".ab-media__h");
  var closeHead = document.querySelector(".foot .spk-close--type .spk-close__h");
  var credItems = document.querySelectorAll(".ab-creds__list li");
  [heroH, mediaHead, document.querySelector(".ab-story__h"), closeHead].forEach(letters);

  /* the story heading: each line sized so it runs the full width */
  var story = document.querySelector(".ab-story");
  var storyH = story && story.querySelector(".ab-story__h");
  function fitStory() {
    if (!storyH) return;
    var lines = storyH.querySelectorAll(".ab-line");
    if (!wide.matches) { lines.forEach(function (l) { l.style.fontSize = ""; }); return; }
    var w = storyH.clientWidth;
    lines.forEach(function (l) {
      l.style.fontSize = "";
      var lw = l.getBoundingClientRect().width, fs = parseFloat(getComputedStyle(l).fontSize);
      if (lw > 0) l.style.fontSize = (fs * w / lw).toFixed(2) + "px";
    });
  }

  /* the close heading: one line, never wider than the column */
  var closeH = document.querySelector(".foot .spk-close--type .spk-close__h");
  function fitClose() {
    if (!closeH) return;
    closeH.style.fontSize = "";
    var w = closeH.parentNode.clientWidth, lw = closeH.getBoundingClientRect().width;
    if (lw > w) closeH.style.fontSize = (parseFloat(getComputedStyle(closeH).fontSize) * w / lw).toFixed(2) + "px";
  }

  function fit() { fitStory(); fitClose(); }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  addEventListener("resize", fit);

  /* the ways: hover or focus on a name shows its photo */
  var ways = document.querySelector(".ab-ways");
  var hold = null;
  if (ways) {
    ways.querySelectorAll(".ab-way").forEach(function (li) {
      var i = li.getAttribute("data-i"), a = li.querySelector(".ab-way__t");
      function on() { hold = i; ways.setAttribute("data-active", i); }
      function off() { hold = null; if (reduce) return; scrollWays(); }
      if (!a) return;
      a.addEventListener("pointerenter", on); a.addEventListener("pointerleave", off);
      a.addEventListener("focus", on); a.addEventListener("blur", off);
    });
  }
  function scrollWays() {
    if (!ways || hold !== null || !wide.matches) return;
    var r = ways.getBoundingClientRect(), span = r.height - vh();
    var p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    var i = String(Math.min(2, Math.floor(p * 3)));
    if (ways.getAttribute("data-active") !== i) ways.setAttribute("data-active", i);
  }

  if (reduce) return;
  root.classList.add("ab-motion");

  /* the opening: letters land, the photo opens, the figures count up */
  var hero = document.querySelector(".ab-portrait");
  function count(el) {
    var txt = el.textContent, m = txt.match(/^([\d,]+)(.*)$/);
    if (!m) return;
    var end = parseInt(m[1].replace(/,/g, ""), 10), comma = m[1].indexOf(",") > -1, t0 = performance.now();
    (function step(t) {
      var p = Math.min(1, (t - t0) / 1100), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
      el.textContent = (comma ? v.toLocaleString("en-US") : String(v)) + m[2];
      if (p < 1) requestAnimationFrame(step); else el.textContent = txt;
    })(t0);
  }
  function revealPortrait() {
    hero.classList.add("is-in");
    hero.querySelectorAll(".ab-portrait__n").forEach(count);
  }
  if (hero) {
    if (root.classList.contains("has-cover")) window.addEventListener("coverdone",revealPortrait,{once:true});
    else requestAnimationFrame(revealPortrait);
  }

  /* anything marked to open as it is reached: photos wipe open, headings
     drop their letters into place */
  var openers = [].slice.call(document.querySelectorAll(
    ".ab-creds__photo, .ab-story__photo, .ab-story__h, .ab-story__copy, .ab-ways__pin, .foot .spk-close--type .spk-close__h, .foot .spk-close--type .spk-close__inner"));
  openers.forEach(function (el) { el.classList.add("ab-open"); });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -18% 0px" });
    openers.forEach(function (el) { io.observe(el); });
  } else openers.forEach(function (el) { el.classList.add("is-in"); });

  /* as seen on: the logos run in two rows, opposite ways */
  var row = document.querySelector(".ab-media__row");
  if (row) {
    [].slice.call(row.children).forEach(function (li) {
      var c = li.cloneNode(true); c.setAttribute("aria-hidden", "true"); row.appendChild(c);
    });
    row.classList.add("is-run");
    var back = row.cloneNode(true);
    back.classList.add("is-back"); back.setAttribute("aria-hidden", "true");
    row.parentNode.insertBefore(back, row.nextSibling);
  }

  /* credentials: every line slides in from its own side and takes its ink */
  var creds = document.querySelector(".ab-creds");
  var credLines = [].slice.call(credItems);
  if (creds) creds.classList.add("is-armed");

  /* the quote: each word from part ink to full as it is read */
  var qp = document.querySelector(".quote--bg .quote__q p"), words = [];
  if (qp) {
    (function split(node) {
      [].slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.nodeValue.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
            var s = document.createElement("span"); s.className = "ab-w"; s.textContent = t;
            frag.appendChild(s); words.push(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) split(n);
      });
    })(qp);
  }

  var drifters = [].slice.call(document.querySelectorAll(".ab-creds__photo img, .ab-media__photo img, .ab-story__photo img, .quote--bg .quote__bg img"));
  var tick = false;
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  function frame() {
    tick = false;
    var h = vh(), y = window.scrollY;
    /* the opening sinks back like a card as the next section covers it */
    if (hero && wide.matches) {
      var hp = clamp(y / h);
      hero.style.setProperty("--lift", hp.toFixed(3));
    }
    credLines.forEach(function (li, i) {
      var r = li.getBoundingClientRect(), p = clamp((h * 0.95 - r.top) / (h * 0.45));
      li.style.setProperty("--x", ((1 - p) * (i % 2 ? 14 : -14)).toFixed(2) + "vw");
      li.classList.toggle("is-ink", p > 0.75);
    });
    if (mediaHead) {
      var mr = mediaHead.getBoundingClientRect();
      mediaHead.style.setProperty("--k", (1 - clamp((h - mr.top) / (h * 0.75))).toFixed(3));
    }
    drifters.forEach(function (im) {
      var r = im.parentNode.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h) return;
      im.style.setProperty("--py", (((r.top + r.height / 2) / h - 0.5) * -7).toFixed(2) + "%");
    });
    scrollWays();
    if (words.length) {
      var q = qp.getBoundingClientRect();
      var k = clamp((h * 0.8 - q.top) / (h * 0.45)) * (words.length + 1);
      words.forEach(function (w, i) { w.style.setProperty("--o", k > i ? "1" : ".7"); });
    }
  }
  function ask() { if (!tick) { tick = true; requestAnimationFrame(frame); } }
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  frame();
})();
