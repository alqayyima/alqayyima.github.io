import { T } from './i18n.js';
import * as V from './view.js';
import { fromFeed, fromOwn, order } from './rows.js';
import { authorId, index, score, setup, words } from './search.js';

const $ = s => document.querySelector(s), root = document.documentElement, start = location.pathname, LANGS = ['ur', 'ar', 'en', 'hi', ...(document.documentElement.dataset.preview ? [] : ['xx'])];
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('kk-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kk-' + k, JSON.stringify(v)); } catch {} } };
const blank = () => ({ q: '', author: '', subject: '', maslak: '', tongue: '', sec: '', src: '', century: '', sort: x?.f?.sort || 'feat', page: 1 });
const PAGES = root.dataset.pages === '1';                 // the built site has real /book/…/ pages for the library's own books
let x, own = [], store = {}, meta = { authors: {}, languages: {} }, timer;

const href = (kind, b) => kind === 'home' ? (PAGES ? './' : '#home') : kind === 'author' ? `${PAGES ? './' : ''}#author-${x?.books === 'all' ? 'all' : b.lang}-${authorId(b.author)}` : kind === 'book' ? (PAGES && b.own ? `book/${b.id}/` : `${PAGES ? './' : ''}#book-${b.id}`) : `${PAGES ? './' : ''}#${kind}`;
const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
// A copy of the feed beside the site is used first; without one, the books come straight from the feed's own site.
async function feed(name) { const { local, remote } = x.site.feed; if (feed.base) return json(feed.base + name); try { const d = await json(local + name); feed.base = local; return d; } catch (e) { if (!remote) throw e; const d = await json(remote + name); feed.base = remote; return d; } }

function put(lang, rows, sections) {
  const books = order([...own.filter(b => b.lang === lang), ...fromFeed(rows, lang, meta.authors, sections, x.site.feed.hideMaslak, x.site.authorNames)], x.site.featured);
  const tally = { all: books.length, maslak: {}, tongue: {}, subject: {}, sec: {}, src: {}, century: {} }, add = (k, v) => tally[k][v] = (tally[k][v] || 0) + 1;
  for (const b of books) { if (!x.subj[b.subject]) b.subject = 'other'; add('maslak', b.maslak); add('subject', b.subject); add('src', b.src); if (b.tongue) add('tongue', b.tongue); if (b.century) add('century', b.century); b.sec.forEach(s => add('sec', s)); }
  store[lang] = { ...store[lang], books, tally, byId: new Map(books.map(b => [b.id, b])), sections };
}
async function open(lang) {
  if (lang === 'all') return Promise.all(LANGS.map(open));
  if (store[lang]) return store[lang].ready;
  put(lang, [], {});
  return store[lang].ready = (async () => {
    const sec = await feed(`sections-${lang}.json`).catch(() => ({}));
    if (!x.preview) try { put(lang, await feed(`books-${lang}-top.json`), sec); redraw(lang); } catch {}
    store[lang].loading = true; if (!x.preview) redraw(lang);
    try { put(lang, await feed(`books-${lang}.json`), sec); store[lang].full = true; } catch (e) { console.error(e); store[lang].failed = true; }
    store[lang].loading = false; redraw(lang); warm(store[lang].books);
  })();
}
// 'all' is every language at once, put together from the lists that have arrived so far.
let whole = { key: [] };
function shelf(lang) {
  if (lang !== 'all') return store[lang];
  const have = LANGS.map(l => store[l]).filter(Boolean), key = have.map(s => s.books);
  if (key.length !== whole.key.length || key.some((k, i) => k !== whole.key[i])) {
    const tally = { all: 0, maslak: {}, tongue: {}, subject: {}, sec: {}, src: {}, century: {} };
    for (const { tally: t } of have) { tally.all += t.all; for (const k in t) if (k !== 'all') for (const v in t[k]) tally[k][v] = (tally[k][v] || 0) + t[k][v]; }
    whole = { key, books: key.flat().sort((a, b) => a.rank - b.rank), tally, byId: { get: id => have.map(s => s.byId.get(id)).find(Boolean) } };
  }
  return { ...whole, full: have.length === LANGS.length && have.every(s => s.full), loading: have.some(s => s.loading), failed: have.some(s => s.failed) };
}
const redraw = lang => { if (x.preview) return; if (x.books === lang || x.books === 'all' || x.route === 'saved') draw(x.route === 'book' && $('.sheet') ? 'side' : 'list'); };
// Search text is prepared a little at a time, so that typing never waits for a large catalogue.
function warm(books, i = 0) { const end = Math.min(i + 400, books.length); for (; i < end; i++) if (!books[i]._t) index(books[i]); if (i < books.length) setTimeout(() => warm(books, i), 8); }

function results() {
  const f = x.f, terms = words(f.q); let r = shelf(x.books).books;
  for (const k of ['subject', 'maslak', 'tongue', 'src', 'century']) if (f[k]) r = r.filter(b => String(b[k]) === f[k]);
  if (f.author) r = r.filter(b => b.author && authorId(b.author) === f.author);
  if (f.sec) r = r.filter(b => b.sec.includes(f.sec));
  if (terms.length) r = r.map(b => [score(b, terms), b]).filter(p => p[0]).sort((a, b) => b[0] - a[0] || a[1].rank - b[1].rank).map(p => p[1]);
  if (f.sort === 'pop') r = [...r].sort((a, b) => b.pop - a.pop || a.rank - b.rank);
  if (f.sort === 'title') { const c = new Intl.Collator(x.books === 'ar' ? 'ar' : ['ur', 'all'].includes(x.books) ? 'ur' : 'en'); r = [...r].sort((a, b) => c.compare(V.title(a, x), V.title(b, x))); }
  return r;
}
function where() {
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch {}
  if (!h) return location.pathname === start ? [root.dataset.kind || 'home', root.dataset.id] : ['home'];
  const a = h.match(/^author-(all|ur|ar|en|hi|xx)-([a-z0-9]+)$/); if (a) return ['author', a[2], a[1]];
  return h.startsWith('book-') ? ['book', h.slice(5)] : [h];
}
function draw(move) {
  const [kind, id, al] = where(), app = $('#app'), at = document.activeElement?.id, caret = at === 'q' ? $('#q').selectionStart : null, scroll = $('#side').scrollTop;
  const pre = kind === 'book' && id.match(/^(ur|ar|en|hi|xx)-/); let b, bl = x.books, one = '';
  if (kind === 'book') { b = own.find(o => o.id === id); one = b ? b.lang : pre ? pre[1] : ''; if (one && bl !== 'all') bl = one; }
  if (kind === 'author') bl = al;
  if (bl !== x.books) { x.books = bl; Object.assign(x.f, blank()); }
  if (kind === 'author' && x.f.author !== id) x.f = { ...blank(), author: id };
  if (kind !== 'author' && move === 'route') x.f.author = '';
  open(bl === 'all' && one ? one : bl);
  const s = shelf(bl), src = one ? store[one] : s; b = s.byId.get(id) || b;
  x.saved = mem.get('saved', []); x.route = kind; x.all = s.books; x.tally = s.tally; x.updated = meta.updated;
  x.note = s.loading && !x.preview ? x.L.loadingAll : s.failed ? x.L.failAll : '';
  x.tabs = LANGS.map(l => [l, store[l]?.full ? store[l].books.length : (meta.languages[l]?.group_count || 0) + own.filter(o => o.lang === l).length || store[l]?.books.length || 0]);
  x.tabs.unshift(['all', x.tabs.reduce((n, t) => n + t[1], 0)]);
  root.lang = x.lang; root.dir = x.L.dir;
  $('#head').innerHTML = V.head(x); $('#tabs').innerHTML = V.tabs(x); $('#top').className = (kind === 'home' || kind === 'browse') && !x.f.q && x.f.page === 1 && !['subject', 'maslak', 'tongue', 'sec', 'src', 'century', 'author'].some(k => x.f[k]) ? 'home' : ''; $('#side').innerHTML = V.side(x); $('#side').scrollTop = scroll; $('footer').innerHTML = V.footer(x); $('#dock').innerHTML = V.dock(x); theme();
  if (move !== 'side') {
    if (at !== 'q' || move === 'route') $('#bar').innerHTML = V.bar(x);
    let name = '';
    if (kind === 'home' || kind === 'browse' || kind === 'author') { const r = results(); app.innerHTML = V.list(x, r); if (kind === 'author') name = r[0] ? V.author(r[0], x) : x.L.author; }
    else if (kind === 'book' && b) { app.innerHTML = V.book(b, x); name = V.title(b, x); }
    else if (kind === 'book' && pre && !src.full && !src.failed) app.innerHTML = `<p class="status" role="status">${x.L.loadingAll}</p>`;
    else if (kind === 'saved') { x.saved.forEach(i => { const m = i.match(/^(ur|ar|en|hi|xx)-/); if (m) open(m[1]); }); const find = i => own.find(o => o.id === i) || LANGS.map(l => store[l]?.byId.get(i)).find(Boolean); app.innerHTML = V.saved(x, x.saved.map(find).filter(Boolean)); name = x.L.saved; }
    else { app.innerHTML = V.lost(x); name = x.L.lost; }
    document.title = name ? `${name} | ${x.site.name[x.lang]}` : x.site.name[x.lang];
  }
  if (move === 'route') { shut(); scrollTo(0, 0); $('h1')?.focus({ preventScroll: true }); }
  else if (at) { const o = document.getElementById(at), e = o?.closest('details:not([open])')?.querySelector('summary') || o; if (e && e !== document.activeElement) { e.focus({ preventScroll: true }); if (caret !== null) e.setSelectionRange(caret, caret); } }
}
function change(c, top) {
  Object.assign(x.f, { page: 1 }, c);
  if (x.f.author) { const h = `#author-${x.books}-${x.f.author}`; if (location.hash !== h) history.pushState(null, '', new URL(h, document.baseURI)); draw('list'); if (top) { shut(); scrollTo(0, 0); } return; }
  if (!['home', 'browse'].includes(where()[0]) || (where()[0] === 'home' && !location.hash && PAGES)) history.pushState(null, '', new URL('#browse', document.baseURI));
  else if (where()[0] === 'home') history.pushState(null, '', '#browse');
  draw('list'); if (top) { shut(); scrollTo(0, 0); }
}
const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
const theme = () => { const l = dark() ? x.L.light : x.L.dark; $('#theme').setAttribute('aria-label', l); $('#theme').title = l; };
const shut = () => document.body.classList.remove('open');
async function copy(btn, text) { const old = btn.textContent; try { await navigator.clipboard.writeText(text); btn.textContent = x.L.copied; } catch { btn.textContent = x.L.noCopy; } setTimeout(() => btn.isConnected && (btn.textContent = old), 2200); }

document.addEventListener('click', e => {
  if (!x) return;
  if (e.target.id === 'veil') return shut();
  if (!e.target.closest('#side')) document.querySelectorAll('#side details[open]').forEach(d => d.open = false);
  const a = e.target.closest('a'), b = e.target.closest('button');
  if (a?.getAttribute('href') === href('home') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); x.f = blank(); history.pushState(null, '', new URL(PAGES ? '.' : '#home', document.baseURI)); return draw('route'); }
  if (!b) return;
  const d = b.dataset;
  if (d.ui) { x.lang = d.ui; x.L = T[d.ui]; mem.set('lang', d.ui); draw(); $('#bar').innerHTML = V.bar(x); }
  else if (d.books) { x.books = d.books; mem.set('books', d.books); x.f = { ...blank(), author: where()[0] === 'author' ? x.f.author : '' }; $('#q').value = ''; change({}, true); }
  else if (d.f) change({ [d.f]: d.v }, true);
  else if (d.q) { $('#q').value = d.q; change({ q: d.q }, true); }
  else if (d.save) { const s = mem.get('saved', []), on = s.includes(d.save); mem.set('saved', on ? s.filter(i => i !== d.save) : [d.save, ...s]); x.saved = mem.get('saved', []); const bk = own.find(o => o.id === d.save) || x.all.find(o => o.id === d.save) || { id: d.save }; b.outerHTML = V.saveBtn(bk, x, b.classList.contains('save')); document.querySelector(`[data-save="${CSS.escape(d.save)}"]`)?.focus(); draw('side'); }
  else if (b.id === 'theme') { const v = dark() ? 'light' : 'dark'; root.dataset.theme = v; mem.set('theme', v); theme(); }
  else if (b.id === 'menu' || b.id === 'menu2') { document.body.classList.add('open'); $('#shut').focus(); }
  else if (b.id === 'shut') { shut(); $('#menu')?.focus(); }
  else if (b.id === 'find') { scrollTo(0, 0); $('#q').focus(); }
  else if (b.id === 'clear') { x.f = blank(); $('#q').value = ''; change({}, true); }
  else if (b.id === 'noq') { $('#q').value = ''; change({ q: '' }, true); }
  else if (b.id === 'prev' || b.id === 'next') { change({ page: x.f.page + (b.id === 'next' ? 1 : -1) }, true); $('h1')?.focus({ preventScroll: true }); }
  else if (b.id === 'copy') copy(b, $('#cite').textContent);
  else if (b.id === 'copyAll') copy(b, x.saved.map(i => own.find(o => o.id === i) || LANGS.map(l => store[l]?.byId.get(i)).find(Boolean)).filter(Boolean).map(i => V.cite(i, x)).join('\n'));
});
document.addEventListener('change', e => { if (e.target.id === 'sort') change({ sort: e.target.value }); });
document.addEventListener('input', e => { if (e.target.id === 'q') { clearTimeout(timer); timer = setTimeout(() => change({ q: e.target.value.trim() }), shelf(x.books).books.length > 5000 ? 320 : 140); } });
document.addEventListener('submit', e => { if (e.target.id === 'find' || e.target.querySelector('#q')) { e.preventDefault(); clearTimeout(timer); change({ q: $('#q').value.trim() }); $('#q').blur(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { shut(); const d = $('#side details[open]'); if (d) { d.open = false; d.querySelector('summary').focus(); } } });
addEventListener('hashchange', () => { if (x) draw('route'); });
addEventListener('popstate', () => { if (x && !location.hash) draw('route'); });

const th = mem.get('theme'); if (th && !root.dataset.theme) root.dataset.theme = th;
try {
  const { site, books } = await json('catalog.json'), lang = T[mem.get('lang')] ? mem.get('lang') : 'ur';
  setup(site.aliases, site.subjects, site.sameAuthor); own = books.map(b => fromOwn(b, site));
  x = { site, subj: Object.fromEntries(site.subjects.map(s => [s.id, s])), lang, L: T[lang], href, aid: authorId, per: 24, preview: root.dataset.preview === '1', books: ['all', ...LANGS].includes(mem.get('books')) ? mem.get('books') : 'ur' };
  x.f = blank();
  meta = await feed('meta.json').then(m => ({ authors: {}, languages: {}, ...m })).catch(() => meta);
  if (x.preview) {
    const pics = await json('covers.json').catch(() => ({}));
    for (const k in pics) pics[k] = URL.createObjectURL(new Blob([Uint8Array.from(atob(pics[k]), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
    own.forEach(b => b.cover = pics[b.cover] || '');
    await Promise.all(LANGS.map(open)); LANGS.forEach(l => store[l].books.forEach(b => { if (!b.own) b.cover = pics[b.cover] || ''; }));
  }
  draw(); $('#bar').innerHTML = V.bar(x);
} catch (e) { console.error(e); if (!$('#app').children.length) $('#app').innerHTML = `<p>${T.ur.fail}</p>`; }
if (PAGES && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
