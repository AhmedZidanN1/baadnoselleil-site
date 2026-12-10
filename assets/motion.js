// Scroll-driven depth: transforms and opacity only, no scroll hijacking, no layout reads in the scroll handler.
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const hero = document.querySelector('.hero');
  const bg = document.querySelector('.hero__bg');
  const body = document.querySelector('.hero__body');
  const cards = Array.prototype.slice.call(document.querySelectorAll('.card'));

  if ('IntersectionObserver' in window && cards.length) {
    document.documentElement.classList.add('has-motion');
    const io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );
    cards.forEach(function (c) { io.observe(c); });
  }

  // safety: if the observer never fires, show everything anyway
  setTimeout(function () { cards.forEach(function (c) { c.classList.add('is-in'); }); }, 2600);

  if (!hero || !bg) return;

  let heroH = hero.offsetHeight || 1;
  let ticking = false;
  window.addEventListener('resize', function () { heroH = hero.offsetHeight || 1; }, { passive: true });

  function frame() {
    ticking = false;
    const y = window.scrollY;
    if (y > heroH * 1.3) return;
    const p = Math.min(1, Math.max(0, y / heroH));
    bg.style.transform = 'translate3d(0,' + (p * 14).toFixed(2) + '%,0) scale(' + (1 + p * 0.07).toFixed(3) + ')';
    if (body) body.style.opacity = String(Math.max(0, 1 - p * 1.1));
  }

  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
  }, { passive: true });
})();
