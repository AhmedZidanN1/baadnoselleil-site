// Sound for بعد نص الليل.
// Every scroll that crosses into a new block gets a cue; the site also carries a low
// ambience bed. Browsers refuse to start audio without a gesture, so the engine arms
// itself on the first tap, click or key press, and a small toggle in the corner turns
// it off for good (remembered). Nothing is fetched until the visitor interacts.
(function () {
  var script = document.currentScript;
  var base = script && script.src ? script.src.replace(/[^/]*$/, '') : '/assets/';
  var SFX = base + 'sfx/';
  // the library is a manifest of 24+ cues; every scroll takes the next one from a
  // shuffled bag, so the same sound never plays twice in a row and a long visit hears
  // the whole library before anything repeats.
  var FALLBACK = ['whoosh-1.mp3', 'whoosh-2.mp3', 'impact-1.mp3', 'whisper-1.mp3'];
  var NAMES = FALLBACK.slice();
  var bag = [];
  var AMB = 'ambience.mp3';

  // Real recordings (freesound.org, CC0) for named moments instead of the generated
  // library: the generated cues still handle scrolling, these land on an apparition,
  // the gate, or the moment a film page opens.
  var MOMENTS = {
    ghost:  ['moment-ghost-whisper.mp3'],
    skull:  ['moment-ghost-wail.mp3', 'moment-ghost-moan.mp3'],
    gate:   ['moment-dread-drone.mp3'],
    film:   ['moment-scream-woman.mp3'],
    bleed:  ['moment-child-laugh.mp3']
  };
  var momentBuf = {};

  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var KEY = 'bnl-sound';
  var want = null;
  try { want = localStorage.getItem(KEY); } catch (e) { want = null; }
  var on = want === null ? true : want === 'on'; // sound is part of the design, not an opt-in

  var ctx = null, master = null, ambGain = null, ambSrc = null, buffers = {}, armed = false, loading = false;

  var btn = document.createElement('button');
  btn.className = 'sfx-toggle';
  btn.type = 'button';
  btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = '<span class="sfx-toggle__icon" aria-hidden="true"></span><span class="sfx-toggle__label">الصوت</span>';
  function paintBtn() {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'إيقاف صوت الموقع' : 'تشغيل صوت الموقع');
    btn.querySelector('.sfx-toggle__label').textContent = on ? 'الصوت شغال' : 'الصوت مقفول';
  }

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);
    return ctx;
  }

  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  }
  var SPECIAL = [];   // children's giggles: low, occasional, never on every scroll
  var specialBag = [];
  function isSpecial(n) { return n.indexOf('laughchild-') === 0 || n.indexOf('laughdark-') === 0; }
  function nextCue() {
    if (!bag.length) bag = shuffle(NAMES.filter(function (n) { return !isSpecial(n); }));
    return bag.pop();
  }
  function nextSpecial() {
    if (!specialBag.length) specialBag = shuffle(NAMES.filter(isSpecial));
    return specialBag.pop();
  }

  function load() {
    if (loading || !ctx) return;
    loading = true;
    fetch(SFX + 'manifest.json').then(function (r) { return r.json(); }).then(function (m) {
      var files = (m && m.cues || []).map(function (c) { return c.file; });
      if (files.length) NAMES = files;
      loadBuffers();
    }).catch(loadBuffers);
  }

  function loadBuffers() {
    var extra = [];
    for (var k in MOMENTS) extra = extra.concat(MOMENTS[k]);
    var files = NAMES.concat([AMB]).concat(extra);
    files.forEach(function (name) {
      fetch(SFX + name).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        return new Promise(function (res, rej) { ctx.decodeAudioData(buf, res, rej); });
      }).then(function (audio) {
        buffers[name] = audio;
        if (name.indexOf('moment-') === 0) momentBuf[name] = audio;
        if (name === AMB) startAmbience();
      }).catch(function () { /* a missing cue must never break the page */ });
    });
  }

  function startAmbience() {
    if (!buffers[AMB] || ambSrc) return;
    ambSrc = ctx.createBufferSource();
    ambSrc.buffer = buffers[AMB];
    ambSrc.loop = true;
    ambGain = ctx.createGain();
    ambGain.gain.value = 0.0;
    ambSrc.connect(ambGain).connect(master);
    ambSrc.start(0);
    ambGain.gain.setTargetAtTime(0.5, ctx.currentTime, 2.5);
  }

  var lastCue = 0, cueIndex = 0, lastScroll = 0;
  var lastName = '';
  function cue(strength) {
    if (!on || !ctx || ctx.state !== 'running' || !buffers[NAMES[0]]) return;
    var now = performance.now();
    if (now - lastCue < 900) return;
    lastCue = now;
    cueIndex++;
    var name;
    if (strength === 'whisper') {
      var w = NAMES.filter(function (n) { return n.indexOf('whisper') === 0 && n !== lastName; });
      name = w.length ? w[Math.floor(Math.random() * w.length)] : nextCue();
    } else if (Math.random() < 0.16 && NAMES.some(isSpecial)) {
      name = nextSpecial();   // a child's giggle now and then, out of nowhere
    } else {
      name = nextCue();
    }
    if (name === lastName) name = nextCue();
    lastName = name;
    var src = ctx.createBufferSource();
    src.buffer = buffers[name];
    var g = ctx.createGain();
    var peak = name.indexOf('impact') === 0 ? 0.52 : name.indexOf('whisper') === 0 ? 0.34 : name.indexOf('sting') === 0 ? 0.40 : 0.36;
    g.gain.value = peak;
    src.connect(g).connect(master);
    src.start(0);
  }

  var momentLast = {};
  function moment(kind, peak) {
    if (!on || !ctx || ctx.state !== 'running') return;
    var list = MOMENTS[kind];
    if (!list) return;
    var now = performance.now();
    if (momentLast[kind] && now - momentLast[kind] < 2600) return;   // never stacked
    momentLast[kind] = now;
    var name = list[(Math.random() * list.length) | 0];
    var buf = momentBuf[name] || buffers[name];
    if (!buf) return;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var g = ctx.createGain();
    g.gain.value = peak == null ? 0.55 : peak;
    src.connect(g).connect(master);
    src.start(0);
  }

  function arm() {
    if (armed) return;
    armed = true;
    if (!ensureCtx()) return;
    if (ctx.state === 'suspended') ctx.resume();
    load();
    master.gain.setTargetAtTime(on ? 1.0 : 0.0, ctx.currentTime, 0.6);
    if (on) cue('section');
    document.documentElement.classList.add('sound-armed');
  }

  function mute(flag) {
    on = !flag;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    paintBtn();
    if (ctx && master) master.gain.setTargetAtTime(on ? 1.0 : 0.0, ctx.currentTime, 0.25);
    if (on && !armed) arm();
    else if (on && ctx && ctx.state === 'suspended') ctx.resume();
  }

  btn.addEventListener('click', function (ev) {
    ev.preventDefault();
    ev.stopPropagation();
    mute(on);
  });

  paintBtn();
  document.addEventListener('pointerdown', arm, { once: true, passive: true });
  document.addEventListener('keydown', arm, { once: true });
  document.addEventListener('touchstart', arm, { once: true, passive: true });

  // scroll cues: a new block coming into view is the beat, with a distance fallback
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        if (!armed) return;
        cue('section');
        if (Math.random() < 0.12) setTimeout(function () { cue('whisper'); }, 320);
      });
    }, { threshold: 0.45, rootMargin: '-8% 0px -12% 0px' });
    var blocks = document.querySelectorAll('.row, .hero, .section-head, .watch-page__head, .filters, .cta-band');
    Array.prototype.forEach.call(blocks, function (b) { io.observe(b); });
  }

  window.addEventListener('scroll', function () {
    if (!armed || !on) { lastScroll = window.scrollY; return; }
    var y = window.scrollY;
    if (Math.abs(y - lastScroll) > 420) { cue('step'); lastScroll = y; }
  }, { passive: true });

  // the toggle only exists once the page knows it may make sound
  window.addEventListener('load', function () { document.body.appendChild(btn); });
  if (document.readyState === 'complete') document.body.appendChild(btn);

  document.addEventListener('bnl:cue', function (ev) { cue((ev.detail && ev.detail.kind) || 'section'); });
  document.addEventListener('bnl:moment', function (ev) {
    var d = ev.detail || {};
    moment(d.moment, d.peak);
  });
})();
