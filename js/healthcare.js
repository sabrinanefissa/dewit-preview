/* Healthcare page (/healthcare/). Each marked element comes up once as it
   enters the screen; the motion itself is CSS (css/healthcare.css).
   Reduced motion, Save-Data or no IntersectionObserver: nothing is
   hidden. Self-contained ES5, loaded with defer. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var save = !!(navigator.connection && navigator.connection.saveData);
  if (reduce || save || !("IntersectionObserver" in window)) return;

  var els = [].slice.call(document.querySelectorAll("[data-rv]"));
  if (!els.length) return;
  var root = document.documentElement;

  /* anything already above the fold line stays visible from the start */
  els.forEach(function (el) {
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) el.classList.add("in");
  });
  root.classList.add("hc-on");

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  els.forEach(function (el) { if (!el.classList.contains("in")) io.observe(el); });

  /* a late check: nothing in view is ever left hidden */
  window.addEventListener("load", function () {
    setTimeout(function () {
      els.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("in");
      });
    }, 1200);
  });
})();
