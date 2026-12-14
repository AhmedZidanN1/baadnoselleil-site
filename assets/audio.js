// Sound for بعد نص الليل.
// Every scroll that crosses into a new block gets a cue; the site also carries a low
// ambience bed. Browsers refuse to start audio without a gesture, so the engine arms
// itself on the first tap, click or key press, and a small toggle in the corner turns
// it off for good (remembered). Nothing is fetched until the visitor interacts.
(function () {
  var script = document.currentScript;
  var base = script && script.src ? script.src.replace(/[^/]*$/, '') : '/assets/';
  var SFX = base + 'sfx/';
  var NAMES = ['whoosh-1.mp3', 'whoosh-2.mp3', 'impact.mp3', 'whisper.mp3'];
  var AMB = 'ambience.mp3';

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

  function load() {
    if (loading || !ctx) return;
    loading = true;
    var files = NAMES.concat([AMB]);
    files.forEach(function (name) {
      fetch(SFX + name).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        return new Promise(function (res, rej) { ctx.decodeAudioData(buf, res, rej); });
      }).then(function (audio) {
        buffers[name] = audio;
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
  function cue(strength) {
    if (!on || !ctx || ctx.state !== 'running' || !buffers[NAMES[0]]) return;
    var now = performance.now();
    if (now - lastCue < 380) return;
    lastCue = now;
    cueIndex++;
    var name;
    if (strength === 'section') {
      name = cueIndex % 3 === 0 ? 'impact.mp3' : (cueIndex % 2 ? 'whoosh-2.mp3' : 'whoosh-1.mp3');
    } else if (strength === 'whisper') {
      name = 'whisper.mp3';
    } else {
      name = cueIndex % 2 ? 'whoosh-1.mp3' : 'whoosh-2.mp3';
    }
    var src = ctx.createBufferSource();
    src.buffer = buffers[name];
    var g = ctx.createGain();
    var peak = name === 'impact.mp3' ? 0.55 : name === 'whisper.mp3' ? 0.30 : 0.34;
    g.gain.value = peak;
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
        if (Math.random() < 0.12) setTimeout(function () { cue('whisper'); }, 260);
      });
    }, { threshold: 0.45, rootMargin: '-8% 0px -12% 0px' });
    var blocks = document.querySelectorAll('.row, .hero, .section-head, .watch-page__head, .filters, .cta-band');
    Array.prototype.forEach.call(blocks, function (b) { io.observe(b); });
  }

  window.addEventListener('scroll', function () {
    if (!armed || !on) { lastScroll = window.scrollY; return; }
    var y = window.scrollY;
    if (Math.abs(y - lastScroll) > 460) { cue('step'); lastScroll = y; }
  }, { passive: true });

  // the toggle only exists once the page knows it may make sound
  window.addEventListener('load', function () { document.body.appendChild(btn); });
  if (document.readyState === 'complete') document.body.appendChild(btn);

  document.addEventListener('bnl:cue', function (ev) { cue((ev.detail && ev.detail.kind) || 'section'); });
})();
