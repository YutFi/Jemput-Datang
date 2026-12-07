/* Jemputan Walimatul Urus · Insyirah & Afif — behaviour
   (window intro, reveal-on-scroll, countdown, language, guestbook, ambient sound, video control) */
(function () {
  'use strict';

  // ---------------------------------------------------------------- settings
  var UCAPAN_API = 'TAMPAL_URL_WEB_APP_DI_SINI';   // Google Apps Script web-app URL for the guestbook (optional)
  var EVENT_AT = '2027-04-10T11:00:00+08:00';
  var DEFAULT_WISHES = [
    { name: 'Contoh: Keluarga Pak Long', msg: 'Selamat pengantin baru! Semoga bahagia hingga ke Jannah.' },
    { name: 'Contoh: Rakan sekerja', msg: 'Barakallahu lakuma. Semoga dipermudahkan segala urusan.' }
  ];

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var NS = 'http://www.w3.org/2000/svg';
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;

  var kad = $('#kad'), hero = $('#utama'), bar = $('#bar'), petals = $('#petals');
  var state = { lang: 'ms', big: false, music: false, guest: null, wishes: [] };

  // small seeded random so the painted scenery is the same on every visit
  var seed = 11; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

  // ---------------------------------------------------------------- painted grass + meadow flowers
  (function paintScenery() {
    var grass = $('#grass'), meadow = $('#meadow'), d = '';
    for (var i = 0; i < 90; i++) {
      var x = Math.round(rnd() * 480), y = 640 + Math.round(rnd() * 220), s = rnd() < .5 ? 1 : -1;
      d += 'M' + x + ' ' + y + ' q' + (s * 2) + ' -10 ' + (-s * 3) + ' -16 ';
    }
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); grass.appendChild(p);
    var cols = ['#FFF4D6', '#F4D9D5', '#FFFFFF'];
    for (var j = 0; j < 40; j++) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', Math.round(40 + rnd() * 400)); c.setAttribute('cy', 800 + Math.round(rnd() * 60));
      c.setAttribute('r', (2.2 + Math.round(rnd() * 2) * 0.6).toFixed(1)); c.setAttribute('fill', cols[Math.floor(rnd() * 3)]);
      meadow.appendChild(c);
    }
  })();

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
    $('#f-name').placeholder = en ? 'Your name' : 'Nama anda';
    $('#f-msg').placeholder = en ? 'Write your prayers and wishes for the couple' : 'Tulis doa dan ucapan untuk pengantin';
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
  if ('IntersectionObserver' in window && !reduceMotion) {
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

  // ---------------------------------------------------------------- guestbook
  var live = UCAPAN_API.indexOf('http') === 0;
  state.wishes = live ? [] : DEFAULT_WISHES.slice();
  function paintWishes(fresh) {
    var box = $('#wishes'); box.textContent = '';
    state.wishes.forEach(function (w, i) {
      var row = document.createElement('div'); row.className = 'wish';
      if (!(fresh && i === 0)) row.style.animation = 'none';
      var av = document.createElement('span'); av.className = 'av';
      av.textContent = ((w.name.replace('Contoh: ', '').trim()[0]) || '?').toUpperCase();
      var tx = document.createElement('span'); tx.className = 'tx';
      var b = document.createElement('b'); b.textContent = w.name; var m = document.createElement('span'); m.textContent = w.msg;
      tx.appendChild(b); tx.appendChild(m); row.appendChild(av); row.appendChild(tx); box.appendChild(row);
    });
  }
  paintWishes();
  if (live) fetch(UCAPAN_API).then(function (r) { return r.json(); }).then(function (d) {
    if (d && d.ok && Array.isArray(d.wishes)) { state.wishes = d.wishes.map(function (w) { return { name: String(w.name || ''), msg: String(w.msg || '') }; }); paintWishes(); }
  }).catch(function () {});
  $('#f-send').addEventListener('click', function () {
    var nEl = $('#f-name'), mEl = $('#f-msg'), n = nEl.value.trim(), m = mEl.value.trim();
    if (!n || !m) { (n ? mEl : nEl).focus(); return; }
    state.wishes.unshift({ name: n, msg: m }); nEl.value = ''; mEl.value = ''; paintWishes(true);
    if (!live) return;
    fetch(UCAPAN_API, { method: 'POST', body: JSON.stringify({ name: n, msg: m }) }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) throw new Error('fail');
    }).catch(function () {
      state.wishes = state.wishes.filter(function (w) { return !(w.name === n && w.msg === m); }); paintWishes(); nEl.value = n; mEl.value = m;
      alert(state.lang === 'en' ? 'Sorry, your message could not be sent. Please try again.' : 'Maaf, ucapan anda tidak dapat dihantar. Sila cuba lagi.');
    });
  });

  // ---------------------------------------------------------------- ambient sound (synthesised, no audio files)
  var ctx, master, birdT, songT;
  function startAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
      var buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), ch = buf.getChannelData(0);
      for (var i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      var noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
      var wg = ctx.createGain(); wg.gain.value = 0.035; noise.connect(bp); bp.connect(wg); wg.connect(master); noise.start();
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.12; var lg = ctx.createGain(); lg.gain.value = 0.02; lfo.connect(lg); lg.connect(wg.gain); lfo.start();
      var chirp = function () {
        var n = 2 + Math.floor(Math.random() * 3), t0 = ctx.currentTime, base = 2600 + Math.random() * 1400;
        for (var k = 0; k < n; k++) {
          var o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + k * 0.16;
          o.type = 'sine'; o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.06); o.frequency.exponentialRampToValueAtTime(base * 0.95, t + 0.12);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
          o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.15);
        }
      };
      birdT = setInterval(function () { if (Math.random() < 0.7) chirp(); }, 2200);
      var song = ctx.createGain(); song.gain.value = 0.0001; var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; song.connect(lp); lp.connect(master);
      song.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 6);
      var notes = [[392, 494, 587], [330, 440, 523], [349, 440, 523], [294, 392, 494]], step = 0;
      songT = setInterval(function () {
        var chord = notes[Math.floor(step / 4) % notes.length], f = chord[step % 3] * (step % 4 === 3 ? 2 : 1), t = ctx.currentTime;
        var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        o.connect(g); g.connect(song); o.start(t); o.stop(t + 1.5); step++;
      }, 460);
    } catch (e) {}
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
  function setMusic(on) { try { if (ctx) { if (on) ctx.resume(); else ctx.suspend(); } } catch (e) {} state.music = on; paintMusic(); }
  function paintMusic() {
    var en = state.lang === 'en';
    $('#b-music').setAttribute('aria-label', state.music ? (en ? 'Stop music' : 'Hentikan muzik') : (en ? 'Play music' : 'Mainkan muzik'));
    $('#disc-spin').classList.toggle('spin', state.music);
  }
  $('#b-music').addEventListener('click', function () {
    if (!ctx) { startAudio(); state.music = true; paintMusic(); return; }
    setMusic(!state.music);
  });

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
  function finishIntro() {
    hero.classList.add('is-knocking', 'is-opening', 'is-through', 'is-opened');
    roomEl.hidden = true; bar.classList.add('on'); petals.classList.add('on');
    document.body.classList.remove('is-locked');
  }
  function beginOpen(ev) {
    if (began) return; began = true;
    startAudio(); state.music = !!ctx; paintMusic();
    var sky = $('#vid-sky');   // in case autoplay was blocked before the first tap
    if (sky && sky.paused && !reduceMotion && !saveData) { var pr = sky.play(); if (pr && pr.catch) pr.catch(function () {}); }
    if (reduceMotion) { finishIntro(); return; }
    var box = openingEl.getBoundingClientRect(), cx = ev && ev.clientX ? ev.clientX : box.left + box.width / 2, cy = ev && ev.clientY ? ev.clientY : box.top + box.height / 2;
    var x = Math.min(Math.max(cx - box.left, 20), box.width - 20), y = Math.min(Math.max(cy - box.top, 20), box.height - 20);
    hero.classList.add('is-knocking');
    knock(0, x, y); knock(330, x + 6, y + 4);                       // knock, knock
    setTimeout(function () { hero.classList.add('is-opening'); whooshSound(); vibrate([30, 40, 70]); }, 900);  // shutters swing open
    setTimeout(function () { hero.classList.add('is-through'); }, 1800);                                       // camera passes through the window
    setTimeout(function () { hero.classList.add('is-opened'); bar.classList.add('on'); petals.classList.add('on'); }, 2500); // title, couple, petals
    setTimeout(function () { document.body.classList.remove('is-locked'); }, 3200);
    setTimeout(function () { roomEl.hidden = true; }, 4300);
  }
  openBtn.addEventListener('click', beginOpen);

  // ---------------------------------------------------------------- falling petals + butterflies (decorative)
  (function dressUpPetals() {
    var html = '', i;
    for (i = 0; i < 18; i++) {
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

  // ---------------------------------------------------------------- looping videos: play only while on screen (saves battery), poster for reduced motion / data saver
  (function videos() {
    var vids = $$('video');
    if (reduceMotion || saveData) { vids.forEach(function (v) { v.pause(); v.removeAttribute('autoplay'); }); return; }
    function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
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

  paintLang();
})();
