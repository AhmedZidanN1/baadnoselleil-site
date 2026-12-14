// 3D depth field for بعد نص الليل.
// A fixed canvas behind the content holds a real perspective field: dust motes,
// red embers and the occasional pair of eyes. Scroll pushes the field toward the
// viewer (z shrinks), so the page reads as a volume you move through, not a flat
// sheet. One rAF loop, sleeping when nothing moves, off under reduced motion.
(function () {
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (reduce) return;

  var canvas = document.createElement('canvas');
  canvas.id = 'depth';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);
  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var W = 0, H = 0, dpr = 1, cx = 0, cy = 0, focal = 620;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2; cy = H / 2;
    focal = Math.max(420, Math.min(W, H) * 0.85);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  var ZFAR = 1400, ZNEAR = 40;
  function make(n, kind) {
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push({
        kind: kind,
        x: (Math.random() - 0.5) * 2600,
        y: (Math.random() - 0.5) * 2000,
        z: ZNEAR + Math.random() * (ZFAR - ZNEAR),
        drift: 0.15 + Math.random() * 0.5,
        spin: (Math.random() - 0.5) * 0.6
      });
    }
    return out;
  }
  var motes = make(Math.round(Math.min(150, (W * H) / 12000)), 'mote');
  var embers = make(Math.round(Math.min(46, (W * H) / 34000)), 'ember');
  var eyes = [];
  for (var e = 0; e < 3; e++) {
    eyes.push({ x: (Math.random() - 0.5) * 2000, y: (Math.random() - 0.5) * 1400, z: 300 + Math.random() * 900, blink: Math.random() * 6 });
  }
  var all = motes.concat(embers);

  var scrollY = window.scrollY || 0, targetPush = 0, push = 0;
  var last = 0, raf = null, idleAt = 0, visible = true;

  document.addEventListener('visibilitychange', function () {
    visible = !document.hidden;
    if (visible) schedule();
  }, { passive: true });

  function onScroll() {
    var y = window.scrollY || 0;
    var d = y - scrollY;
    scrollY = y;
    // forward scroll pulls the field toward the viewer, backward pushes it away
    targetPush += Math.max(-90, Math.min(90, d * 0.55));
    idleAt = performance.now();
    schedule();
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  function draw(t) {
    raf = null;
    if (!visible) return;
    var dt = Math.min(48, t - (last || t));
    last = t;
    push += (targetPush - push) * 0.08;
    targetPush *= 0.94;

    ctx.clearRect(0, 0, W, H);

    // fog: a soft cold vignette that breathes with the scroll
    var breathe = 0.5 + 0.5 * Math.sin(t / 5200);
    var g = ctx.createRadialGradient(cx, cy * 0.92, 40, cx, cy, Math.max(W, H) * 0.78);
    g.addColorStop(0, 'rgba(24,10,14,' + (0.05 + breathe * 0.05).toFixed(3) + ')');
    g.addColorStop(0.55, 'rgba(8,4,6,' + (0.16 + breathe * 0.06).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var speed = push * (dt / 16.7) * 1.6;
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      p.z -= speed * p.drift + 0.35 * p.drift;
      p.x += p.spin * 0.35;
      if (p.z < ZNEAR) { p.z += ZFAR - ZNEAR; p.x = (Math.random() - 0.5) * 2600; p.y = (Math.random() - 0.5) * 2000; }
      if (p.z > ZFAR) p.z -= (ZFAR - ZNEAR);
      var s = focal / p.z;
      var sx = cx + p.x * s * 0.42;
      var sy = cy + p.y * s * 0.42;
      if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
      var depth = 1 - (p.z - ZNEAR) / (ZFAR - ZNEAR); // 0 far, 1 near
      if (p.kind === 'mote') {
        var r = Math.max(0.35, 2.6 * s * 0.55);
        ctx.fillStyle = 'rgba(210,206,200,' + (0.05 + depth * 0.30).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fill();
      } else {
        var r2 = Math.max(0.5, 3.2 * s * 0.5);
        var a = 0.10 + depth * 0.55;
        var grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r2 * 3.4);
        grad.addColorStop(0, 'rgba(255,74,74,' + a.toFixed(3) + ')');
        grad.addColorStop(0.4, 'rgba(200,30,40,' + (a * 0.42).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(120,0,10,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(sx, sy, r2 * 3.4, 0, 6.2832); ctx.fill();
      }
    }

    // eyes: two red points that fade in and out deep in the field
    for (var k = 0; k < eyes.length; k++) {
      var ey = eyes[k];
      ey.z -= speed * 0.22 + 0.12;
      if (ey.z < 120) { ey.z = 900 + Math.random() * 500; ey.x = (Math.random() - 0.5) * 2000; ey.y = (Math.random() - 0.5) * 1400; }
      var se = focal / ey.z;
      var ex = cx + ey.x * se * 0.42, eyy = cy + ey.y * se * 0.42;
      var pulse = 0.55 + 0.45 * Math.sin(t / 900 + ey.blink);
      var al = Math.max(0, Math.min(0.55, (1 - ey.z / 1400) * 0.75)) * pulse;
      if (ex < -20 || ex > W + 20 || eyy < -20 || eyy > H + 20) continue;
      var gap = Math.max(3, 11 * se * 0.42);
      ctx.fillStyle = 'rgba(255,60,60,' + al.toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(ex - gap, eyy, Math.max(1, 2.6 * se * 0.42), Math.max(1, 1.6 * se * 0.42), 0, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex + gap, eyy, Math.max(1, 2.6 * se * 0.42), Math.max(1, 1.6 * se * 0.42), 0, 0, 6.2832); ctx.fill();
    }

    var still = Math.abs(push) < 0.4 && (t - idleAt) > 2200;
    if (!still) raf = requestAnimationFrame(draw);
  }

  function schedule() { if (raf === null) raf = requestAnimationFrame(draw); }
  idleAt = performance.now();
  schedule();

  // a small always-on drift so the field is alive before the first scroll
  setInterval(function () { if (document.hidden) return; idleAt = performance.now(); schedule(); }, 2400);
})();
