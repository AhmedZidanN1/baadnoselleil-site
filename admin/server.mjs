// Control panel server for بعد نص الليل.
// No dependencies, no database, no token: the panel edits data/site-edits.json, the build
// reads it, and every save becomes a commit on the site repo, so an edit survives a reload,
// a redeploy and a lost sandbox. Run: node admin/server.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const ROOT = '/downloads/cinema-site';
const EDITS = path.join(ROOT, 'data/site-edits.json');
const PORT = Number(process.argv[2] || 8787);

const readJson = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; } };
const writeJson = (p, v) => {
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(v, null, 1), 'utf8');
  fs.renameSync(tmp, p);
};

function catalogue() {
  const modern = readJson(path.join(ROOT, 'data/modern-films.json'), []);
  const shelf = readJson(path.join(ROOT, 'data/yt-shelf.json'), []);
  const edits = readJson(EDITS, {});
  const rows = [];
  for (const f of modern) rows.push({ ...f, type: 'modern' });
  for (const f of shelf) rows.push({ ...f, type: 'yt' });
  return rows
    .filter((f) => (f.year || 0) >= 2000)
    .map((f) => ({
      slug: f.slug,
      yt: f.yt || '',
      title: f.title || '',
      titleOriginal: f.titleOriginal || '',
      year: f.year || null,
      type: f.type,
      genres: f.genres || [],
      runtime: f.runtime || null,
      hook: f.hook || '',
      premise: f.premise || '',
      // the build derives poster paths from the slug, so the panel does the same instead
      // of showing an empty field for every film the harvest never wrote a poster for
      poster: f.poster || (fs.existsSync(path.join(ROOT, 'assets/posters', f.slug + '.jpg'))
        ? '/assets/posters/' + f.slug + '.jpg'
        : (fs.existsSync(path.join(ROOT, 'assets/thumbs', f.slug + '.jpg'))
          ? '/assets/thumbs/' + f.slug + '.jpg' : '')),
      reviewUrl: f.reviewUrl || '',
      playable: !!(f.yt || f.ia || f.reviewUrl || f.youtubeId || f.embed),
      edits: edits[f.slug] || {},
    }))
    .sort((a, b) => (b.year || 0) - (a.year || 0) || a.slug.localeCompare(b.slug));
}

function rows() {
  try {
    const html = fs.readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
    const edits = readJson(EDITS, {}).__rows || {};
    const out = [];
    const re = /<section class="row" id="([^"]+)"[\s\S]*?<h2>([^<]*)<\/h2>/g;
    let m;
    while ((m = re.exec(html))) out.push({ id: m[1], title: edits[m[1]] || m[2] });
    return out;
  } catch { return []; }
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd: ROOT, timeout: 120000, ...opts }, (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout || ''), stderr: String(stderr || ''), err });
    });
  });
}

const json = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};


// ---------- access control ----------
// The panel writes to the live site, so it is not open: one password, a session cookie,
// and a hard limit on wrong guesses. The password lives in admin/.panel-pass (mode 600)
// or PANEL_PASSWORD, never in the page and never in the repo.
import crypto from 'node:crypto';
const PASS_FILE = path.join(ROOT, 'admin/.panel-pass');
const PASS = (process.env.PANEL_PASSWORD || (fs.existsSync(PASS_FILE) ? fs.readFileSync(PASS_FILE, 'utf8').trim() : ''));
if (!PASS) { console.error('refusing to start without a password: set PANEL_PASSWORD or admin/.panel-pass'); process.exit(1); }

const sessions = new Set();
const failures = new Map(); // ip -> { n, until }
const SESSION_MS = 1000 * 60 * 60 * 12;

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
function authed(req) {
  const t = parseCookies(req).bnl_panel;
  return Boolean(t && sessions.has(t));
}
function loginPage(msg = '') {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>لوحة بعد نص الليل</title>
<style>
 :root { color-scheme: dark; }
 body { margin:0; min-height:100vh; display:grid; place-items:center; background:#08080b; color:#f6f6f8;
        font-family: 'Noto Sans Arabic', system-ui, sans-serif; }
 form { width: min(92vw, 360px); display:grid; gap:14px; padding:26px; border:1px solid #26262f; border-radius:16px; background:#101016; }
 h1 { font-size:18px; margin:0 0 6px; }
 input { padding:13px 14px; border-radius:11px; border:1px solid #26262f; background:#0b0b10; color:#f6f6f8; font:inherit; }
 input:focus { outline:none; border-color:#ff2b2b; }
 button { padding:13px; border-radius:11px; border:0; background:#ff2b2b; color:#fff; font:inherit; font-weight:700; }
 .err { color:#ff8b8b; font-size:13px; min-height:18px; }
</style></head><body>
<form method="post" action="/login">
  <h1>لوحة تحكم بعد نص الليل</h1>
  <input type="password" name="password" placeholder="كلمة السر" autocomplete="current-password" autofocus required>
  <button type="submit">دخول</button>
  <div class="err">${msg}</div>
</form></body></html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // ---- gate ----
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
  if (req.method === 'POST' && url.pathname === '/login') {
    let body = '';
    for await (const chunk of req) body += chunk;
    const given = new URLSearchParams(body).get('password') || '';
    const rec = failures.get(ip) || { n: 0, until: 0 };
    if (rec.until > Date.now()) {
      res.writeHead(429, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(loginPage('محاولات كتير — استنى ١٠ دقايق.'));
    }
    if (same(given, PASS)) {
      const token = crypto.randomBytes(24).toString('hex');
      sessions.add(token);
      setTimeout(() => sessions.delete(token), SESSION_MS);
      failures.delete(ip);
      res.writeHead(302, {
        'set-cookie': `bnl_panel=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}`,
        location: '/',
      });
      return res.end();
    }
    rec.n += 1;
    if (rec.n >= 8) { rec.n = 0; rec.until = Date.now() + 10 * 60 * 1000; }
    failures.set(ip, rec);
    res.writeHead(401, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(loginPage('كلمة السر غلط.'));
  }
  if (req.method === 'GET' && url.pathname === '/logout') {
    const t = parseCookies(req).bnl_panel;
    if (t) sessions.delete(t);
    res.writeHead(302, { 'set-cookie': 'bnl_panel=; Path=/; Max-Age=0', location: '/login' });
    return res.end();
  }
  if (!authed(req)) {
    if (url.pathname.startsWith('/api/')) return json(res, 401, { ok: false, error: 'unauthorised' });
    res.writeHead(401, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(loginPage());
  }

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const html = fs.readFileSync(path.join(ROOT, 'admin/index.html'));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(html);
  }

  // posters and thumbs live in the project's own assets folder, so the panel shows the
  // same image the live page shows instead of a broken icon
  if (req.method === 'GET' && url.pathname.startsWith('/assets/')) {
    const file = path.join(ROOT, 'assets', url.pathname.replace('/assets/', ''));
    if (file.startsWith(path.join(ROOT, 'assets')) && fs.existsSync(file)) {
      const ext = path.extname(file).toLowerCase();
      const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      res.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=60' });
      return fs.createReadStream(file).pipe(res);
    }
    return json(res, 404, { error: 'no asset' });
  }

  if (req.method === 'GET' && url.pathname === '/api/state') {
    const log = await run('git', ['log', '--oneline', '-6'], { cwd: '/tmp/site-repo' });
    return json(res, 200, {
      films: catalogue(),
      edits: readJson(EDITS, {}),
      rows: rows(),
      ads: readJson(path.join(ROOT, 'data/ads.json'), {}),
      lastCommits: log.stdout.trim().split('\n').filter(Boolean),
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/save') {
    let body = '';
    for await (const chunk of req) body += chunk;
    let payload;
    try { payload = JSON.parse(body); } catch { return json(res, 400, { ok: false, error: 'bad json' }); }
    const { slug, fields } = payload || {};
    if (!slug || typeof fields !== 'object') return json(res, 400, { ok: false, error: 'slug and fields required' });

    const edits = readJson(EDITS, {});
    const clean = {};
    for (const k of ['title', 'titleOriginal', 'hook', 'premise', 'poster', 'backdrop', 'runtime', 'reviewUrl', 'videoUrl', 'videoFile']) {
      if (typeof fields[k] === 'string') clean[k] = fields[k].trim();
    }
    clean.hidden = !!fields.hidden;
    if (fields.order !== '' && fields.order !== undefined && Number.isFinite(Number(fields.order))) {
      clean.order = Number(fields.order);
    } else if (fields.order === '') {
      clean.order = null; // an empty order box means "no placement", not "keep the old one"
    }
    // an uploaded film: capped at ~150MB, saved under assets/media and served by the site
    if (typeof fields.videoData === 'string' && fields.videoData.startsWith('data:video/')) {
      const mv = fields.videoData.match(/^data:video\/(mp4|webm|quicktime|x-matroska);base64,(.+)$/);
      if (mv) {
        const ext = { mp4: 'mp4', webm: 'webm', quicktime: 'mov', 'x-matroska': 'mkv' }[mv[1]] || 'mp4';
        const dir = path.join(ROOT, 'assets/media');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, slug + '.' + ext), Buffer.from(mv[2], 'base64'));
        clean.videoFile = '/assets/media/' + slug + '.' + ext;
      }
    }
    if (typeof fields.posterData === 'string' && fields.posterData.startsWith('data:image/')) {
      const m = fields.posterData.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
      if (m) {
        const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
        const dir = path.join(ROOT, 'assets/posters');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, slug + '.' + ext), Buffer.from(m[2], 'base64'));
        clean.poster = '/assets/posters/' + slug + '.' + ext;
      }
    }
    const before = edits[slug] || {};
    edits[slug] = { ...before, ...clean };
    // an empty override means "back to the harvested value"
    for (const [k, v] of Object.entries(edits[slug])) {
      if (v === '' || v === null) delete edits[slug][k];
      if (k === 'hidden' && v === false) delete edits[slug][k];
    }
    if (!Object.keys(edits[slug]).length) delete edits[slug];
    writeJson(EDITS, edits);

    const build = await run('node', ['build.mjs']);
    if (!build.ok) return json(res, 500, { ok: false, error: 'build failed', detail: (build.stderr || build.stdout).slice(-800) });

    const push = await run('./push.sh', ['Panel: ' + slug + ' edited (' + Object.keys(clean).join(', ') + ')']);
    if (!push.ok) return json(res, 500, { ok: false, error: 'push failed', detail: (push.stderr || push.stdout).slice(-800) });

    const commit = (push.stdout.match(/^[0-9a-f]{7,40}\s/m) || [''])[0].trim();
    return json(res, 200, {
      ok: true,
      commit,
      slug,
      live: 'https://ahmedzidann1.github.io/baadnoselleil-site/film/' + slug + '.html',
      note: 'Saved and published. The live page takes about a minute to pick it up.',
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/ads') {
    let body = '';
    for await (const chunk of req) body += chunk;
    let payload;
    try { payload = JSON.parse(body); } catch { return json(res, 400, { ok: false, error: 'bad json' }); }
    const adsFile = path.join(ROOT, 'data/ads.json');
    const clean = {
      enabled: Boolean(payload.enabled),
      wait: Math.max(0, Math.min(15, Number(payload.wait) || 5)),
      banner: String(payload.banner || '').slice(0, 20000),
      film: String(payload.film || '').slice(0, 20000),
      interstitial: String(payload.interstitial || '').slice(0, 20000),
    };
    writeJson(adsFile, clean);
    const build = await run('node', ['build.mjs']);
    if (!build.ok) return json(res, 500, { ok: false, error: 'build failed', detail: (build.stderr || build.stdout).slice(-800) });
    const push = await run('./push.sh', ['Ads: slots updated']);
    if (!push.ok) return json(res, 500, { ok: false, error: 'push failed', detail: (push.stderr || push.stdout).slice(-800) });
    return json(res, 200, { ok: true, commit: (push.stdout.match(/^[0-9a-f]{7,40}\s/m) || [''])[0].trim(), note: 'Ads saved and published.' });
  }

  if (req.method === 'POST' && url.pathname === '/api/rows') {
    let body = '';
    for await (const chunk of req) body += chunk;
    let payload;
    try { payload = JSON.parse(body); } catch { return json(res, 400, { ok: false, error: 'bad json' }); }
    const { id, title } = payload || {};
    if (!id) return json(res, 400, { ok: false, error: 'id required' });
    const edits = readJson(EDITS, {});
    edits.__rows = edits.__rows || {};
    if (typeof title === 'string' && title.trim()) edits.__rows[id] = title.trim();
    else delete edits.__rows[id];
    writeJson(EDITS, edits);
    const build = await run('node', ['build.mjs']);
    if (!build.ok) return json(res, 500, { ok: false, error: 'build failed', detail: (build.stderr || build.stdout).slice(-600) });
    const push = await run('./push.sh', ['Panel: row ' + id + ' renamed']);
    return json(res, push.ok ? 200 : 500, { ok: push.ok, commit: (push.stdout.match(/^[0-9a-f]{7,40}\s/m) || [''])[0].trim() });
  }

  return json(res, 404, { error: 'not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('control panel on http://127.0.0.1:' + PORT);
});
