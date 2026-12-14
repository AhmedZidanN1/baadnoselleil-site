// Catalogue page: thousands of horror + crime films (2000 and later) pulled from TMDB.
// The JSON is fetched once, filtered in the browser, and the grid grows as you scroll,
// so the page stays light however big the catalogue gets.
(() => {
  const grid = document.querySelector('[data-cat-grid]');
  if (!grid) return;
  const state = {
    films: [],
    view: [],
    q: '',
    genre: 'all',
    sort: 'votes',
    shown: 0,
    step: 48,
  };
  const countEl = document.querySelector('[data-cat-count]');
  const moreBtn = document.querySelector('[data-cat-more]');
  const drawer = document.querySelector('[data-cat-drawer]');
  let current = null;

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(ta);
  }

  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();

  const img = (p, size = 'w342') => (p ? `https://image.tmdb.org/t/p/${size}${p}` : '');
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const PLATFORMS = [
    ['Netflix', (t) => `https://www.netflix.com/search?q=${encodeURIComponent(t)}`],
    ['Shahid', (t) => `https://shahid.mbc.net/ar/search?q=${encodeURIComponent(t)}`],
    ['Prime Video', (t) => `https://www.primevideo.com/search?phrase=${encodeURIComponent(t)}`],
    ['Apple TV', (t) => `https://tv.apple.com/search?term=${encodeURIComponent(t)}`],
    ['OSN', (t) => `https://www.osn.com/en-ae/search?q=${encodeURIComponent(t)}`],
  ];

  function apply() {
    const q = norm(state.q);
    let list = state.films;
    if (state.genre !== 'all') list = list.filter((f) => f.genres.includes(state.genre));
    if (q) {
      const parts = q.split(' ').filter(Boolean);
      list = list.filter((f) => {
        const hay = norm(f.title) + ' ' + norm(f.titleOriginal);
        return parts.every((p) => hay.includes(p));
      });
    }
    const sorted = list.slice();
    if (state.sort === 'new') sorted.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
    else if (state.sort === 'rating') sorted.sort((a, b) => b.rating - a.rating || b.votes - a.votes);
    else if (state.sort === 'az') sorted.sort((a, b) => (a.titleOriginal || a.title).localeCompare(b.titleOriginal || b.title, 'en'));
    state.view = sorted;
    state.shown = 0;
    grid.innerHTML = '';
    if (countEl) countEl.textContent = sorted.length.toLocaleString('ar-EG');
    render();
  }

  function render() {
    const slice = state.view.slice(state.shown, state.shown + state.step);
    const frag = document.createDocumentFragment();
    for (const f of slice) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'cat-card';
      el.dataset.id = f.id;
      el.innerHTML =
        `<img class="cat-card__img" src="${img(f.poster)}" alt="${esc(f.titleOriginal || f.title)}" loading="lazy" decoding="async">` +
        `<span class="cat-card__body"><span class="cat-card__ar">${esc(f.title)}</span>` +
        `<span class="cat-card__title" dir="ltr">${esc(f.titleOriginal || f.title)}</span>` +
        `<span class="cat-card__meta">${f.year} · ${esc(f.genres[0] || '')}${f.rating ? ' · ★ ' + f.rating.toFixed(1) : ''}</span></span>`;
      frag.appendChild(el);
    }
    grid.appendChild(frag);
    state.shown += slice.length;
    if (moreBtn) moreBtn.hidden = state.shown >= state.view.length;
    const label = document.querySelector('[data-cat-shown]');
    if (label) label.textContent = `${state.shown.toLocaleString('ar-EG')} من ${state.view.length.toLocaleString('ar-EG')}`;
  }

  function open(f) {
    if (!drawer) return;
    drawer.querySelector('[data-d-title]').textContent = f.titleOriginal || f.title;
    drawer.querySelector('[data-d-sub]').textContent = f.title && f.title !== f.titleOriginal ? f.title : '';
    const art = drawer.querySelector('[data-d-poster]');
    art.src = img(f.poster, 'w500');
    art.alt = f.titleOriginal || f.title;
    const back = drawer.querySelector('[data-d-backdrop]');
    if (f.backdrop) { back.src = img(f.backdrop, 'w780'); back.hidden = false; } else { back.hidden = true; back.removeAttribute('src'); }
    drawer.querySelector('[data-d-meta]').textContent = [f.year, f.genres.join(' · '), f.rating ? '★ ' + f.rating.toFixed(1) : '', f.votes ? f.votes + ' تقييم' : '']
      .filter(Boolean).join(' · ');
    const story = drawer.querySelector('[data-d-story]');
    if (f.overview) {
      story.textContent = f.overview;
      story.removeAttribute('data-lang');
    } else {
      story.textContent = 'الملخص العربي مش متوفر للفيلم ده على TMDB بعد.';
      story.setAttribute('data-lang', 'none');
    }
    const pageLink = drawer.querySelector('[data-d-page]');
    if (pageLink) {
      // straight to the film's own static page: that is the URL in the sitemap, so the
      // catalogue hands the crawler a real link instead of a query string.
      const sl = String(f.titleOriginal || f.title || 'film').normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '').toLowerCase() || 'film';
      pageLink.href = 'movie/' + sl + '-' + f.id + '.html';
    }
    const links = drawer.querySelector('[data-d-links]');
    links.innerHTML = PLATFORMS.map(
      ([name, href]) => `<a class="pill" href="${href(f.titleOriginal || f.title)}" target="_blank" rel="noopener">${name}</a>`
    ).join('');
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cat-open');
    current = f;
    const note = drawer.querySelector('[data-d-share-note]');
    if (note) note.hidden = true;
    try { history.replaceState(null, '', '#f=' + f.id); } catch (e) {}
  }

  function close() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('cat-open');
    current = null;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }

  function fromHash() {
    const m = /(?:^|[#&])f=(\d+)/.exec(location.hash || '');
    if (!m) return null;
    return state.films.find((x) => String(x.id) === m[1]) || null;
  }

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.cat-card');
    if (!card) return;
    const f = state.films.find((x) => String(x.id) === card.dataset.id);
    if (f) open(f);
  });
  if (drawer) {
    drawer.addEventListener('click', (e) => {
      if (e.target.closest('[data-d-close]') || e.target === drawer) close();
      const share = e.target.closest('[data-d-share]');
      if (share && current) {
        const url = location.origin + location.pathname + '#f=' + current.id;
        const done = () => {
          const note = drawer.querySelector('[data-d-share-note]');
          if (note) note.hidden = false;
          share.textContent = 'اتنسخ ✓';
          setTimeout(() => { share.textContent = 'انسخ لينك الفيلم'; }, 2500);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
        } else fallbackCopy(url, done);
      }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    window.addEventListener('hashchange', () => {
      const f = fromHash();
      if (f) open(f); else close();
    });
  }
  const search = document.querySelector('[data-cat-search]');
  if (search) search.addEventListener('input', () => { state.q = search.value; apply(); });
  document.querySelectorAll('[data-cat-genre]').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('[data-cat-genre]').forEach((x) => x.classList.toggle('is-on', x === b));
      state.genre = b.dataset.catGenre;
      apply();
    })
  );
  const sort = document.querySelector('[data-cat-sort]');
  if (sort) sort.addEventListener('change', () => { state.sort = sort.value; apply(); });
  if (moreBtn) moreBtn.addEventListener('click', render);
  const sentinel = document.querySelector('[data-cat-sentinel]');
  if (sentinel && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) render(); }, { rootMargin: '600px' }).observe(sentinel);
  }

  fetch('data/catalogue.json')
    .then((r) => r.json())
    .then((d) => {
      state.films = d.films || [];
      apply();
      const deep = fromHash();
      if (deep) open(deep);
    })
    .catch(() => {
      if (countEl) countEl.textContent = 'مش قادر أحمّل الكتالوج دلوقتي';
    });
})();
