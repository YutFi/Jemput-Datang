/* Jemputan Walimatul Urus · Insyirah & Afif — behaviour
   (window intro, reveal-on-scroll, countdown, language, ambient sound, video control) */
(function () {
  'use strict';

  // ---------------------------------------------------------------- settings
  var EVENT_AT = '2027-04-10T11:00:00+08:00';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var NS = 'http://www.w3.org/2000/svg';
  // iPhone "Reduce Motion" is switched on by many people, so it only tones the intro down (see css);
  // it no longer turns the animations and videos off.
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);   // only used to slow the auto-slide

  var kad = $('#kad'), hero = $('#utama'), bar = $('#bar'), petals = $('#petals');
  var state = { lang: 'ms', big: false, music: false, guest: null };

  // small seeded random so the falling petals are the same on every visit
  var seed = 11; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  // ---------------------------------------------------------------- guest name (?to=Nama)
  try { var q = new URLSearchParams(location.search).get('to'); if (q) state.guest = q; } catch (e) {}
  function paintGuest() {
    var t = state.guest || (state.lang === 'en' ? 'Honoured guest' : 'Tetamu yang dihormati');
    $$('[data-guest]').forEach(function (el) { el.textContent = t; });
  }

  // ---------------------------------------------------------------- language + text size
  function paintLang() {
    var en = state.lang === 'en';
    kad.classList.toggle('lang-en', en); kad.classList.toggle('lang-ms', !en);
    document.documentElement.lang = en ? 'en' : 'ms';
    $('#lang-label').textContent = en ? 'BM' : 'EN';
    $('#b-lang').setAttribute('aria-label', en ? 'Tukar ke Bahasa Melayu' : 'Switch to English');
    $('#open-btn').setAttribute('aria-label', en ? 'Open the window' : 'Buka tingkap jemputan');
    paintGuest(); paintMusic();
  }
  $('#b-lang').addEventListener('click', function () { state.lang = state.lang === 'en' ? 'ms' : 'en'; paintLang(); });
  $('#b-big').addEventListener('click', function () {
    state.big = !state.big; kad.classList.toggle('big', state.big);
    var b = $('#b-big'); b.classList.toggle('on', state.big); b.setAttribute('aria-pressed', state.big);
    b.setAttribute('aria-label', state.big ? 'Kecilkan tulisan' : 'Besarkan tulisan');
  });

  // ---------------------------------------------------------------- reveal on scroll
  var rv = $$('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (e) { io.observe(e); });
  } else { rv.forEach(function (e) { e.classList.add('in'); }); }

  // ---------------------------------------------------------------- countdown
  var target = new Date(EVENT_AT).getTime();
  var day0 = new Date(target); day0.setHours(0, 0, 0, 0); day0 = day0.getTime();
  function pad(n) { return String(n).padStart(2, '0'); }
  function tickCountdown() {
    var now = Date.now(), s = Math.max(0, Math.floor((target - now) / 1000));
    var d = Math.floor(s / 86400); s -= d * 86400; var h = Math.floor(s / 3600); s -= h * 3600; var m = Math.floor(s / 60); s -= m * 60;
    $('#cd-d').textContent = d; $('#cd-h').textContent = pad(h); $('#cd-m').textContent = pad(m); $('#cd-s').textContent = pad(s);
    $('#cd-before').hidden = !(now < day0);
    $('#cd-today').hidden = !(now >= day0 && now < day0 + 86400000);
    $('#cd-after').hidden = !(now >= day0 + 86400000);
  }
  tickCountdown(); setInterval(tickCountdown, 1000);

  // ---------------------------------------------------------------- sound: background song + synthesised knock/whoosh effects
  var ctx;
  function startAudio() {   // WebAudio context for the knock / whoosh effects (needs a user gesture)
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') { var rp = ctx.resume(); if (rp && rp.catch) rp.catch(function () {}); }
    } catch (e) {}
  }
  // Background song (assets/audio/satu-shaf.mp3). Browsers block sound until the visitor interacts, so we try to
  // play straight away and, if blocked, start on the very first tap/click/key (the tap-to-open window is the usual one).
  var bgm = $('#bgm'), musicWanted = true;   // musicWanted: false once the visitor switches the music off
  var GESTURES = ['pointerdown', 'touchend', 'click', 'keydown'];
  function playMusic() {
    if (!bgm || !musicWanted) return;
    var pr; try { pr = bgm.play(); } catch (e) {}
    if (pr && pr.then) pr.then(function () { state.music = true; paintMusic(); unarm(); }, function () { state.music = false; paintMusic(); });
  }
  function onGesture(e) { if (e && e.target && e.target.closest && e.target.closest('#b-music')) return; playMusic(); }
  function arm() { GESTURES.forEach(function (t) { document.addEventListener(t, onGesture, true); }); }
  function unarm() { GESTURES.forEach(function (t) { document.removeEventListener(t, onGesture, true); }); }
  function setMusic(on) {
    musicWanted = on;
    if (!bgm) return;
    if (on) { arm(); playMusic(); } else { bgm.pause(); state.music = false; paintMusic(); }
  }
  function paintMusic() {
    var en = state.lang === 'en';
    $('#b-music').setAttribute('aria-label', state.music ? (en ? 'Stop music' : 'Hentikan muzik') : (en ? 'Play music' : 'Mainkan muzik'));
    $('#disc-spin').classList.toggle('spin', state.music);
    if (state.music) hideHint();
  }
  // "Ketuk untuk dengar muzik": iPhones only start sound after a tap, so if the song isn't playing once the card has
  // opened, a small bubble points at the music disc. It goes away on a tap, when music starts, or after a few seconds.
  var hintEl = $('#music-hint'), hintTimer;
  function showHint() {
    if (!hintEl || state.music || !musicWanted) return;
    hintEl.hidden = false; hintEl.classList.remove('out'); $('#b-music').classList.add('attn');
    clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, 9000);
  }
  function hideHint() {
    if (!hintEl || hintEl.hidden) return;
    clearTimeout(hintTimer); $('#b-music').classList.remove('attn'); hintEl.classList.add('out');
    setTimeout(function () { hintEl.hidden = true; }, 500);
  }
  if (hintEl) hintEl.addEventListener('click', function () { setMusic(true); hideHint(); });
  $('#b-music').addEventListener('click', function () { setMusic(!(musicWanted && !bgm.paused)); });
  if (bgm) {
    bgm.volume = 0.7;
    bgm.addEventListener('play', function () { state.music = true; paintMusic(); });
    bgm.addEventListener('pause', function () { if (!document.hidden) { state.music = false; paintMusic(); if (musicWanted) arm(); } });
    // pause while the tab / app is in the background, resume when the guest comes back
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (!bgm.paused) bgm.pause(); } else if (musicWanted) { arm(); playMusic(); }
    });
    window.addEventListener('pageshow', function () { if (musicWanted) { arm(); playMusic(); } });
    arm(); playMusic();   // try to autoplay right now; falls back to the first tap
  }
  // two soft wooden knocks on the shutters + a gentle whoosh as they swing open
  function knockSound() {
    if (!ctx) return;
    try {
      var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(92, t + 0.09);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.2);
      var nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate), d = nb.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      var ns = ctx.createBufferSource(); ns.buffer = nb; var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.2;
      var ng = ctx.createGain(); ng.gain.value = 0.45; ns.connect(f); f.connect(ng); ng.connect(ctx.destination); ns.start(t);
    } catch (e) {}
  }
  function whooshSound() {
    if (!ctx) return;
    try {
      var t = ctx.currentTime, len = 1.4, nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate), d = nb.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      var ns = ctx.createBufferSource(); ns.buffer = nb; var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.9);
      var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      ns.connect(f); f.connect(g); g.connect(ctx.destination); ns.start(t); ns.stop(t + len);
    } catch (e) {}
  }
  // ---------------------------------------------------------------- the window: knock, knock... then it opens
  var openingEl = $('#opening'), roomEl = $('#room'), ringsEl = $('#rings'), openBtn = $('#open-btn'), began = false;
  function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
  function ring(x, y, delay) {
    setTimeout(function () {
      var r = document.createElement('span'); r.className = 'ring'; r.style.left = x + 'px'; r.style.top = y + 'px';
      ringsEl.appendChild(r); setTimeout(function () { r.remove(); }, 1100);
    }, delay);
  }
  function knock(delay, x, y) {
    setTimeout(function () {
      openingEl.classList.remove('knock'); void openingEl.offsetWidth; openingEl.classList.add('knock');
      knockSound(); vibrate(22);
    }, delay);
    ring(x, y, delay);
  }
  // scroll lock that also holds on iOS Safari (where overflow:hidden alone is ignored)
  var locked = true;
  function stopScroll(e) { if (locked && e.cancelable) e.preventDefault(); }
  document.addEventListener('touchmove', stopScroll, { passive: false });
  document.addEventListener('wheel', stopScroll, { passive: false });
  document.addEventListener('keydown', function (e) { if (locked && [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home'].indexOf(e.key) > -1) e.preventDefault(); });
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
  window.scrollTo(0, 0);
  function unlock() { locked = false; document.documentElement.classList.remove('is-locked'); document.body.classList.remove('is-locked'); }

  // After the names have been written, the card slides down on its own to the invitation text.
  // Own requestAnimationFrame easing (CSS smooth-scroll is inconsistent on iOS Safari). Any touch, wheel,
  // key or manual scroll by the guest cancels it at once. Runs with Reduce Motion too, just a little slower.
  var AUTO_WAIT = 5200, AUTO_MS = 2600, autoTimer = 0, autoRaf = 0, autoY = 0, autoOn = false;
  var CANCEL_EV = ['touchstart', 'pointerdown', 'mousedown', 'wheel', 'keydown'];
  function stopAuto() {
    clearTimeout(autoTimer); cancelAnimationFrame(autoRaf); autoOn = false;
    CANCEL_EV.forEach(function (t) { window.removeEventListener(t, stopAuto, true); });
    window.removeEventListener('scroll', onAutoScroll);
    document.documentElement.style.scrollBehavior = '';
  }
  function onAutoScroll() { if (autoOn && Math.abs(window.pageYOffset - autoY) > 3) stopAuto(); }   // moved by something other than us
  function armAutoSlide() {
    if (window.pageYOffset > 40) return;                       // already scrolled (e.g. page restored)
    CANCEL_EV.forEach(function (t) { window.addEventListener(t, stopAuto, { capture: true, passive: true }); });
    autoTimer = setTimeout(slideDown, AUTO_WAIT);
  }
  function slideDown() {
    var next = $('#s1'); if (!next) return stopAuto();
    var from = window.pageYOffset, to = Math.round(next.getBoundingClientRect().top + from - 12), dist = to - from;
    if (dist < 40) return stopAuto();
    var dur = reduceMotion ? AUTO_MS + 600 : AUTO_MS, t0 = 0;
    autoOn = true; autoY = from;
    document.documentElement.style.scrollBehavior = 'auto';
    window.addEventListener('scroll', onAutoScroll, { passive: true });
    function ease(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }   // easeInOutCubic: starts and ends softly
    function step(ts) {
      if (!autoOn) return;
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      autoY = Math.round(from + dist * ease(p));
      window.scrollTo(0, autoY);
      if (p < 1) autoRaf = requestAnimationFrame(step); else stopAuto();
    }
    autoRaf = requestAnimationFrame(step);
  }
  function beginOpen(ev) {
    if (began) return; began = true;
    startAudio(); playMusic();
    var sky = $('#vid-sky');   // in case autoplay was blocked before the first tap (a tap lets iOS start it)
    if (sky && sky.paused && !saveData) playVideo(sky);
    var box = openingEl.getBoundingClientRect(), cx = ev && ev.clientX ? ev.clientX : box.left + box.width / 2, cy = ev && ev.clientY ? ev.clientY : box.top + box.height / 2;
    var x = Math.min(Math.max(cx - box.left, 20), box.width - 20), y = Math.min(Math.max(cy - box.top, 20), box.height - 20);
    hero.classList.add('is-knocking');
    knock(0, x, y); knock(380, x + 5, y + 4);                      // knock ... knock
    setTimeout(function () {                                         // the latch gives, the shutters swing open and light comes in
      openingEl.classList.remove('knock'); hero.classList.add('is-opening'); whooshSound(); vibrate([30, 40, 70]);
    }, 1150);
    setTimeout(function () { hero.classList.add('is-through'); }, 2650);                                    // camera moves through the window
    setTimeout(function () { hero.classList.add('is-opened'); bar.classList.add('on'); petals.classList.add('on'); setTimeout(showHint, 700);
      burst(hero, { petals: 7 }); }, 3500); // names are written, the couple arrive
    setTimeout(function () { burst(hero, { sparks: 11, area: [.08, .08, .92, .3] }); }, 6700);   // gold shimmer as the names finish
    setTimeout(function () { unlock(); armAutoSlide(); }, 3800);
    setTimeout(function () { roomEl.hidden = true; }, 5800);
  }
  openBtn.addEventListener('click', beginOpen);

  // ---------------------------------------------------------------- falling petals + butterflies (decorative)
  (function dressUpPetals() {
    var html = '', i;
    for (i = 0; i < 12; i++) {
      var left = Math.round(rnd() * 96), big = i % 3 === 0, size = big ? 14 + Math.round(rnd() * 8) : 9 + Math.round(rnd() * 4);
      var dur = (13 + rnd() * 11).toFixed(1), del = (-rnd() * 24).toFixed(1), sw = (2.6 + rnd() * 3.6).toFixed(1), op = rnd() < .5 ? 1 : .85;
      var inner = big
        ? '<svg class="sw" style="animation-duration:' + sw + 's" width="' + size + '" height="' + size + '" viewBox="-12 -12 24 24"><use href="#blossom" transform="scale(1.1)"/></svg>'
        : '<svg class="sw" style="animation-duration:' + sw + 's" width="' + size + '" height="' + size + '" viewBox="0 0 24 24"><path d="M12 2 C17 6 17 15 12 22 C7 15 7 6 12 2 Z" fill="#fff" stroke="#D8E0D4" stroke-width=".8"/><path d="M12 5 C13.5 9 13.5 14 12 19" stroke="#EEF1EA" stroke-width=".8" fill="none"/></svg>';
      html += '<span class="jf" style="left:' + left + '%;opacity:' + op + ';animation-duration:' + dur + 's;animation-delay:' + del + 's">' + inner + '</span>';
    }
    [['28%', 30, -4, '#CFE3EA'], ['62%', 36, -18, '#F2D6D1']].forEach(function (b) {
      html += '<span class="bf" style="top:' + b[0] + ';animation-duration:' + b[1] + 's;animation-delay:' + b[2] + 's"><svg width="34" height="28" viewBox="0 0 30 24"><path class="wl" d="M15 12 C8 0 0 3 3 10 C0 17 8 22 15 12 Z" fill="' + b[3] + '" stroke="#9FB0A8" stroke-width=".6" opacity=".9"/><path class="wr" d="M15 12 C22 0 30 3 27 10 C30 17 22 22 15 12 Z" fill="' + b[3] + '" stroke="#9FB0A8" stroke-width=".6" opacity=".9"/><rect x="14.2" y="6" width="1.6" height="13" rx=".8" fill="#5B5146"/></svg></span>';
    });
    petals.innerHTML = html;
  })();

  // ---------------------------------------------------------------- looping videos: play only while on screen (saves battery).
  // If the phone refuses to play them (iPhone Low Power Mode, data saver, some in-app browsers),
  // the poster gets the "still" class and drifts slowly instead (see .still in css).
  function playVideo(v) {
    v.muted = true; v.defaultMuted = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    var p; try { p = v.play(); } catch (e) { v.classList.add('still'); return; }
    if (p && p.then) p.then(function () { v.classList.remove('still'); }, function () { v.classList.add('still'); });
  }
  (function videos() {
    var vids = $$('video');
    vids.forEach(function (v) {
      v.addEventListener('playing', function () { v.classList.remove('still'); });
      // stays paused although it should be playing (Low Power Mode can block without an error)
      setTimeout(function () { if (v.paused && !document.hidden) { var r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) v.classList.add('still'); } }, 2500);
    });
    if (saveData) { vids.forEach(function (v) { v.pause(); v.removeAttribute('autoplay'); v.classList.add('still'); }); return; }
    var play = playVideo;
    if (!('IntersectionObserver' in window)) { vids.forEach(play); return; }
    var vio = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { if (en.isIntersecting) play(en.target); else en.target.pause(); });
    }, { rootMargin: '120px 0px' });
    vids.forEach(function (v) { vio.observe(v); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) vids.forEach(function (v) { v.pause(); });
      else vids.forEach(function (v) { var r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) play(v); });
    });
  })();

  // ---------------------------------------------------------------- a few quiet moments of petals / gold shimmer
  // Short bursts only (hero opening, the couple card, the thank-you, an RSVP "Hadir"). Elements animate transform/opacity
  // only, are capped at ~15, and are removed afterwards. Reduce Motion keeps them but with fewer, slower pieces.
  var reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), fxBusy = 0;
  function burst(host, o) {
    if (!host || document.hidden || saveData || fxBusy > 1) return;
    var layer = host.querySelector(':scope > .fx');
    if (!layer) { layer = document.createElement('div'); layer.className = 'fx'; layer.setAttribute('aria-hidden', 'true'); host.appendChild(layer); }
    var w = host.clientWidth, h = host.clientHeight, k = reduceMotion ? 0.45 : 1, html = '', i, maxT = 0;
    var np = Math.min(14, Math.round((o.petals || 0) * k)), ns = Math.min(12, Math.round((o.sparks || 0) * k));
    var a = o.area || [.05, .05, .95, .95], fall = Math.min(h, 760) * 0.9;
    for (i = 0; i < np; i++) {
      var s = 12 + Math.round(Math.random() * 10), d = 5 + Math.random() * 3, dl = Math.random() * 1.8; maxT = Math.max(maxT, d + dl);
      var body = i % 3 === 0
        ? '<use href="#blossom" transform="translate(12 12) scale(1.05)"/>'
        : '<path d="M12 2 C17 6 17 15 12 22 C7 15 7 6 12 2 Z" fill="#F7E3DF" stroke="#E2C3BD" stroke-width=".8"/>';
      html += '<span class="fx-p" style="--x:' + Math.round(Math.random() * Math.max(10, w - 24)) + 'px;--dx:' + Math.round(-50 + Math.random() * 100) + 'px;--h:' + Math.round(fall) +
        'px;--r:' + Math.round(180 + Math.random() * 200) + 'deg;--d:' + d.toFixed(1) + 's;--dl:' + dl.toFixed(1) + 's"><svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24">' + body + '</svg></span>';
    }
    for (i = 0; i < ns; i++) {
      var z = 10 + Math.round(Math.random() * 12), d2 = 2.2 + Math.random() * 1.2, dl2 = Math.random() * 2.2; maxT = Math.max(maxT, d2 + dl2);
      html += '<span class="fx-s" style="--x:' + Math.round(w * (a[0] + Math.random() * (a[2] - a[0]))) + 'px;--y:' + Math.round(h * (a[1] + Math.random() * (a[3] - a[1]))) +
        'px;--d:' + d2.toFixed(1) + 's;--dl:' + dl2.toFixed(1) + 's"><svg width="' + z + '" height="' + z + '" viewBox="0 0 20 20" fill="#E3BE6A"><use href="#sparkle"/></svg></span>';
    }
    if (!html) return;
    fxBusy++; layer.insertAdjacentHTML('beforeend', html);
    setTimeout(function () { layer.innerHTML = ''; fxBusy--; }, Math.ceil(maxT * 1000) + 300);
  }
  (function fxMoments() {
    if (!('IntersectionObserver' in window)) return;
    var moments = { s2: { petals: 8, sparks: 10, area: [.1, .12, .9, .88], wait: 1000 }, s10: { sparks: 12, area: [.1, .32, .9, .78], wait: 900 } };
    var mio = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        mio.unobserve(en.target); var m = moments[en.target.id];
        setTimeout(function () { burst(en.target, m); }, m.wait);
      });
    }, { threshold: 0.5 });
    Object.keys(moments).forEach(function (id) { var el = document.getElementById(id); if (el) mio.observe(el); });
  })();

  // ---------------------------------------------------------------- RSVP: opens a prefilled WhatsApp message to the bride's parents
  (function rsvp() {
    var form = $('#rsvp'); if (!form) return;
    var nameEl = $('#rsvp-name'), paxEl = $('#pax'), err = $('#rsvp-err'), yes = $('#rsvp-yes'), no = $('#rsvp-no'), segs = $$('.seg button', form);
    var pax = 1, to = segs[0].getAttribute('data-to'), toName = segs[0].getAttribute('data-nm');
    if (state.guest) nameEl.value = state.guest;
    function setPax(n) { pax = Math.max(1, Math.min(20, n)); paxEl.textContent = pax; links(); }
    function message(attending) {
      var en = state.lang === 'en', n = nameEl.value.trim();
      if (en) return attending
        ? 'Assalamualaikum ' + toName + '. This is ' + n + '. I would love to confirm that I will attend the wedding of Insyirah & Afif on Saturday, 10 April 2027, God willing. Number of guests: ' + pax + '. Thank you!'
        : 'Assalamualaikum ' + toName + '. This is ' + n + '. I am sorry to let you know that I am unable to attend the wedding of Insyirah & Afif on 10 April 2027. Congratulations and best wishes to the couple.';
      return attending
        ? 'Assalamualaikum ' + toName + '. Saya ' + n + ' ingin mengesahkan kehadiran ke Walimatul Urus Insyirah & Afif pada Sabtu, 10 April 2027, insya-Allah. Bilangan tetamu: ' + pax + ' orang. Terima kasih.'
        : 'Assalamualaikum ' + toName + '. Saya ' + n + ' ingin memaklumkan bahawa saya tidak dapat hadir ke Walimatul Urus Insyirah & Afif pada 10 April 2027. Mohon maaf, semoga majlis berjalan lancar. Doa restu untuk pengantin.';
    }
    function links() {
      yes.href = 'https://wa.me/' + to + '?text=' + encodeURIComponent(message(true));
      no.href = 'https://wa.me/' + to + '?text=' + encodeURIComponent(message(false));
    }
    function guard(e, attending) {
      if (!nameEl.value.trim()) {
        e.preventDefault(); err.hidden = false; nameEl.focus(); return false;
      }
      err.hidden = true; links();
      if (attending) burst($('#s8'), { petals: 14, sparks: 6, area: [.1, .1, .9, .9] });
      return true;
    }
    yes.addEventListener('click', function (e) { guard(e, true); });
    no.addEventListener('click', function (e) { guard(e, false); });
    nameEl.addEventListener('input', function () { if (nameEl.value.trim()) err.hidden = true; links(); });
    $('#pax-minus').addEventListener('click', function () { setPax(pax - 1); });
    $('#pax-plus').addEventListener('click', function () { setPax(pax + 1); });
    segs.forEach(function (b) {
      b.addEventListener('click', function () {
        segs.forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
        to = b.getAttribute('data-to'); toName = b.getAttribute('data-nm'); links();
      });
    });
    $('#b-lang').addEventListener('click', links);
    links();
  })();

  paintLang();
})();
