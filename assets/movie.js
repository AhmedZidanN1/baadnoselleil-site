// Single film page built from the TMDB catalogue: poster, Arabic name beside it,
// the official trailer, and a watch slot the panel fills with a legal link.
(() => {
  const root = document.querySelector('[data-mv]');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const id = params.get('f') || (/f=(\d+)/.exec(location.hash || '') || [])[1];

  const PLATFORMS = [
    ['Netflix', (t) => `https://www.netflix.com/search?q=${encodeURIComponent(t)}`],
    ['Shahid', (t) => `https://shahid.mbc.net/ar/search?q=${encodeURIComponent(t)}`],
    ['Prime Video', (t) => `https://www.primevideo.com/search?phrase=${encodeURIComponent(t)}`],
    ['Apple TV', (t) => `https://tv.apple.com/search?term=${encodeURIComponent(t)}`],
    ['OSN', (t) => `https://www.osn.com/en-ae/search?q=${encodeURIComponent(t)}`],
  ];

  const $ = (s) => root.querySelector(s);
  const img = (p, size) => (!p ? '' : p.startsWith('http') ? p : `https://image.tmdb.org/t/p/${size || 'w500'}${p}`);
  const ar = (n) => (n || 0).toLocaleString('ar-EG');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const yt = (key) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?rel=0`;

  function youtubeId(url) {
    if (!url) return null;
    const m = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/.exec(url);
    return m ? m[1] : null;
  }

  function withTimeout(p, ms) {
    return Promise.race([p, new Promise((res) => setTimeout(() => res(null), ms))]);
  }

  async function watchLinks() {
    // Fast path first: the compact file that ships with the build. It is small, same-origin
    // and current, so the page renders without waiting on GitHub.
    try {
      const k = Number(id) % 64;
      const r = await withTimeout(fetch(`data/watch/${k}.json`, { cache: 'no-store' }), 4000);
      if (r && r.ok) {
        const j = await r.json();
        if (j && Object.keys(j).length) return { map: j, compact: true };
      }
    } catch (e) {}
    try {
      const r = await withTimeout(fetch('data/watch-links.min.json', { cache: 'no-store' }), 4000);
      if (r && r.ok) {
        const j = await r.json();
        if (j && Object.keys(j).length) return { map: j, compact: true };
      }
    } catch (e) {}
    // Fallback: the repo copy, for a link the panel wrote since the last build.
    try {
      const bust = Math.floor(Date.now() / 60000);
      const r = await withTimeout(fetch('https://raw.githubusercontent.com/AhmedZidanN1/baadnoselleil-site/main/data/watch-links.json?v=' + bust, { cache: 'no-store' }), 6000);
      if (r && r.ok) return { map: await r.json(), compact: false };
    } catch (e) {}
    try {
      const r = await withTimeout(fetch('data/watch-links.json', { cache: 'no-store' }), 4000);
      if (r && r.ok) return { map: await r.json(), compact: false };
    } catch (e) {}
    return { map: {}, compact: false };
  }

  if (!id) {
    $('[data-mv-title]').textContent = 'مفيش فيلم محدد';
    return;
  }

  Promise.all([
    withTimeout(fetch(`data/films/${Number(id) % 64}.json`, { cache: 'no-store' }).then((r) => (r && r.ok ? r.json() : null)).catch(() => null), 4000)
      .then((bucket) => bucket || fetch('data/catalogue.json').then((r) => r.json()).catch(() => ({ films: [] })))
      .then((b) => (Array.isArray(b) ? { films: b } : b)),
    fetch('data/trailers.json').then((r) => r.json()).catch(() => ({})),
    watchLinks(),
  ]).then(([cat, trailers, linksPack]) => {
    const links = (linksPack && linksPack.map) || {};
    const f = (cat.films || []).find((x) => String(x.id) === String(id));
    if (!f) {
      $('[data-mv-title]').textContent = 'الفيلم ده مش موجود في الكتالوج';
      return;
    }
    const name = f.title || f.titleOriginal || '';
    document.title = `${name} (${f.year}) — إعلان ومكان المشاهدة | بعد نص الليل`;
    const desc = (f.overview || '').slice(0, 155);
    const md = document.querySelector('meta[name="description"]');
    if (md && desc) md.setAttribute('content', desc);

    const poster = $('[data-mv-poster]');
    poster.src = img(f.poster);
    poster.alt = name;

    $('[data-mv-title]').textContent = name;
    const orig = $('[data-mv-orig]');
    if (f.titleOriginal && f.titleOriginal !== name) { orig.textContent = f.titleOriginal; orig.hidden = false; } else orig.hidden = true;

    $('[data-mv-meta]').textContent = [f.year, (f.genres || []).join(' · '), f.rating ? '★ ' + f.rating.toFixed(1) : '', f.votes ? ar(f.votes) + ' تقييم' : '']
      .filter(Boolean).join(' · ');

    const story = $('[data-mv-story]');
    if (f.overview) story.textContent = f.overview;
    else { story.textContent = 'الملخص العربي مش متوفر للفيلم ده على TMDB بعد.'; story.style.color = '#8b8b98'; }

    // official trailer
    const trailerBox = $('[data-mv-trailer]');
    const t = trailers[String(f.id)];
    if (t && t.key) {
      trailerBox.innerHTML = `<div class="mv__trailer"><iframe src="${yt(t.key)}" title="الإعلان الرسمي — ${esc(f.titleOriginal || name)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
    } else {
      trailerBox.innerHTML = '<p class="mv__note">الإعلان الرسمي مش متاح على TMDB للفيلم ده، فمكانه سايب فاضي.</p>';
    }

    // watch slot
    const watch = $('[data-mv-watch]');
    let rec = links[String(f.id)];
    if (Array.isArray(rec)) rec = { url: rec[0], provider: rec[1], kind: rec[2], region: rec[3] };
    const url = typeof rec === 'string' ? rec : (rec && rec.url) || '';
    if (url) {
      const vid = youtubeId(url);
      if (vid) {
        watch.innerHTML =
          `<div class="mv__player"><iframe src="${yt(vid)}" title="${esc(name)} — الفيلم كامل" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>` +
          `<div class="mv__watch"><a class="btn btn--primary" href="${esc(url)}" target="_blank" rel="noopener">شاهد الفيلم</a></div>` +
          `<p class="mv__note">النسخة دي من قناة صاحب الحق على يوتيوب، ومتضمّنة هنا مش مستضافة عندنا.</p>`;
      } else {
        // a legal where-to-watch destination: name the platform and say what it costs
        const pv = (rec && rec.provider) || '';
        const kind = (rec && rec.kind) || '';
        const region = (rec && rec.region) || '';
        const where = region === 'US' ? ' (متاح في أمريكا)' : '';
        let label = 'شاهد الفيلم';
        let note = 'لينك المشاهدة من مصدره الأصلي.';
        if (pv && kind === 'free') { label = `شاهد على ${pv}`; note = `الفيلم متاح مجانًا على ${pv}${where}. الزرار بيفتح صفحته الرسمية.`; }
        else if (pv && kind === 'ads') { label = `شاهد على ${pv}`; note = `الفيلم متاح مجانًا مع إعلانات على ${pv}${where}. الزرار بيفتح صفحته الرسمية.`; }
        else if (pv && kind === 'sub') { label = `شاهد على ${pv}`; note = `الفيلم متاح على ${pv} بالاشتراك${where}. الزرار بيفتح صفحته الرسمية.`; }
        else if (kind === 'rentbuy') { label = 'فين تشوفه'; note = 'مفيش مصدر مجاني دلوقتي. الزرار بيفتح صفحة بتوريك أقرب منصة قانونية (إيجار أو شراء).'; }
        watch.innerHTML =
          `<div class="mv__watch"><a class="btn btn--primary" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a></div>` +
          `<p class="mv__note">${esc(note)}</p>`;
      }
    } else {
      watch.innerHTML =
        '<div class="mv__watch"><button class="btn btn--primary" type="button" disabled aria-disabled="true">شاهد الفيلم</button></div>' +
        '<p class="mv__note">مفيش نسخة كاملة قانونية متاحة للفيلم ده لحد دلوقتي. أول ما يتحط لينك مشاهدة في اللوحة، الزرار ده يشتغل والفيلم يتشغّل هنا.</p>';
    }

    const linksBox = $('[data-mv-links]');
    linksBox.innerHTML = PLATFORMS.map(
      ([nm, href]) => `<a class="pill" href="${href(f.titleOriginal || name)}" target="_blank" rel="noopener">${nm}</a>`
    ).join('');
  });
})();
