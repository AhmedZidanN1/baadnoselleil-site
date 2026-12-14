// Our own catalogue: the film plays inside the page, from the rights holder's upload.
(() => {
  const films = window.OWN_FILMS || [];
  const sheet = document.querySelector('[data-own-sheet]');
  if (!sheet) return;
  const player = sheet.querySelector('[data-own-player]');
  const title = sheet.querySelector('[data-own-title]');
  const meta = sheet.querySelector('[data-own-meta]');
  const text = sheet.querySelector('[data-own-text]');
  const src = sheet.querySelector('[data-own-src]');

  function open(f) {
    player.innerHTML = f.yt
      ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(f.yt)}?rel=0&autoplay=1" title="${f.t.replace(/"/g, '')}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>`
      : '<p class="own-sheet__note">مفيش نسخة متاحة للفيلم ده دلوقتي.</p>';
    title.textContent = f.t;
    meta.textContent = [f.o, f.y, f.g].filter(Boolean).join(' · ');
    text.textContent = f.d;
    src.textContent = f.src ? 'الفيلم منشور على قناة ' + f.src + ' على يوتيوب، ومتضمّن من عندهم.' : '';
    sheet.classList.add('is-open');
    sheet.setAttribute('aria-hidden', 'false');
    document.body.classList.add('own-open');
    history.replaceState(null, '', '#f=' + f.slug);
  }

  function close() {
    player.innerHTML = '';
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('own-open');
    history.replaceState(null, '', location.pathname + location.search);
  }

  // the sponsor gate runs first when ads are on, then the film opens
  function play(f) {
    try { document.dispatchEvent(new CustomEvent('bnl:moment', { detail: { moment: 'film', peak: 0.34 } })); } catch (e) {}
    if (typeof window.adGateOpen === 'function' && window.adGateOpen(() => open(f))) return;
    open(f);
  }

  document.querySelectorAll('[data-own]').forEach((el) => {
    el.addEventListener('click', () => {
      const f = films.find((x) => x.slug === el.dataset.own);
      if (f) play(f);
    });
  });
  sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-own-close]')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  const h = /#f=([\w-]+)/.exec(location.hash || '');
  if (h) { const f = films.find((x) => x.slug === h[1]); if (f) play(f); }
})();
