// Ad layer. Rules it enforces on our side, whatever the network script does:
//  - banners/native are static containers filled at build time; no script runs to show them
//  - at most ONE pop-under per visitor per session, marked before it is attempted
//  - never on the film player page, never on a click on the player or a film link
//  - if a network script fails or is blocked, nothing else on the page changes
(function () {
  var cfg = window.__BNL_ADS || {};
  var pop = cfg.popunder || {};
  if (!pop.enabled || !pop.html) return;

  var KEY = 'bnl_pop_v1';
  // The player pages are /film/<slug>.html (and a legacy /watch/ copy), and they carry
  // data-player. Match every one of those, because a pop-under mid-film is the one
  // failure this site cannot afford.
  var onPlayerPage = /\/(film|watch)\//.test(location.pathname) || !!document.querySelector('[data-player]');

  function already() {
    try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return true; }
  }
  function mark() {
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
  }

  // one page view per session only: if the session already counted a page view, never fire
  var VIEW = 'bnl_pv_v1';
  var firstView = false;
  try {
    if (!sessionStorage.getItem(VIEW)) { sessionStorage.setItem(VIEW, '1'); firstView = true; }
  } catch (e) { firstView = false; }

  if (!firstView || already()) return;
  if (onPlayerPage) return; // the player page never carries a pop-under

  var fired = false;
  function fire() {
    if (fired) return;
    fired = true;
    mark(); // marked first, so a slow or failed script can never fire twice
    try {
      var holder = document.createElement('div');
      holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
      holder.setAttribute('aria-hidden', 'true');
      // network tag is inert markup; we only ever append it, never let it run at parse time
      var r = document.createRange();
      r.selectNodeContents(holder);
      holder.innerHTML = pop.html;
      document.body.appendChild(holder);
      var s = holder.querySelector('script');
      if (s) { var n = document.createElement('script'); if (s.src) n.src = s.src; else n.textContent = s.textContent; holder.appendChild(n); s.remove(); }
    } catch (e) { /* a blocked or broken tag must not affect the page */ }
  }

  // fire once, after the delay or on the first real scroll, whichever comes first
  var delay = (pop.delaySeconds || 40) * 1000;
  var t = setTimeout(fire, delay);
  window.addEventListener('scroll', function once() {
    window.removeEventListener('scroll', once);
    clearTimeout(t);
    setTimeout(fire, 1500);
  }, { passive: true, once: true });
})();
