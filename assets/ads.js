// Ad slots for بعد نص الليل.
// The owner pastes his own Adsterra / Monetag snippets into the control panel; the build
// writes them into the pages. Nothing here loads a network script by itself: an empty slot
// renders nothing, and a filled one runs exactly the code he pasted.
(function () {
  var root = document.documentElement;

  // ---------- the gate in front of the player ----------
  // Clicking "watch the film" opens the sponsor card for a few seconds before the film
  // starts. It never blocks the page: the skip button appears at once, and Escape closes it.
  var overlay = document.querySelector('[data-ad-gate]');
  if (!overlay) return;
  var adBox = overlay.querySelector('[data-ad-gate-body]');
  var skip = overlay.querySelector('[data-ad-gate-skip]');
  var target = null, timer = null, opened = 0, pending = null;

  function close() {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('ad-gate-open');
    if (timer) { clearTimeout(timer); timer = null; }
    if (pending) { var cb = pending; pending = null; cb(); return; }
    if (target) { go(target); target = null; }
  }

  // the own catalogue opens its film in a sheet, so it needs the same gate with its own callback
  window.adGateOpen = function (cb) {
    if (overlay.classList.contains('is-open')) return false;
    pending = cb;
    open(null);
    return true;
  };

  function go(el) {
    var player = document.querySelector('#player');
    if (!player) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    player.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    var video = player.querySelector('video');
    if (video) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
    if (el && el.blur) el.blur();
  }

  function open(link) {
    try { document.dispatchEvent(new CustomEvent('bnl:moment', { detail: { moment: 'gate', peak: 0.5 } })); } catch (e) {}
    target = link;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('ad-gate-open');
    if (adBox && !adBox.dataset.filled) {
      adBox.dataset.filled = '1';
      var tpl = overlay.querySelector('template[data-ad-gate-src]');
      if (tpl) {
        // scripts inside a cloned template never run, so they are rebuilt by hand
        var frag = tpl.content.cloneNode(true);
        adBox.appendChild(frag);
        tpl.content.querySelectorAll('script').forEach(function (old) {
          var s = document.createElement('script');
          for (var i = 0; i < old.attributes.length; i++) s.setAttribute(old.attributes[i].name, old.attributes[i].value);
          s.text = old.textContent;
          adBox.appendChild(s);
        });
      }
    }
    opened = Date.now();
    var wait = Number(overlay.getAttribute('data-wait') || 5) * 1000;
    skip.disabled = true;
    var left = Math.ceil(wait / 1000);
    skip.textContent = 'تخطي بعد ' + left;
    (function tick() {
      var elapsed = Date.now() - opened;
      if (elapsed >= wait) {
        skip.disabled = false;
        skip.textContent = 'شاهد الفيلم الآن';
        return;
      }
      skip.textContent = 'تخطي بعد ' + Math.ceil((wait - elapsed) / 1000);
      timer = setTimeout(tick, 400);
    })();
  }

  skip.addEventListener('click', function () { if (!skip.disabled) close(); });
  overlay.addEventListener('click', function (ev) { if (ev.target === overlay && !skip.disabled) close(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && overlay.classList.contains('is-open') && !skip.disabled) close();
  });

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href="#player"]');
    if (!a) return;
    if (!overlay.classList.contains('is-open')) {
      ev.preventDefault();
      open(a);
    }
  });
})();
