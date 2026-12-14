// Scroll motion for بعد نص الليل.
// Three jobs: a genre loading veil and cursor, a staggered reveal, and 3D depth on
// every poster that follows the scroll. Transforms and opacity only, passive scroll,
// one rAF loop that sleeps when the page is still, and nothing at all under
// prefers-reduced-motion.
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- loading veil ----------
  // The first frame should already feel like the genre: black, grain, a red line filling.
  var veil = document.createElement('div');
  veil.className = 'veil';
  veil.setAttribute('aria-hidden', 'true');
  veil.innerHTML = '<span class="veil__mark">بعد نص الليل</span><span class="veil__bar"><i></i></span>';
  if (document.body) document.body.appendChild(veil);
  var veilGone = false;
  function dropVeil() {
    if (veilGone) return;
    veilGone = true;
    veil.classList.add('is-done');
    setTimeout(function () { if (veil.parentNode) veil.parentNode.removeChild(veil); }, 1000);
  }
  if (document.readyState === 'complete') setTimeout(dropVeil, 220);
  else window.addEventListener('load', function () { setTimeout(dropVeil, 220); });
  setTimeout(dropVeil, 3200); // a slow image must never trap the page

  // ---------- cursor ----------
  // A thin ring with a red core; it swells over anything clickable. Pointer devices only.
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && !reduce) {
    var ring = document.createElement('div');
    ring.className = 'cursor';
    ring.setAttribute('aria-hidden', 'true');
    ring.innerHTML = '<span class="cursor__dot"></span>';
    document.body.appendChild(ring);
    root.classList.add('has-cursor');
    var cx = window.innerWidth / 2, cy = window.innerHeight / 2, tx = cx, ty = cy, cursorOn = false;
    document.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!cursorOn) { cursorOn = true; ring.classList.add('is-on'); }
      var hit = e.target.closest && e.target.closest('a, button, .card, input, select, .chip');
      ring.classList.toggle('is-hot', !!hit);
    }, { passive: true });
    document.addEventListener('pointerleave', function () { ring.classList.remove('is-on'); });
    (function follow() {
      cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
      ring.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      requestAnimationFrame(follow);
    })();
  }

  // ---------- reveal ----------
  var allCards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  // A card inside a horizontal shelf is often off-screen sideways, so a vertical
  // IntersectionObserver never marks it and it stays at opacity 0: the row then
  // reads as a strip of empty boxes. Shelves reveal immediately; only the grids
  // below the fold are gated on scroll.
  var inTrack = function (c) { return !!c.closest('.row__track'); };
  allCards.filter(inTrack).forEach(function (c) { c.classList.add('is-in'); });
  var cards = allCards.filter(function (c) { return !inTrack(c); });
  var groups = Array.prototype.slice.call(document.querySelectorAll('.row__track, #grid'));

  if ('IntersectionObserver' in window && cards.length) {
    root.classList.add('has-motion');
    groups.forEach(function (g) {
      Array.prototype.forEach.call(g.querySelectorAll('.card'), function (c, i) {
        c.style.setProperty('--d', Math.min(i, 5) * 100 + 'ms');
      });
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -10% 0px' });
    cards.forEach(function (c) { io.observe(c); });
    setTimeout(function () { cards.forEach(function (c) { c.classList.add('is-in'); }); }, 2600);
  }

  // ---------- word-by-word horror reveal ----------
  // Every heading is split into words that arrive one after another, rising out of blur.
  // Arabic splits on spaces like any other script, and the spans keep the text selectable.
  function splitWords(el) {
    if (!el || el.dataset.split === '1') return;
    var text = el.textContent || '';
    if (!text.trim()) return;
    el.dataset.split = '1';
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(/(\s+)/).forEach(function (part, i) {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(part)); return; }
      var span = document.createElement('span');
      span.className = 'rv-word';
      span.style.setProperty('--i', String(i));
      span.textContent = part;
      el.appendChild(span);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.row__title, .section-head h1, .section-head h2, .hero__title, .browse__head h1'), splitWords);

  // Section heads build in as they arrive: the rule under the title wipes open.
  var heads = Array.prototype.slice.call(document.querySelectorAll('.row__head, .section-head, .hero__body'));
  if ('IntersectionObserver' in window && heads.length) {
    var hio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); hio.unobserve(e.target); }
      });
    }, { threshold: 0.4 });
    heads.forEach(function (h) { hio.observe(h); });
  }

  if (reduce) return;

  // ---------- scroll-driven depth ----------
  var hero = document.querySelector('.hero');
  var bg = document.querySelector('.hero__bg');
  var body = document.querySelector('.hero__body');
  var heroTitle = document.querySelector('.hero__title');

  var MODES = ['rack', 'tip', 'dolly', 'twist'];
  Array.prototype.forEach.call(document.querySelectorAll('.row'), function (r, i) {
    r.setAttribute('data-motion', MODES[i % MODES.length]);
  });

  var posters = Array.prototype.slice.call(document.querySelectorAll('.card__img'));
  var tracks = Array.prototype.slice.call(document.querySelectorAll('.row__track'));
  var rows = Array.prototype.slice.call(document.querySelectorAll('.row'));

  var vh = window.innerHeight, vw = window.innerWidth;
  var heroH = hero ? (hero.offsetHeight || 1) : 1;
  window.addEventListener('resize', function () {
    vh = window.innerHeight; vw = window.innerWidth;
    heroH = hero ? (hero.offsetHeight || 1) : 1;
  }, { passive: true });

  var lastY = window.scrollY, rafId = null, idle = null;

  function paint() {
    var y = window.scrollY;
    var docH = document.documentElement.scrollHeight - vh;
    root.style.setProperty('--sp', (docH > 0 ? Math.min(1, y / docH) : 0).toFixed(4));

    // hero: the poster drifts, grows and tilts away as the page starts moving
    if (hero && bg) {
      var p = Math.min(1, Math.max(0, y / heroH));
      bg.style.transform = 'translate3d(0,' + (p * 14).toFixed(2) + '%,0) scale(' + (1 + p * 0.07).toFixed(3) + ') rotateX(' + (p * 4).toFixed(2) + 'deg)';
      if (body) body.style.opacity = String(Math.max(0, 1 - p * 1.1));
      if (heroTitle) heroTitle.style.transform = 'translate3d(0,' + (p * -30).toFixed(1) + 'px,0)';
    }

    // rows: every shelf is a 3D plane, but no two shelves move the same way.
    // rack  - swings on X like a rack you walk past
    // tip   - tips away on X with a hair of roll
    // dolly - pushes back and shrinks as it leaves the middle of the screen
    // twist - rotates on Y, the shelf turns its shoulder to you
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var rect = row.getBoundingClientRect();
      if (rect.bottom < -140 || rect.top > vh + 140) continue;
      var mid = rect.top + rect.height / 2;
      var t = (mid - vh / 2) / (vh / 2);
      var c = Math.max(-1, Math.min(1, t));
      var a = Math.abs(c);
      var mode = row.getAttribute('data-motion') || 'rack';
      var rx = 0, ry = 0, rz = 0, z = 0, sc = 1;
      if (mode === 'tip') { rx = -c * 7.5; rz = c * 0.8; z = -a * 10; sc = 1 - a * 0.012; }
      else if (mode === 'dolly') { z = -a * 95; sc = 1 - a * 0.035; rx = c * 1.5; }
      else if (mode === 'twist') { ry = c * 7; rx = c * 2.2; z = -a * 42; rz = c * 0.5; }
      else { rx = c * 5; z = -a * 26; }
      row.style.setProperty('--row-rx', rx.toFixed(2) + 'deg');
      row.style.setProperty('--row-ry', ry.toFixed(2) + 'deg');
      row.style.setProperty('--row-rz', rz.toFixed(2) + 'deg');
      row.style.setProperty('--row-z', z.toFixed(1) + 'px');
      row.style.setProperty('--row-sc', sc.toFixed(3));
    }

    // posters: depth follows where the card sits against the middle of the screen.
    // Inside a shelf the swing is sideways (the row reads as a rack you walk past);
    // in a grid it is vertical (the wall tips up as you scroll into it).
    for (var i = 0; i < posters.length; i++) {
      var el = posters[i];
      var rc = el.getBoundingClientRect();
      if (rc.bottom < -120 || rc.top > vh + 120) continue;
      var card = el.parentNode;
      if (!card) continue;
      var inShelf = !!el.closest('.row__track');
      if (inShelf) {
        var dx = (rc.left + rc.width / 2) - vw / 2;
        var k = Math.max(-1, Math.min(1, dx / (vw * 0.75)));
        card.style.setProperty('--ry', (k * 14).toFixed(2) + 'deg');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--z', (-Math.abs(k) * 55).toFixed(1) + 'px');
      } else {
        var dy = (rc.top + rc.height / 2) - vh / 2;
        var v = Math.max(-1, Math.min(1, dy / (vh * 0.9)));
        card.style.setProperty('--rx', (v * 7).toFixed(2) + 'deg');
        card.style.setProperty('--ry', (v * -4).toFixed(2) + 'deg');
        card.style.setProperty('--z', (-Math.abs(v) * 40).toFixed(1) + 'px');
      }
    }
    rafId = null;
  }

  function schedule() {
    if (rafId === null) rafId = requestAnimationFrame(paint);
  }

  window.addEventListener('scroll', function () {
    root.classList.add('is-scrolling');
    if (idle) clearTimeout(idle);
    idle = setTimeout(function () { root.classList.remove('is-scrolling'); }, 160);
    schedule();
  }, { passive: true });

  // a shelf can also be dragged sideways with a trackpad: repaint on horizontal scroll too
  tracks.forEach(function (t) {
    t.addEventListener('scroll', function () {
      root.classList.add('is-scrolling');
      if (idle) clearTimeout(idle);
      idle = setTimeout(function () { root.classList.remove('is-scrolling'); }, 160);
      schedule();
    }, { passive: true });
  });

  // nav tightens once the page has moved off the top
  var nav = document.getElementById('nav');
  if (nav) {
    var onNav = function () { nav.classList.toggle('is-stuck', window.scrollY > 40); };
    window.addEventListener('scroll', onNav, { passive: true });
    onNav();
  }

  paint();
  lastY = window.scrollY;
})();
