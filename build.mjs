// node build.mjs            -> dist/     the full site
// node build.mjs --preview  -> preview/  one page with the sample books in sample/ and covers/
import { readFileSync as rd, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { T } from './src/i18n.js';
import * as V from './src/view.js';
import { fromOwn, fromFeed, order } from './src/rows.js';
import { authorId, setup } from './src/search.js';
import { createHash } from 'node:crypto';

const preview = process.argv.includes('--preview'), out = preview ? 'preview' : 'dist', feed = preview ? 'sample' : 'data/feed';
const site = JSON.parse(rd('data/site.json', 'utf8')), base = site.url.replace(/\/$/, '');
if (preview) site.feed.remote = '';

function csv(s) {                                   // RFC 4180: quotes, commas and line breaks inside cells
  const rows = [[]]; let cell = '', q = false; s = s.replace(/^\ufeff/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); }
    else cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  const [h, ...r] = rows.filter(r => r.length > 1);
  return r.map(r => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] || '').trim()])));
}
const subj = Object.fromEntries(site.subjects.map(s => [s.id, s])), seen = new Set(), bad = [];
const books = csv(rd('data/books.csv', 'utf8')).map((b, i) => {
  const say = m => bad.push(`row ${i + 2} (${b.id || 'no id'}): ${m}`);
  if (!/^[A-Za-z0-9-]+$/.test(b.id)) say('id may hold only English letters, digits and hyphens');
  if (seen.has(b.id)) say('id is used twice'); seen.add(b.id);
  if (!subj[b.subject]) say(`subject "${b.subject}" is not in site.json`);
  if (!site.authors[b.author]) say(`author "${b.author}" is not in site.json`);
  if (!T.ur.langs[b.lang]) say(`lang "${b.lang}" must be ur, ar, en or hi`);
  if (!b.title_ur || !b.title_en) say('title_ur and title_en are both needed');
  for (const k of ['cover', 'pdf', 'read', 'source']) if (b[k] && !/^https?:\/\//.test(b[k])) say(`${k} is not a web address`);
  if (!b.source) say('source is needed');
  const local = `covers/${(b.cover.match(/_(\d+)\.\w+$/) || [])[1]}.jpg`;
  return { ...b, cover: preview && existsSync(local) ? local : b.cover, pages: +b.pages || 0, toc: b.toc ? b.toc.split(' | ') : [], roman: `${b.id} ${(b.pdf || '').split('/').slice(-2, -1)}`.replace(/[-_]/g, ' ') };
});
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
// The rest of Minhaj Books, as minhaj.mjs found it. A book already in books.csv keeps its hand-checked row.
if (!preview && existsSync('data/minhaj.json')) {
  const number = b => (b.cover.match(/_(\d+)\.\w+$/) || [])[1], mine = new Set(books.map(number)), ids = new Set([...seen].map(s => s.toLowerCase()));
  for (const r of JSON.parse(rd('data/minhaj.json', 'utf8'))) {
    if (mine.has(String(r.number)) || seen.has(r.id)) continue;
    const id = ids.has(r.id.toLowerCase()) || !r.id ? `${r.id}-${r.number}` : r.id; ids.add(id.toLowerCase());
    site.authors[r.author] ||= { ur: r.author_ur, ar: r.author_ur, en: r.author_en };
    books.push({ id, subject: subj[r.subject] ? r.subject : 'other', title_ur: r.title_ur, title_en: r.title_en, author: r.author, lang: r.lang, tongue: r.tongue, pages: +r.pages || 0, published: r.published, cover: r.cover, pdf: r.pdf, read: r.read, source: r.source, section: r.section, toc: r.toc ? r.toc.split(' | ') : [], roman: `${id} ${r.sub_ur} ${r.sub_en}`.replace(/[-_]/g, ' ') });
  }
}

const own = books.map(b => fromOwn(b, site)), load = f => JSON.parse(rd(`${feed}/${f}`, 'utf8')), have = existsSync(`${feed}/meta.json`), meta = have ? load('meta.json') : { authors: {}, languages: {} };
const all = order([...own.filter(b => b.lang === 'ur'), ...(have ? fromFeed(load('books-ur.json'), 'ur', meta.authors, {}, site.feed.hideMaslak, site.authorNames) : [])], site.featured);
const tally = { all: all.length, maslak: {}, tongue: {}, subject: {}, sec: {}, src: {}, century: {} };
for (const b of all) { for (const k of ['maslak', 'subject', 'src', 'century']) if (b[k]) tally[k][b[k]] = (tally[k][b[k]] || 0) + 1; b.sec.forEach(s => tally.sec[s] = (tally.sec[s] || 0) + 1); }
// The newest books that can be read online, for the front page. They travel in catalog.json, so they show before the long lists arrive.
const added = preview || !existsSync('data/new.json') ? {} : JSON.parse(rd('data/new.json', 'utf8'));
const fresh = Object.fromEntries(Object.entries(added).map(([l, rows]) => [l, rows.filter(r => r[17]).sort((a, b) => b[22].localeCompare(a[22])).slice(0, 12)]));
setup(site.aliases, site.subjects, site.sameAuthor);
const href = (k, b) => k === 'home' ? (preview ? '#home' : './') : k === 'author' ? `${preview ? '' : './'}#author-${b.lang}-${authorId(b.author)}` : k === 'book' ? (!preview && b.own ? `book/${b.id}/` : `${preview ? '' : './'}#book-${b.id}`) : `${preview ? '' : './'}#${k}`;
const tabs = ['ur', 'ar', 'en', 'hi', 'xx'].map(l => [l, l === 'ur' ? all.length : own.filter(b => b.lang === l).length + (meta.languages[l]?.group_count || (preview && l !== 'xx' ? load(`books-${l}.json`).length : 0))]);
tabs.unshift(['all', tabs.reduce((n, t) => n + t[1], 0)]);
const x = { fresh: Object.entries(fresh).flatMap(([l, rows]) => fromFeed(rows, l, {}, {}, site.feed.hideMaslak, site.authorNames).map((b, i) => [i, b])).sort((a, b) => a[0] - b[0]).map(p => p[1]), site, subj, lang: 'ur', L: T.ur, href, aid: authorId, per: 24, books: 'ur', all, tally, tabs, saved: [], preview, updated: meta.updated, f: { q: '', page: 1, sort: 'feat' } };
const tpl = rd('src/index.html', 'utf8'), fill = v => tpl.replace(/(href="style\.css|src="app\.js)/g, `$1${stamp()}`).replace(/\{\{(\w+)\}\}/g, (_, k) => v[k]);
function stamp() { return ver; }
const put = (p, s) => { mkdirSync(`${out}/${p}`.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(`${out}/${p}`, s); };
const ld = o => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
const parts = () => ({ logo: V.logo(x), side: V.side(x), bar: V.bar(x), footer: V.footer(x), dock: V.dock(x) });
function page(path, { title, desc, app, kind = 'home', id = '', data, img }) {
  const up = '../'.repeat(path.split('/').length - 1) || './', url = `${base}/${path}`, e = V.esc;
  const head = preview
    ? `<meta name="claude:search" content="An Urdu, Arabic, English and Hindi catalogue of Islamic books. A green sidebar filters by language, school of thought, subject and source; cards show each cover, title, author and tags with read, details and save buttons. Also called an online kutub khana or digital library.">`
    : `<base href="${up}"><meta name="description" content="${e(desc)}"><link rel="canonical" href="${e(url)}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:url" content="${e(url)}"><meta property="og:type" content="${kind === 'book' ? 'book' : 'website'}"><meta property="og:site_name" content="${e(site.name.ur)}">${img ? `<meta property="og:image" content="${e(img)}">` : `<meta property="og:image" content="${base}/img/share.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(site.name.ur)}">`}<meta name="twitter:card" content="${img ? 'summary' : 'summary_large_image'}"><link rel="icon" href="icon.svg"><link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#0f3d2e">${data ? ld(data) : ''}`;
  put(`${path}index.html`, fill({ ...parts(), attrs: preview ? ' data-preview="1"' : ` data-pages="1" data-kind="${kind}" data-id="${id}"`, title: e(title), head, app }));
}
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
// Addresses carry a version, so that a visitor never gets a new page with old scripts from the browser's cache.
const code = ['app.js', 'view.js', 'i18n.js', 'search.js', 'rows.js'], css = rd('src/style.css', 'utf8');
const ver = preview ? '' : '?v=' + createHash('sha1').update(code.map(f => rd(`src/${f}`, 'utf8')).join('') + css + JSON.stringify([site, books, fresh])).digest('hex').slice(0, 8);
for (const f of code) writeFileSync(`${out}/${f}`, rd(`src/${f}`, 'utf8').replace(/(from '\.\/\w+\.js|json\('catalog\.json)'/g, `$1${ver}'`));
const font = 'fonts/jameel-noori-nastaleeq.woff2', pieces = [0, 1].map(i => `${font}.part${i}`), ship = !preview && pieces.every(existsSync);
if (ship) { mkdirSync(`${out}/fonts`); writeFileSync(`${out}/${font}`, Buffer.concat(pieces.map(f => rd(f)))); }   // kept in two pieces: GitHub's web upload prefers small files
cpSync('img', `${out}/img`, { recursive: true });
if (have) cpSync(feed, `${out}/data`, { recursive: true });
if (preview) put('covers.json', JSON.stringify(Object.fromEntries(readdirSync('covers').map(f => [`covers/${f}`, rd(`covers/${f}`, 'base64')]))));   // the preview is one small bundle
put('style.css', css.replace('/*FONT*/', ship ? `,url(${font}) format("woff2")` : ''));
put('catalog.json', JSON.stringify({ site, books, fresh }));

const name = site.name.ur;
page('', { title: name, desc: 'اردو، عربی، انگریزی اور ہندی اسلامی کتب کا مفت آن لائن کتب خانہ۔ فن، مسلک، صدی یا مصنف کے لحاظ سے تلاش کریں اور کتاب پڑھیں۔', app: V.list(x, preview ? all.map(b => ({ ...b, cover: '' })) : all), data: { '@type': 'WebSite', name, alternateName: site.name.en, url: base + '/', inLanguage: ['ur', 'ar', 'en'] } });
if (!preview) {
  for (const b of own) {
    const k = books.find(o => o.id === b.id), url = `${base}/book/${b.id}/`; x.route = 'book';
    page(`book/${b.id}/`, { kind: 'book', id: b.id, title: `${b.title} | ${name}`, img: b.cover, app: V.book(b, x),
      desc: [b.title, b.author, subj[b.subject].ur, b.pages && T.ur.pages(b.pages), b.alt].filter(Boolean).join('، '),
      data: { '@type': 'Book', name: b.title, alternateName: b.alt, url, sameAs: b.page, inLanguage: b.lang === 'xx' ? (site.tongues[b.tongue] || {}).tag || 'und' : b.lang, about: subj[b.subject].en, ...(b.author && { author: { '@type': k.author === 'mp' ? 'Organization' : 'Person', name: b.author, alternateName: site.authors[k.author].en } }), ...(b.pages && { numberOfPages: b.pages }), ...(b.cover && { image: b.cover }), ...(/\d{4}/.test(b.year) && { datePublished: b.year.match(/\d{4}/)[0] }) } });
  }
  put('404.html', fill({ ...parts(), title: T.ur.lost, head: '<base href="/"><meta name="robots" content="noindex">', app: V.lost(x), attrs: ' data-pages="1" data-kind="lost"' }));
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', ...own.map(b => `book/${b.id}/`)].map(p => `<url><loc>${base}/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
  put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
  put('icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" color="#d9b45a"><circle cx="24" cy="24" r="24" fill="#0f3d2e"/>${V.mark.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`);
  put('manifest.webmanifest', JSON.stringify({ name, short_name: name, lang: 'ur', dir: 'rtl', start_url: './', display: 'standalone', background_color: '#f6f0e2', theme_color: '#0f3d2e', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }] }));
  put('sw.js', `// Network first; the last seen copy is used only when offline.
const C='kk-2';self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
e.respondWith(fetch(r).then(a=>{if(a.ok){const c=a.clone();e.waitUntil(caches.open(C).then(k=>k.put(r,c)))}return a}).catch(async()=>await caches.match(r)||Response.error()))});\n`);
}
console.log(`${out}: ${own.length} own books, ${have ? 'feed copied' : 'feed read live from ' + site.feed.remote}`);
