/* بعد نص الليل — 3D scroll engine */
(function () {
  var root = document.documentElement;
  var BASE = window.BNL_BASE || '';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ---------- horror sound system ---------- */
  var audio = {
    ctx: null, on: false, master: null, bed: null, timers: [], started: false,
    files: {
      bed: 'assets/sfx2/bed.mp3',
      scream: ['assets/sfx2/scream-1.mp3','assets/sfx2/scream-2.mp3','assets/sfx2/scream-3.mp3'],
      laugh: ['assets/sfx2/laugh-1.mp3','assets/sfx2/laugh-2.mp3','assets/sfx2/laugh-3.mp3'],
      whisper: ['assets/sfx2/whisper-1.mp3','assets/sfx2/whisper-2.mp3','assets/sfx2/whisper-3.mp3'],
      knock: ['assets/sfx2/knock-1.mp3','assets/sfx2/knock-2.mp3','assets/sfx2/knock-3.mp3'],
      breath: ['assets/sfx2/breath-in.mp3','assets/sfx2/breath-out.mp3']
    },
    cache: {},
    load: function (url) {
      if (this.cache[url]) return Promise.resolve(this.cache[url]);
      var self = this;
      return fetch(BASE + url).then(function (r) { return r.arrayBuffer(); })
        .then(function (b) { return self.ctx.decodeAudioData(b); })
        .then(function (buf) { self.cache[url] = buf; return buf; })
        .catch(function () { return null; });
    },
    init: function () {
      if (this.ctx) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.0;
        this.master.connect(this.ctx.destination);
      } catch (e) {}
    },
    play: function (url, gain) {
      var self = this;
      this.load(url).then(function (buf) {
        if (!buf || !self.on) return;
        var s = self.ctx.createBufferSource(); s.buffer = buf;
        var g = self.ctx.createGain(); g.gain.value = gain;
        var p = self.ctx.createStereoPanner ? self.ctx.createStereoPanner() : null;
        if (p) { p.pan.value = (Math.random() * 1.6) - 0.8; s.connect(g); g.connect(p); p.connect(self.master); }
        else { s.connect(g); g.connect(self.master); }
        s.start(0);
      });
    },
    loopBed: function () {
      var self = this;
      this.load(this.files.bed).then(function (buf) {
        if (!buf || !self.on) return;
        var s = self.ctx.createBufferSource(); s.buffer = buf; s.loop = true;
        var g = self.ctx.createGain(); g.gain.value = 0.55;
        s.connect(g); g.connect(self.master); s.start(0); self.bed = s;
      });
    },
    schedule: function (kind, minS, maxS, gain) {
      var self = this;
      var next = function () {
        var t = (minS + Math.random() * (maxS - minS)) * 1000;
        self.timers.push(setTimeout(function () {
          if (!self.on) return;
          var list = self.files[kind];
          var f = list[Math.floor(Math.random() * list.length)];
          self.play(f, gain * (0.7 + Math.random() * 0.5));
          next();
        }, t));
      };
      next();
    },
    start: function () {
      this.init();
      if (!this.ctx) return;
      this.on = true;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.master.gain.setTargetAtTime(0.9, this.ctx.currentTime, 1.2);
      if (!this.started) {
        this.started = true;
        this.loopBed();
        this.schedule('whisper', 9, 22, 0.30);
        this.schedule('breath', 14, 30, 0.34);
        this.schedule('knock', 22, 48, 0.42);
        this.schedule('laugh', 38, 80, 0.30);
        this.schedule('scream', 55, 120, 0.34);
      }
      var m = document.querySelector('.mute');
      if (m) m.innerHTML = '<span>◉</span> الصوت شغال';
    },
    stop: function () {
      this.on = false;
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
      var m = document.querySelector('.mute');
      if (m) m.innerHTML = '<span>◌</span> الصوت مقفول';
    },
    toggle: function () { this.on ? this.stop() : this.start(); }
  };
  window.BNLAudio = audio;

  /* ---------- gate ---------- */
  var gate = document.querySelector('.gate');
  if (gate) {
    var entered = false;
    if (/nointro|bot|crawl|spider/i.test(location.search + ' ' + navigator.userAgent)) entered = true;
    try { if (!entered) entered = sessionStorage.getItem('bnl-entered') === '1'; } catch (e) {}
    if (entered) { gate.classList.add('is-off'); audio.start(); }
    var btn = gate.querySelector('.gate__btn');
    if (btn) btn.addEventListener('click', function () {
      gate.classList.add('is-off');
      try { sessionStorage.setItem('bnl-entered', '1'); } catch (e) {}
      audio.start();
      document.body.classList.add('entered');
    });
  }

  var mute = document.querySelector('.mute');
  if (mute) mute.addEventListener('click', function () { audio.toggle(); });
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function once() {
      if (!audio.on) audio.start();
      document.removeEventListener(ev, once);
    }, { once: true, passive: true });
  });

  /* ---------- dust ---------- */
  (function dust() {
    var c = document.getElementById('dust'); if (!c || reduce) return;
    var ctx = c.getContext('2d'), W, H, parts = [], px = 0, py = 0;
    function size() {
      W = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio;
      c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px';
      parts = [];
      var n = Math.min(90, Math.round(innerWidth / 16));
      for (var i = 0; i < n; i++) parts.push({
        x: Math.random() * W, y: Math.random() * H,
        z: Math.random() * 0.9 + 0.1, r: Math.random() * 1.7 + 0.3,
        vx: (Math.random() - 0.5) * 0.18, vy: -Math.random() * 0.28 - 0.05
      });
    }
    size(); addEventListener('resize', size);
    addEventListener('pointermove', function (e) { px = (e.clientX / innerWidth - 0.5); py = (e.clientY / innerHeight - 0.5); }, { passive: true });
    (function loop() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.x += p.vx * p.z * devicePixelRatio + px * p.z * 1.4;
        p.y += p.vy * p.z * devicePixelRatio + py * p.z * 1.1;
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.z * devicePixelRatio, 0, 6.283);
        ctx.fillStyle = 'rgba(226,214,198,' + (0.10 + p.z * 0.30) + ')';
        ctx.fill();
      }
      requestAnimationFrame(loop);
    })();
  })();

  /* ---------- scroll engine ---------- */
  var lastY = window.scrollY, vel = 0, target = 0, cur = 0;
  var chars = [].slice.call(document.querySelectorAll('.hero__title .line'));
  var parallax = [].slice.call(document.querySelectorAll('[data-depth]'));
  var rails = [].slice.call(document.querySelectorAll('.rail'));
  var tilts = [].slice.call(document.querySelectorAll('[data-tilt]'));
  var marq = document.querySelector('.marquee__track');
  var prog = document.querySelector('.progress');
  var navEl = document.getElementById('nav');
  var toTop = document.querySelector('.to-top');

  function frame() {
    var y = window.scrollY;
    var vh = innerHeight;
    vel = lerp(vel, (y - lastY) / vh, 0.12);
    lastY = y;
    var max = Math.max(1, document.body.scrollHeight - vh);
    target = clamp(y / max, 0, 1);
    cur = lerp(cur, target, 0.14);
    root.style.setProperty('--scroll', cur.toFixed(4));
    root.style.setProperty('--vel', clamp(vel, -0.4, 0.4).toFixed(4));
    if (prog) prog.style.transform = 'scaleX(' + cur.toFixed(4) + ')';
    if (navEl) navEl.classList.toggle('is-solid', y > 30);
    if (toTop) toTop.classList.toggle('is-on', y > vh * 1.2);

    if (chars.length) {
      var f = clamp(y / vh, 0, 1.6);
      for (var i = 0; i < chars.length; i++) {
        var tz = -f * (200 + i * 90);
        var rx = f * (18 + i * 8);
        chars[i].style.transform = 'translate3d(0,' + (-f * (14 + i * 26)).toFixed(2) + 'px,' + tz.toFixed(1) + 'px) rotateX(' + rx.toFixed(1) + 'deg)';
        chars[i].style.opacity = clamp(1 - f * 1.1, 0, 1);
      }
    }

    for (var j = 0; j < parallax.length; j++) {
      var el = parallax[j];
      var r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      var d = parseFloat(el.dataset.depth) || 0.2;
      var off = (r.top + r.height / 2 - vh / 2) * d;
      el.style.transform = 'translate3d(0,' + off.toFixed(2) + 'px,' + (el.dataset.z || 0) + 'px)';
    }

    for (var k = 0; k < rails.length; k++) {
      var rail = rails[k];
      var rr = rail.getBoundingClientRect();
      if (rr.bottom < -300 || rr.top > vh + 300) continue;
      var cx = rr.left + rr.width / 2;
      var cards = rail.children;
      for (var c = 0; c < cards.length; c++) {
        var card = cards[c];
        var cr = card.getBoundingClientRect();
        var dx = (cr.left + cr.width / 2) - cx;
        var n = clamp(dx / (rr.width / 2), -1.2, 1.2);
        var rot = -n * 7;
        var z = -Math.abs(n) * 40;
        var sc = 1 - Math.abs(n) * 0.045;
        card.style.transform = 'rotateY(' + rot.toFixed(2) + 'deg) translateZ(' + z.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')';
      }
    }

    for (var t = 0; t < tilts.length; t++) {
      var te = tilts[t];
      var tr = te.getBoundingClientRect();
      if (tr.bottom < 0 || tr.top > vh) continue;
      var p = (tr.top + tr.height / 2 - vh / 2) / vh;
      te.style.transform = 'perspective(900px) rotateX(' + (p * -6).toFixed(2) + 'deg) translateZ(' + (-Math.abs(p) * 60).toFixed(1) + 'px)';
    }

    if (marq) {
      marq.dataset.x = String((parseFloat(marq.dataset.x || '0') - 0.45 - Math.abs(vel) * 26) % 2000);
      marq.style.transform = 'translate3d(' + marq.dataset.x + 'px,0,0)';
    }
    requestAnimationFrame(frame);
  }
  if (!reduce) requestAnimationFrame(frame);
  else { root.style.setProperty('--scroll', '0'); }

  /* ---------- reveal ---------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 }) : null;
  document.querySelectorAll('.rv').forEach(function (el) { io ? io.observe(el) : el.classList.add('is-in'); });

  /* ---------- pointer tilt on cards ---------- */
  if (!reduce) {
    document.addEventListener('pointermove', function (e) {
      var el = e.target.closest && e.target.closest('.card');
      document.querySelectorAll('.card.is-tilt').forEach(function (c) { if (c !== el) { c.classList.remove('is-tilt'); } });
      if (!el) return;
      el.classList.add('is-tilt');
      var r = el.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - 0.5;
      var ny = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--tx', (nx * 12).toFixed(2) + 'deg');
      el.style.setProperty('--ty', (-ny * 12).toFixed(2) + 'deg');
    }, { passive: true });
  }

  /* ---------- player facade ---------- */
  document.querySelectorAll('[data-ia]').forEach(function (box) {
    var btn = box.querySelector('.player__play');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var id = box.dataset.ia;
      var f = document.createElement('iframe');
      f.src = 'https://archive.org/embed/' + id;
      f.allow = 'autoplay; fullscreen';
      f.allowFullscreen = true; f.title = 'الفيلم كامل';
      box.innerHTML = ''; box.appendChild(f);
    });
  });
  document.querySelectorAll('[data-yt]').forEach(function (box) {
    var btn = box.querySelector('.player__play');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var id = box.dataset.yt;
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.allowFullscreen = true; f.title = 'الإعلان الرسمي';
      box.innerHTML = ''; box.appendChild(f);
    });
  });

  /* ---------- back to top ---------- */
  if (toTop) toTop.addEventListener('click', function () { scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ---------- catalogue ---------- */
  var grid = document.getElementById('cat-grid');
  if (grid && window.BNL_DATA_URL) {
    var REGIONS = ['عربي','آسيوي','أوروبي','أسباني ولاتيني','إنجليزي'];
    var state = { q: '', genre: 'all', region: 'all', sort: 'new', shown: 0, page: 60, items: [] };
    var chips = document.querySelectorAll('.chip[data-f]');
    var countEl = document.getElementById('cat-count');
    var moreBtn = document.getElementById('cat-more');
    var searchEl = document.getElementById('cat-search');
    var params = new URLSearchParams(location.search);
    if (params.get('g')) { var g = params.get('g'); if (REGIONS.indexOf(g) > -1) state.region = g; else state.genre = g; }
    if (params.get('q')) state.q = params.get('q');

    function card(f) {
      var a = document.createElement('a');
      a.className = 'card rv is-in';
      a.href = BASE + 'movie/' + f[2] + '.html';
      a.innerHTML = '<div class="card__fig"><img loading="lazy" src="https://image.tmdb.org/t/p/w342' + f[6] + '" alt="' + f[3].replace(/"/g, '') + '" width="342" height="513">' +
        '<span class="card__year">' + f[4] + '</span>' + (f[5] ? '<span class="card__rate">★ ' + f[5] + '</span>' : '') + '</div>' +
        '<span class="card__t en">' + f[3] + '</span><span class="card__a">' + f[2].replace(/-/g, ' ') + '</span>';
      return a;
    }
    function render(reset) {
      var list = state.items.filter(function (f) {
        if (state.genre !== 'all' && f[1].indexOf(state.genre) < 0) return false;
        if (state.region !== 'all' && f[9] !== state.region) return false;
        if (state.q) {
          var q = state.q.toLowerCase();
          if ((f[3] + ' ' + f[8]).toLowerCase().indexOf(q) < 0) return false;
        }
        return true;
      });
      if (state.sort === 'new') list.sort(function (a, b) { return b[4] - a[4] || b[7] - a[7]; });
      else if (state.sort === 'rate') list.sort(function (a, b) { return b[5] - a[5] || b[4] - a[4]; });
      else list.sort(function (a, b) { return b[7] - a[7]; });
      if (reset) { grid.innerHTML = ''; state.shown = 0; }
      var slice = list.slice(state.shown, state.shown + state.page);
      var frag = document.createDocumentFragment();
      slice.forEach(function (f) { frag.appendChild(card(f)); });
      grid.appendChild(frag);
      state.shown += slice.length;
      if (countEl) countEl.textContent = list.length.toLocaleString('ar-EG') + ' فيلم';
      if (moreBtn) moreBtn.style.display = state.shown < list.length ? '' : 'none';
    }
    fetch(window.BNL_DATA_URL).then(function (r) { return r.json(); }).then(function (d) {
      state.items = d;
      chips.forEach(function (c) { var k = c.dataset.f, v = c.dataset.v; if ((k === 'genre' && v === state.genre) || (k === 'region' && v === state.region)) { document.querySelectorAll('.chip[data-f="' + k + '"]').forEach(function (x) { x.classList.remove('is-on'); }); c.classList.add('is-on'); } });
      if (searchEl && state.q) searchEl.value = state.q;
      render(true);
    }).catch(function () {});
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var k = c.dataset.f, v = c.dataset.v;
        state[k] = v;
        document.querySelectorAll('.chip[data-f="' + k + '"]').forEach(function (x) { x.classList.toggle('is-on', x === c); });
        render(true);
      });
    });
    if (searchEl) searchEl.addEventListener('input', function () { state.q = searchEl.value.trim(); render(true); });
    if (moreBtn) moreBtn.addEventListener('click', function () { render(false); });
  }

  /* ---------- counters ---------- */
  var nums = document.querySelectorAll('[data-count]');
  if (nums.length && 'IntersectionObserver' in window) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, to = parseFloat(el.dataset.count), t0 = performance.now();
        (function step(t) {
          var p = Math.min(1, (t - t0) / 1400);
          var v = Math.round(to * (1 - Math.pow(1 - p, 3)));
          el.textContent = v.toLocaleString('ar-EG');
          if (p < 1) requestAnimationFrame(step);
        })(t0);
        io2.unobserve(el);
      });
    }, { threshold: 0.4 });
    nums.forEach(function (n) { io2.observe(n); });
  }
})();
