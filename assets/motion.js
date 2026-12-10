// Scroll motion, built to the Motionsites scroll/craft rules and the Scrolltide house style:
// one scroll moment (the hero), everything else quiet; transforms and opacity only;
// passive scroll + rAF with lerp smoothing and a snap; reveal gated on JS.
(function () {
  var root = document.documentElement;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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
    // stagger per group: 100ms steps, capped so a long row never waits seconds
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
    // safety: if the observer never fires, show everything anyway
    setTimeout(function () { cards.forEach(function (c) { c.classList.add('is-in'); }); }, 2600);
  }

  var hero = document.querySelector('.hero');
  var bg = document.querySelector('.hero__bg');
  var body = document.querySelector('.hero__body');
  if (!hero || !bg) return;

  var heroH = hero.offsetHeight || 1;
  var target = 0, current = 0, ticking = false, rafId = null;
  window.addEventListener('resize', function () { heroH = hero.offsetHeight || 1; }, { passive: true });

  function render() {
    var p = Math.min(1, Math.max(0, current / heroH));
    bg.style.transform = 'translate3d(0,' + (p * 14).toFixed(2) + '%,0) scale(' + (1 + p * 0.07).toFixed(3) + ')';
    if (body) body.style.opacity = String(Math.max(0, 1 - p * 1.1));
  }

  function settle() {
    var delta = target - current;
    current += delta * 0.14;                      // lerp 0.14
    if (Math.abs(delta) < 0.08) { current = target; render(); rafId = null; return; }
    render();
    rafId = requestAnimationFrame(settle);
  }

  function onScroll() {
    target = window.scrollY;
    if (target > heroH * 1.3) { current = target; return; }
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        if (rafId === null) rafId = requestAnimationFrame(settle);
      });
    }
  }

  render();
  window.addEventListener('scroll', onScroll, { passive: true });
})();
