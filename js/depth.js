/* Depth: 2.5D parallax for the hero (phone tilt, mouse, scroll) and scroll-linked drift for the section scenery.
   No libraries, no WebGL: one requestAnimationFrame loop that only runs while something is moving. */
(function () {
  'use strict';
  var hero = document.getElementById('utama');
  if (!hero || !(window.CSS && CSS.supports && CSS.supports('translate', '1px'))) return;   // very old browsers just get the flat card

  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  // Reduce Motion: keep the depth, but at 40% strength
  var K = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 0.4 : 1;

  // ---------------------------------------------------------------- hero layers: [element, x px, y px (tilt), y px (scroll)]
  // far things move least, near things most (and the other way round when the phone tilts)
  var layers = [];
  function add(sel, x, y, s) { $$(sel).forEach(function (el) { layers.push({ el: el, x: x, y: y, s: s }); }); }
  add('#vid-sky', -5, -4, 18);          // sky: far
  add('.scene-static', -11, -7, 56);    // painted scenery and the couple: middle
  add('.scene-live', -11, -7, 56);      //   (same depth so the couple stay on their path)
  add('.htitle', 9, 6, -30);            // names: near
  add('.curtain', 6, 0, 0);             // curtains hang closest to you

  var cx = 0, cy = 0, tx = 0, ty = 0, sp = 0, running = false, heroOn = true;
  function paint() {
    for (var i = 0; i < layers.length; i++) {
      var l = layers[i];
      l.el.style.translate = (cx * l.x * K).toFixed(2) + 'px ' + (cy * l.y * K + sp * l.s * K).toFixed(2) + 'px';
    }
  }
  function frame() {
    cx += (tx - cx) * 0.09; cy += (ty - cy) * 0.09;     // glide toward the target so it never feels jittery
    paint();
    if (heroOn && (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002)) requestAnimationFrame(frame); else running = false;
  }
  function kick() { if (!running && heroOn && !document.hidden) { running = true; requestAnimationFrame(frame); } }

  // ---------------------------------------------------------------- scroll: hero layers + section scenery
  var secEls = [], visible = [], ticking = false;
  // --dy is set on the section itself; the washes, corners, cards and headings inside read it (see depth.css)
  $$('.sec').forEach(function (sec) { secEls.push({ sec: sec, els: [sec] }); });
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.pageYOffset, h = hero.offsetHeight || 1;
      sp = clamp(y / h, 0, 1);
      if (heroOn) { paint(); }
      var vh = window.innerHeight;
      for (var i = 0; i < visible.length; i++) {
        var r = visible[i].sec.getBoundingClientRect();
        var dy = clamp((r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2), -1, 1) * K;
        for (var j = 0; j < visible[i].els.length; j++) visible[i].els[j].style.setProperty('--dy', dy.toFixed(3));
      }
    });
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (en.target === hero) { heroOn = en.isIntersecting; if (heroOn) { paint(); kick(); } return; }
        var item = secEls.filter(function (s) { return s.sec === en.target; })[0];
        var at = visible.indexOf(item);
        if (en.isIntersecting && at < 0) visible.push(item); else if (!en.isIntersecting && at > -1) visible.splice(at, 1);
      });
      onScroll();
    }, { rootMargin: '60px 0px' });
    io.observe(hero); secEls.forEach(function (s) { io.observe(s.sec); });
  } else { visible = secEls; }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

  // ---------------------------------------------------------------- tilt: phone gyroscope, or mouse on a computer
  var base = null, gyro = false;
  function onOrient(e) {
    if (e.gamma == null || e.beta == null || window.innerWidth > window.innerHeight) return;   // portrait only
    if (base === null) base = e.beta;
    base += (e.beta - base) * 0.004;                    // the way you hold the phone slowly becomes "neutral"
    tx = clamp(e.gamma / 22, -1, 1); ty = clamp((e.beta - base) / 22, -1, 1);
    kick();
  }
  function listen() { if (gyro) return; gyro = true; window.addEventListener('deviceorientation', onOrient, true); }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || gyro) return;
    tx = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1); ty = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1); kick();
  }, { passive: true });

  var DOE = window.DeviceOrientationEvent;
  if (DOE) {
    listen();   // Android and desktop send motion straight away; on iPhone nothing arrives until the guest says yes
    if (typeof DOE.requestPermission === 'function') {
      // iPhone: motion needs a yes from the guest, asked on the very first tap (the tap on the window)
      var btn = document.getElementById('open-btn'), asked = false;
      if (btn) btn.addEventListener('click', function () {
        if (asked) return; asked = true;
        try { var pr = DOE.requestPermission(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
      });
    }
  }
  onScroll();
})();
