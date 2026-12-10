// Nav solid on scroll + browse filters + query params
(function () {
  const nav = document.getElementById('nav');
  const onScroll = () => nav && nav.classList.toggle('is-solid', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const grid = document.getElementById('grid');
  if (!grid) return;

  const cards = [...grid.querySelectorAll('.card')];
  const empty = document.getElementById('empty');
  const state = { genre: 'all', year: 'all', type: 'all', q: '' };

  function apply() {
    let shown = 0;
    cards.forEach((c) => {
      const genres = (c.dataset.genres || '').split(',');
      const ok =
        (state.genre === 'all' || genres.includes(state.genre)) &&
        (state.year === 'all' || c.dataset.year === state.year) &&
        (state.type === 'all' ||
          (state.type === 'pd' ? c.dataset.type === 'pd' || c.dataset.type === 'yt' : c.dataset.type === state.type)) &&
        (!state.q || c.textContent.includes(state.q));
      c.hidden = !ok;
      if (ok) shown++;
    });
    if (empty) empty.hidden = shown > 0;
  }

  document.querySelectorAll('.chip--filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.filter;
      state[key] = btn.dataset.value;
      document
        .querySelectorAll(`.chip--filter[data-filter="${key}"]`)
        .forEach((b) => b.classList.toggle('is-on', b === btn));
      apply();
    });
  });

  const params = new URLSearchParams(location.search);
  if (params.get('q')) state.q = params.get('q');
  if (params.get('type')) {
    state.type = params.get('type');
    document.querySelectorAll('.chip--filter[data-filter="type"]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.value === state.type)
    );
  }
  if (params.get('shelf')) state.q = '';
  apply();
})();
