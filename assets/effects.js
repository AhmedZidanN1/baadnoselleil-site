// Blood, ghosts and faces for بعد نص الليل.
// One full-screen canvas behind the content: drips that run down the top edge as you
// scroll, splatter that lands on the page, wisps that drift across it, and faces that
// surface and sink back. Every spawn draws from a shuffled bag of shapes, so nothing
// repeats until the bag is empty, and the ambient layer keeps going while the page is
// still. Nothing renders under prefers-reduced-motion.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  var canvas = document.createElement('canvas');
  canvas.className = 'fx';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');

  var W = 0, H = 0, DPR = 1;
  function size() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  size();
  window.addEventListener('resize', size, { passive: true });

  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[(Math.random() * arr.length) | 0]; };

  // ---------- shuffled bags: no repeat until the set is exhausted ----------
  function bag(items) {
    var pool = [];
    return function next() {
      if (!pool.length) {
        pool = items.slice();
        for (var i = pool.length - 1; i > 0; i--) {
          var j = (Math.random() * (i + 1)) | 0;
          var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
        }
      }
      return pool.pop();
    };
  }

  var drips = [], splats = [], wisps = [], faces = [];
  var lastScroll = window.scrollY || 0;
  var scrollEnergy = 0;

  // ---------- blood ----------
  // A drip is a narrow column with a heavy head; it accelerates, stretches, and lets
  // go of a droplet that keeps falling after the column fades.
  function spawnDrip(x, strength) {
    if (drips.length > 16) return;
    drips.push({
      x: x == null ? rand(W * 0.02, W * 0.98) : x,
      y: -rand(10, 60),
      len: rand(10, 40),
      w: rand(2.6, 8.5) * (0.7 + strength * 0.7),
      v: rand(0.6, 2.2) * (0.6 + strength),
      a: rand(0.75, 1.0),
      wob: rand(0.2, 0.8),
      seed: Math.random() * 6.28,
    });
  }

  function spawnSplat(x, y, scale) {
    if (splats.length > 4) return;
    var drops = [];
    var n = 8 + ((Math.random() * 10) | 0);
    for (var i = 0; i < n; i++) {
      var ang = Math.random() * Math.PI * 2;
      var dist = rand(0.15, 1) * 46 * scale;
      drops.push({
        dx: Math.cos(ang) * dist,
        dy: Math.sin(ang) * dist * 0.8,
        r: rand(1.2, 5.4) * scale * (1 - dist / (60 * scale)),
      });
    }
    splats.push({ x: x, y: y, drops: drops, life: 0, ttl: rand(2600, 4200), scale: scale });
  }

  // a standing line of blood along the top edge: it is always there, and it lengthens
  // as the page is read, so the strongest thing on screen is the first thing you notice
  var edge = [];
  function seedEdge() {
    edge = [];
    var n = 0;   // no blood along the top edge: the drips live on the titles and posters now
    for (var i = 0; i < n; i++) {
      edge.push({
        x: (i + rand(0.1, 0.9)) * (W / n),
        w: rand(2.5, 8),
        len: rand(14, 54),
        grow: rand(0.02, 0.09),
        max: rand(70, 210),
        seed: rand(0, 6.28),
      });
    }
  }
  seedEdge();
  window.addEventListener('resize', seedEdge, { passive: true });

  function drawEdge(grow) {
    ctx.save();
    ctx.fillStyle = 'rgba(138,7,14,0.92)';
    ctx.fillRect(0, 0, W, 3);
    for (var i = 0; i < edge.length; i++) {
      var e = edge[i];
      e.len = Math.min(e.max, e.len + e.grow * grow);
      var wob = Math.sin(e.seed + performance.now() / 1800) * 1.2;
      var g = ctx.createLinearGradient(e.x, 0, e.x, e.len);
      g.addColorStop(0, 'rgba(160,8,16,0.95)');
      g.addColorStop(0.75, 'rgba(120,5,11,0.75)');
      g.addColorStop(1, 'rgba(96,3,9,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(e.x - e.w / 2 + wob, 0, e.w, e.len, e.w / 2);
      else ctx.rect(e.x - e.w / 2 + wob, 0, e.w, e.len);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(e.x + wob, e.len, e.w * 0.85, 0, 6.2832);
      ctx.fillStyle = 'rgba(178,10,18,0.9)';
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- ghosts ----------
  // A pale figure drawn as a stack of soft ellipses: head, shoulders, a trailing body
  // that frays at the bottom. It drifts across, never quite in focus.
  function spawnWisp() {
    return;   // retired in favour of the mask/skull apparitions
    if (wisps.length > 2) return;
    var dir = Math.random() < 0.5 ? 1 : -1;
    wisps.push({
      x: dir > 0 ? -140 : W + 140,
      y: rand(H * 0.18, H * 0.72),
      dir: dir,
      v: rand(0.35, 1.15),
      h: rand(220, 430),
      a: 0,
      peak: rand(0.09, 0.17),
      life: 0,
      ttl: rand(5200, 9000),
      tint: pick(['236,240,255', '214,228,255', '255,236,236']),
    });
  }

  // ---------- faces ----------
  // A face that surfaces out of the dark: skull oval, two pinprick eyes, a mouth that
  // is only a shadow. It comes up, holds, and sinks.
  function spawnFace() {
    if (faces.length > 1) return;
    var side = Math.random() < 0.5;
    faces.push({
      x: side ? rand(W * 0.06, W * 0.32) : rand(W * 0.68, W * 0.94),
      y: rand(H * 0.22, H * 0.66),
      r: rand(90, 180),
      a: 0,
      peak: rand(0.3, 0.5),
      life: 0,
      ttl: rand(2400, 4200),
      eyes: rand(0.5, 1),
    });
  }

  function drawDrip(d) {
    var grad = ctx.createLinearGradient(d.x, d.y - d.len, d.x, d.y);
    grad.addColorStop(0, 'rgba(96,4,10,0)');
    grad.addColorStop(0.35, 'rgba(122,6,12,' + (d.a * 0.7) + ')');
    grad.addColorStop(1, 'rgba(176,10,18,' + d.a + ')');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(d.x - d.w / 2, d.y - d.len, d.w, d.len, d.w / 2)
      : ctx.rect(d.x - d.w / 2, d.y - d.len, d.w, d.len);
    ctx.fill();
    // the head
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.w * 0.95, 0, 6.2832);
    ctx.fillStyle = 'rgba(188,12,20,' + d.a + ')';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(d.x - d.w * 0.25, d.y - d.w * 0.3, d.w * 0.3, 0, 6.2832);
    ctx.fillStyle = 'rgba(255,120,120,' + (d.a * 0.35) + ')';
    ctx.fill();
  }

  function drawSplat(s) {
    var k = 1 - s.life / s.ttl;
    var a = Math.max(0, Math.min(1, k * 1.6));
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(124,6,12,' + (0.5 * a) + ')';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 * s.scale, 7 * s.scale, 0, 0, 6.2832);
    ctx.fill();
    for (var i = 0; i < s.drops.length; i++) {
      var p = s.drops[i];
      ctx.beginPath();
      ctx.arc(p.dx, p.dy, Math.max(0.6, p.r), 0, 6.2832);
      ctx.fillStyle = 'rgba(146,8,14,' + (0.42 * a) + ')';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWisp(w) {
    var k = w.a / w.peak;
    var h = w.h, r = h * 0.11;
    var top = w.y - h * 0.5, bot = w.y + h * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, 'rgba(' + w.tint + ',0)');
    g.addColorStop(0.35, 'rgba(' + w.tint + ',' + (0.09 * k) + ')');
    g.addColorStop(0.7, 'rgba(' + w.tint + ',' + (0.07 * k) + ')');
    g.addColorStop(1, 'rgba(' + w.tint + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + h * 0.02, h * 0.14, h * 0.55, 0, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = 'rgba(' + w.tint + ',' + (0.14 * k) + ')';
    ctx.beginPath();
    ctx.arc(w.x, w.y - h * 0.3, r, 0, 6.2832);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w.x, w.y - h * 0.14, r * 1.6, r * 0.9, 0, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = 'rgba(' + w.tint + ',' + (0.07 * k) + ')';
    ctx.beginPath();
    ctx.ellipse(w.x - r * 1.5, w.y + h * 0.02, r * 0.28, h * 0.16, 0.12, 0, 6.2832);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w.x + r * 1.5, w.y + h * 0.02, r * 0.28, h * 0.16, -0.12, 0, 6.2832);
    ctx.fill();
    for (var i = 0; i < 5; i++) {
      var t = i / 4;
      ctx.beginPath();
      ctx.ellipse(w.x + (t - 0.5) * r * 1.2, w.y + h * (0.34 + t * 0.08), r * (0.55 - t * 0.09), r * (0.8 - t * 0.12), 0, 0, 6.2832);
      ctx.fillStyle = 'rgba(' + w.tint + ',' + (0.05 * k * (1 - t)) + ')';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFace(f) {
    var k = f.a / f.peak;
    var r = f.r;
    ctx.save();
    ctx.translate(f.x, f.y);
    // the skull sits in its own shadow
    var g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.5);
    g.addColorStop(0, 'rgba(10,8,10,' + (0.55 * k) + ')');
    g.addColorStop(1, 'rgba(6,5,7,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 1.7, 0, 0, 6.2832);
    ctx.fill();
    // face shape
    ctx.fillStyle = 'rgba(24,20,22,' + (0.62 * k) + ')';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.62, r * 0.86, 0, 0, 6.2832);
    ctx.fill();
    // eyes
    ctx.fillStyle = 'rgba(255,236,232,' + (0.7 * k * f.eyes) + ')';
    ctx.beginPath(); ctx.ellipse(-r * 0.22, -r * 0.14, r * 0.045, r * 0.028, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.22, -r * 0.14, r * 0.045, r * 0.028, 0, 0, 6.2832); ctx.fill();
    // a mouth that is only a darker hole
    ctx.fillStyle = 'rgba(4,3,4,' + (0.7 * k) + ')';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.42, r * 0.1, r * 0.16 * (0.7 + 0.3 * Math.sin(f.life / 220)), 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }

  // ---------- the loop ----------
  var last = performance.now();
  var ambientAt = 0;
  var wispBag = bag(['wisp', 'wisp', 'face', 'splat', 'wisp', 'face']);

  function frame(now) {
    var dt = Math.min(64, now - last);
    last = now;
    ctx.clearRect(0, 0, W, H);
    drawEdge(0.35 + scrollEnergy * 0.12);

    // drips grow with scroll energy, then fall on their own
    scrollEnergy *= 0.94;
    if (scrollEnergy > 0.6) spawnDrip(null, Math.min(1.6, scrollEnergy / 60));
    for (var i = drips.length - 1; i >= 0; i--) {
      var d = drips[i];
      d.v += 0.045 * (dt / 16);
      d.y += d.v * (dt / 16) * (1 + scrollEnergy / 120);
      d.len += d.v * (dt / 16) * 0.35;
      d.x += Math.sin(d.seed + d.y / 60) * d.wob * 0.25;
      drawDrip(d);
      if (d.y - d.len > H + 40) drips.splice(i, 1);
    }

    for (var s = splats.length - 1; s >= 0; s--) {
      var sp = splats[s];
      sp.life += dt;
      drawSplat(sp);
      if (sp.life > sp.ttl) splats.splice(s, 1);
    }

    for (var w = wisps.length - 1; w >= 0; w--) {
      var wi = wisps[w];
      wi.life += dt;
      var ph = wi.life / wi.ttl;
      wi.a = ph < 0.25 ? wi.peak * (ph / 0.25) : ph > 0.7 ? wi.peak * ((1 - ph) / 0.3) : wi.peak;
      wi.x += wi.dir * wi.v * (dt / 16);
      drawWisp(wi);
      if (wi.life > wi.ttl || wi.x < -260 || wi.x > W + 260) wisps.splice(w, 1);
    }

    for (var fi = faces.length - 1; fi >= 0; fi--) {
      var fa = faces[fi];
      fa.life += dt;
      var fph = fa.life / fa.ttl;
      fa.a = fph < 0.3 ? fa.peak * (fph / 0.3) : fph > 0.65 ? fa.peak * ((1 - fph) / 0.35) : fa.peak;
      drawFace(fa);
      if (fa.life > fa.ttl) faces.splice(fi, 1);
    }

    // ambient layer: something always moving, whatever the scroll is doing
    if (now > ambientAt) {
      ambientAt = now + rand(1700, 4200);
      var what = wispBag();
      if (what === 'wisp') spawnWisp();
      else if (what === 'face') spawnFace();
      else spawnSplat(rand(W * 0.1, W * 0.9), rand(H * 0.15, H * 0.85), rand(0.7, 1.5));
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  var scrollBag = [];
  // a one-frame dip in brightness, like a bad print
  function flicker() {
    if (document.body.classList.contains('fx-flicker')) return;
    document.body.classList.add('fx-flicker');
    setTimeout(function () { document.body.classList.remove('fx-flicker'); }, 260);
  }
  // the edges darken and release
  function pulse() {
    if (document.body.classList.contains('fx-pulse')) return;
    document.body.classList.add('fx-pulse');
    setTimeout(function () { document.body.classList.remove('fx-pulse'); }, 1400);
  }

  // ---------- scroll drives it ----------
  window.addEventListener('scroll', function () {
    var y = window.scrollY || 0;
    var dy = Math.abs(y - lastScroll);
    lastScroll = y;
    scrollEnergy += dy * 0.25;
    if (scrollEnergy > 9) {
      // each scroll gets a different effect than the one before it: the bag is
      // shuffled, so nothing repeats until the whole set has been used
      if (!scrollBag.length) scrollBag = bag(['splat', 'ghost', 'face', 'flicker', 'pulse']);
      var pickFx = scrollBag.pop();
      if (pickFx === 'splat') spawnSplat(rand(W * 0.14, W * 0.86), rand(H * 0.18, H * 0.82), rand(0.7, 1.3));
      else if (pickFx === 'ghost') spawnWisp();
      else if (pickFx === 'face') spawnFace();
      else if (pickFx === 'flicker') flicker();
      else pulse();
    }
  }, { passive: true });

  // a spectre now and then, never in a burst: it drifts past, fades, and the page
  // stays quiet until the next one
  // the old drifting wisps are retired: the apparition layer owns ghosts now


  // a first impression on arrival: one drip line across the top, one wisp


  // ---------- varied reveal: every element gets its own entrance ----------
  // A shuffled bag of motions, so a page never shows the same entrance twice in a row.
  var variants = bag(['rv-tilt', 'rv-zoom', 'rv-glitch', 'rv-swing', 'rv-blur', 'rv-rise', 'rv-skew']);
  function dress(rootEl) {
    var nodes = (rootEl || document).querySelectorAll('.card:not(.rv-dressed), .rv:not(.rv-dressed)');
    Array.prototype.forEach.call(nodes, function (el) {
      el.classList.add('rv-dressed');
      el.classList.add(variants());
    });
  }
  dress(document);
  // grids that render later (the catalogue) get the same treatment
  document.addEventListener('cat:rendered', function (e) { dress(e.target); });
  if ('MutationObserver' in window) {
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        if (muts[i].addedNodes.length) { dress(muts[i].target); break; }
      }
    });
    var grid = document.querySelector('[data-cat-grid]');
    if (grid) mo.observe(grid, { childList: true });
  }
})();


// ---------- blood that runs down from the bottom of a heading or a poster ----------
// The brief: real, slow, dripping blood on the titles and the artwork, falling from the
// bottom edge (not raining from the top of the page), and only on a few elements so it
// reads as horror rather than decoration.
(function () {
  if (!('querySelectorAll' in document)) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function wet(el) {
    if (!el || el.dataset.wet === '1') return;
    el.dataset.wet = '1';
    if (getComputedStyle(el).position === 'static') el.classList.add('drip-host');
    var edge = document.createElement('span');
    edge.className = 'drip-edge';
    edge.setAttribute('aria-hidden', 'true');
    var n = el.matches('.card, .cat-card, .feature__poster, .mv__poster') ? 1 : Math.round(rnd(2, 4));
    for (var i = 0; i < n; i++) {
      var d = document.createElement('i');
      d.className = 'drip';
      d.style.left = rnd(8, 88).toFixed(1) + '%';
      d.style.width = rnd(1.8, 3.6).toFixed(1) + 'px';
      d.style.setProperty('--h', rnd(12, 30).toFixed(0) + 'px');
      d.style.setProperty('--d', rnd(3.2, 7.5).toFixed(1) + 's');
      d.style.setProperty('--delay', rnd(0, 2.4).toFixed(1) + 's');
      edge.appendChild(d);
    }
    el.appendChild(edge);
  }

  var titles = '.hero__title, .section-head h2, .cat__title, .mv__title, .doc h1';
  var art = '.card, .cat-card, .mv__poster, .feature__poster';

  function scan() {
    Array.prototype.forEach.call(document.querySelectorAll(titles), wet);
    var posters = document.querySelectorAll(art + ':not([data-wet])');
    Array.prototype.forEach.call(posters, function (el) {
      // one poster in three carries blood, so a row never turns into a wall of red
      if (Math.random() < 0.34) wet(el);
      else el.dataset.wet = '1';
    });
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) wet(e.target); });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(document.querySelectorAll(titles), function (el) { io.observe(el); });
  }
  scan();
  // the grid keeps growing as the catalogue scrolls
  new MutationObserver(function () { scan(); }).observe(document.body, { childList: true, subtree: true });
})();

// ---------- apparitions: a ghost face and a skull, on purpose, never scattered ----------
// The brief: not the drifting blobs. A pale mask with hollow eyes and an open mouth, and a
// skull — they surface at a fixed spot for a few seconds, hold, and sink. One at a time,
// on a slow clock, so it reads as deliberate rather than noise.
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var c = document.createElement('canvas');
  c.className = 'apparition-layer';
  c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  var ctx = c.getContext('2d');
  var W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
  function size() {
    W = window.innerWidth; H = window.innerHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    c.style.width = W + 'px'; c.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener('resize', size);

  var cur = null;

  function mask(x, y, s, a) {
    ctx.save();
    ctx.translate(x, y);
    // the shape: wide forehead, hollow cheeks, a long tapering chin
    function face(sc) {
      ctx.beginPath();
      ctx.moveTo(0, -0.62 * sc);
      ctx.bezierCurveTo(0.24 * sc, -0.60 * sc, 0.36 * sc, -0.34 * sc, 0.34 * sc, -0.02 * sc);
      ctx.bezierCurveTo(0.32 * sc, 0.24 * sc, 0.16 * sc, 0.48 * sc, 0.05 * sc, 0.64 * sc);
      ctx.bezierCurveTo(0.02 * sc, 0.68 * sc, -0.02 * sc, 0.68 * sc, -0.05 * sc, 0.64 * sc);
      ctx.bezierCurveTo(-0.16 * sc, 0.48 * sc, -0.32 * sc, 0.24 * sc, -0.34 * sc, -0.02 * sc);
      ctx.bezierCurveTo(-0.36 * sc, -0.34 * sc, -0.24 * sc, -0.60 * sc, 0, -0.62 * sc);
      ctx.closePath();
    }
    // a shadow behind it so the face surfaces out of the dark instead of sitting on top
    var halo = ctx.createRadialGradient(0, 0, s * 0.12, 0, 0, s * 0.95);
    halo.addColorStop(0, 'rgba(0,0,0,' + (a * 0.55) + ')');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(0, s * 0.02, s * 0.9, s * 1.0, 0, 0, Math.PI * 2);
    ctx.fill();
    // the pale rubber
    var g = ctx.createRadialGradient(-s * 0.08, -s * 0.18, s * 0.06, 0, s * 0.05, s * 0.8);
    g.addColorStop(0, 'rgba(238,234,226,' + (a * 0.9) + ')');
    g.addColorStop(0.55, 'rgba(196,192,184,' + (a * 0.62) + ')');
    g.addColorStop(1, 'rgba(120,116,110,' + (a * 0.18) + ')');
    ctx.fillStyle = g;
    face(s); ctx.fill();
    // shadow down the sides of the face
    ctx.save(); face(s); ctx.clip();
    var sh = ctx.createLinearGradient(-s * 0.34, 0, s * 0.34, 0);
    sh.addColorStop(0, 'rgba(0,0,0,' + (a * 0.5) + ')');
    sh.addColorStop(0.3, 'rgba(0,0,0,0)');
    sh.addColorStop(0.7, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,' + (a * 0.5) + ')');
    ctx.fillStyle = sh; ctx.fillRect(-s * 0.4, -s * 0.7, s * 0.8, s * 1.4);
    ctx.restore();
    // hollow, tilted eyes
    ctx.fillStyle = 'rgba(3,2,4,' + (a * 0.96) + ')';
    [-1, 1].forEach(function (k) {
      ctx.save();
      ctx.translate(k * s * 0.145, -s * 0.13);
      ctx.rotate(k * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.105, s * 0.052, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    // the scream: a long open mouth
    ctx.beginPath();
    ctx.moveTo(-s * 0.055, s * 0.2);
    ctx.bezierCurveTo(-s * 0.09, s * 0.34, -s * 0.07, s * 0.46, 0, s * 0.47);
    ctx.bezierCurveTo(s * 0.07, s * 0.46, s * 0.09, s * 0.34, s * 0.055, s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function skull(x, y, s, a) {
    ctx.save();
    ctx.translate(x, y);
    var g = ctx.createRadialGradient(0, -s * 0.12, s * 0.08, 0, 0, s * 0.7);
    g.addColorStop(0, 'rgba(232,228,216,' + (a * 0.92) + ')');
    g.addColorStop(1, 'rgba(150,146,136,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.05, s * 0.34, s * 0.36, 0, 0, Math.PI * 2);   // cranium
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, s * 0.28, s * 0.2, s * 0.17, 0, 0, Math.PI * 2);    // jaw
    ctx.fill();
    ctx.fillStyle = 'rgba(4,3,5,' + (a * 0.95) + ')';
    [-1, 1].forEach(function (k) {
      ctx.beginPath();
      ctx.ellipse(k * s * 0.145, -s * 0.03, s * 0.115, s * 0.1, k * 0.12, 0, Math.PI * 2);
      ctx.fill();
    });
    var sh = ctx.createLinearGradient(0, -s * 0.42, 0, s * 0.05);
    sh.addColorStop(0, 'rgba(0,0,0,' + (a * 0.5) + ')');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.16, s * 0.33, s * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4,3,5,' + (a * 0.95) + ')';
    ctx.beginPath();                                                    // nasal hole
    ctx.moveTo(0, s * 0.08); ctx.lineTo(-s * 0.05, s * 0.18); ctx.lineTo(s * 0.05, s * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(4,3,5,' + (a * 0.8) + ')';                  // teeth
    ctx.lineWidth = Math.max(1, s * 0.007);
    for (var i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.042, s * 0.21);
      ctx.lineTo(i * s * 0.042, s * 0.33);
      ctx.stroke();
    }
    ctx.restore();
  }

  function spawn() {
    var kind = Math.random() < 0.55 ? 'mask' : 'skull';
    var side = Math.random() < 0.5 ? -1 : 1;
    cur = {
      kind: kind,
      x: W / 2 + side * Math.min(W * 0.3, 340),
      y: H * (0.46 + Math.random() * 0.16),
      s: Math.min(W, H) * (kind === 'mask' ? 0.34 : 0.26),
      t: 0, ttl: 5200 + Math.random() * 2200, peak: kind === 'mask' ? 0.5 : 0.55,
    };
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);
    if (cur) {
      cur.t += 16;
      var p = cur.t / cur.ttl;
      var a = p < 0.22 ? p / 0.22 : p > 0.78 ? (1 - p) / 0.22 : 1;
      a = Math.max(0, Math.min(1, a)) * cur.peak;
      if (cur.kind === 'mask') mask(cur.x, cur.y, cur.s, a); else skull(cur.x, cur.y, cur.s, a);
      if (p >= 1) cur = null;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  setTimeout(spawn, 3200);   // it shows itself soon after the page settles
  (function clock() {
    setTimeout(function () { if (!cur) spawn(); clock(); }, 11000 + Math.random() * 9000);
  })();
})();
