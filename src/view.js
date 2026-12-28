// Pure page markup, shared by the browser (app.js) and the static page builder (build.mjs).
import { volume, links } from './rows.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// The ﷺ ligature is drawn very large in most Nastaliq fonts, so it gets its own size.
export const txt = s => esc(s).replace(/ﷺ/g, '<span class="saw">ﷺ</span>');
export const num = n => Number(n || 0).toLocaleString('en-US');
export const title = (b, x) => (b.lang !== 'xx' && x.lang !== 'ur' && b.alt && (b.own ? x.lang === 'en' : true)) ? b.alt : b.title;
export const author = (b, x) => b.own ? (x.site.authors[b.authorKey] || {})[x.lang] : b.author;
export const cite = (b, x) => [author(b, x), title(b, x), b.year, b.page].filter(Boolean).join(x.L.sep);
const script = s => /[\u0900-\u097f]/.test(s) ? 'hi' : /[\u0600-\u06ff]/.test(s) ? (/[ةيكىأإ]/.test(s) && !/[یکےٹڈڑگچپہں]/.test(s) ? 'ar' : 'ur') : 'en';
const spoken = {};
export function tongue(code, x) { const v = x.site.tongues[code] || { tag: code }; if (v[x.lang]) return v[x.lang]; try { spoken[x.lang] ||= new Intl.DisplayNames([x.lang], { type: 'language' }); return spoken[x.lang].of(v.tag); } catch { return code; } }
// Titles in other languages carry their own language tag, so the browser picks a fitting font and direction.
const tt = (b, x) => b.lang === 'xx' ? `<span class="t" lang="${(x.site.tongues[b.tongue] || {}).tag || ''}" dir="auto">${txt(b.title)}</span>` : t(title(b, x));
const t = s => `<span class="t" lang="${script(s)}" dir="auto">${txt(s)}</span>`;
const out = (href, label, cls = '') => href ? `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>` : '';
const star = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const LOGO = { ur: [720, 200], ar: [720, 200], en: [720, 173] };
// The library's logo in the language of the page. Its own colours are dark, so style.css sets it on a light plate.
export const logo = x => `<img class="logo" src="img/logo-${x.lang}.webp" width="${LOGO[x.lang][0]}" height="${LOGO[x.lang][1]}" alt="${esc(x.site.name[x.lang])}. ${esc(x.L.sub)}">`;
export const mark = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 7c5 4.5 8 7.5 8 12H16c0-4.5 3-7.5 8-12z" fill="currentColor"/><path d="M24 23v17M24 25c-4-3.5-9-4-14-3v15c5-1 10-.5 14 3 4-3.5 9-4 14-3V22c-5-1-10-.5-14 3z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';

export const cover = b => `<span class="cover"><span class="blank" lang="ur" dir="auto">${txt(b.title)}</span>${b.cover ? `<img src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
const by = (b, x) => { const a = author(b, x); const n = `<span lang="${script(a || 'ا')}">${esc(a || x.L.unknown)}</span>`; return `${a ? `<a href="${x.href('author', b)}" title="${esc(x.L.byAuthor)}">${n}</a>` : n}${b.died ? ` · ${x.L.died(b.died)}` : ''}`; };
const tags = (b, x) => `${x.books === 'all' && !b.tongue ? `<span class="tag">${x.L.langs[b.lang]}</span>` : ''}${b.tongue ? `<button type="button" class="tag" data-f="tongue" data-v="${esc(b.tongue)}">${esc(tongue(b.tongue, x))}</button>` : ''}<button type="button" class="tag" data-f="subject" data-v="${b.subject}">${esc((x.subj[b.subject] || x.subj.other)[x.lang])}</button>${b.maslak !== 'none' ? `<button type="button" class="tag gold" data-f="maslak" data-v="${b.maslak}">${x.L.maslaks[b.maslak] || esc(b.maslak)}</button>` : ''}`;
export const saveBtn = (b, x, big) => { const on = x.saved.includes(b.id), l = on ? x.L.unsave : x.L.save; return `<button type="button" class="${big ? 'btn save' : 'btn star'}" data-save="${b.id}" aria-pressed="${on}" aria-label="${l}" title="${l}">${star}${big ? l : ''}</button>`; };
export const card = (b, x) => `<li class="card"><a class="pic" href="${x.href('book', b)}" tabindex="-1" aria-hidden="true">${cover(b)}${b.n > 1 ? `<span class="badge">${x.L.copies(num(b.n))}</span>` : b.pages ? `<span class="badge">${x.L.pages(num(b.pages))}</span>` : ''}</a>
<h3><a href="${x.href('book', b)}">${tt(b, x)}</a></h3>${b.lang === 'xx' && b.alt ? `<p class="roman"><bdi lang="en">${esc(b.alt)}</bdi></p>` : ''}<p class="by">${by(b, x)}</p><p class="tags">${tags(b, x)}</p>
<div class="acts">${b.read ? out(b.read, x.L.readS, 'btn solid') : out(b.page, x.L.pageS, 'btn solid')}<a class="btn" href="${x.href('book', b)}">${x.L.details}</a>${saveBtn(b, x)}</div></li>`;
const grid = (bs, x) => `<ul class="grid">${bs.map(b => card(b, x)).join('')}</ul>`;

export function side(x) {
  const { L, f, tally } = x;
  const row = (attr, label, n, on) => `<li><button type="button" ${attr} aria-pressed="${on}"><span>${label}</span><span class="n">${num(n)}</span></button></li>`;
  const list = (key, head, items) => `<h2>${head}</h2><ul>${row(`id="f-${key}-any" data-f="${key}" data-v=""`, L.any, tally.all, !f[key])}${items.filter(([k, , n]) => n || f[key] === String(k)).map(([k, l, n]) => row(`id="f-${key}-${k}" data-f="${key}" data-v="${esc(k)}"`, l, n, f[key] === String(k))).join('')}</ul>`;
  const from = (key, map) => Object.entries(map).map(([k, l]) => [k, esc(l), tally[key][k]]);
  const secs = from('sec', L.sec).filter(e => e[2]);
  return `<button type="button" class="shut" id="shut" aria-label="${L.close}">✕</button>
<a class="brand" href="${x.href('home')}">${logo(x)}</a>
<div class="langs">${[['ur', 'اردو'], ['ar', 'العربية'], ['en', 'English']].map(([k, n]) => `<button type="button" id="lang-${k}" data-ui="${k}" lang="${k}" aria-pressed="${k === x.lang}">${n}</button>`).join('')}</div>
<button type="button" class="theme" id="theme"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button>
<ul>${x.tabs.filter(([k, n]) => k !== 'xx' || n || x.books === 'xx').map(([k, n]) => row(`id="tab-${k}" data-books="${k}"`, L.books[k], n, k === x.books && x.route !== 'saved')).join('')}
<li><a href="${x.href('saved')}"${x.route === 'saved' ? ' aria-current="page"' : ''}><span>★ ${L.saved}</span><span class="n">${num(x.saved.length)}</span></a></li></ul>
${x.books === 'xx' ? list('tongue', L.lang, Object.keys(tally.tongue).sort((a, b) => tally.tongue[b] - tally.tongue[a]).map(k => [k, esc(tongue(k, x)), tally.tongue[k]])) : ''}
${list('maslak', L.maslak, from('maslak', L.maslaks))}
${list('subject', L.subject, x.site.subjects.map(s => [s.id, esc(s[x.lang]), tally.subject[s.id]]))}
${secs.length ? `<h2>${L.special}</h2><ul>${secs.map(([k, l, n]) => row(`id="f-sec-${k}" data-f="sec" data-v="${k}"`, l, n, f.sec === k)).join('')}</ul>` : ''}
${list('src', L.source, from('src', x.site.sources))}
<details${f.century ? ' open' : ''}><summary>${L.century}</summary>${list('century', '', Object.keys(tally.century).map(Number).sort((a, b) => a - b).map(c => [c, L.cent(c), tally.century[c]])).replace('<h2></h2>', '')}</details>`;
}
export const bar = x => `<button type="button" class="btn menu" id="menu" aria-controls="side">${x.L.menu}</button><form role="search" id="find"><input id="q" type="search" autocomplete="off" aria-label="${x.L.phs}" placeholder="${x.L.phs}" value="${esc(x.f.q)}"></form>
<label class="sort"><span>${x.L.sort}</span><select id="sort">${Object.entries(x.L.sorts).map(([k, l]) => `<option value="${k}"${x.f.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;

const famous = x => { const f = x.site.famous; return x.books === 'all' ? [...f.ur.slice(0, 2), ...f.ar.slice(0, 4), ...f.en.slice(1, 3), ...f.hi.slice(0, 1)] : f[x.books]; };
const noChip = ['silsila', 'arbaeen'];      // special sections that are offered in the side list only, not as tags on the home page
export function list(x, r) {
  const { L, f, tally } = x, on = ['tongue', 'maslak', 'subject', 'sec', 'src', 'century'].filter(k => f[k]);
  const chips = Object.entries(L.sec).filter(([k]) => tally.sec[k] && !noChip.includes(k));
  const name = { tongue: v => esc(tongue(v, x)), maslak: v => L.maslaks[v], subject: v => esc(x.subj[v][x.lang]), sec: v => L.sec[v], src: v => esc(x.site.sources[v] || v), century: v => L.cent(v) };
  const pages = Math.max(1, Math.ceil(r.length / x.per)), at = Math.min(f.page, pages), show = r.slice((at - 1) * x.per, at * x.per);
  const who = f.author && (r[0] || x.all.find(b => b.author && x.aid(b.author) === f.author));
  const full = who && (x.site.authors[f.author]?.[x.lang] || author(who, x)), name1 = who ? `<span lang="${script(full)}">${esc(full)}</span>` : L.author;
  const head = f.author ? `<h1 class="who" tabindex="-1">${name1}</h1><p class="status">${L.allBy}${who?.died ? ` · ${L.died(who.died)}` : ''}</p><div class="on">${on.map(k => `<button type="button" data-f="${k}" data-v="">${name[k](f[k])} ✕</button>`).join('')}${f.q ? `<button type="button" id="noq">"${esc(f.q)}" ✕</button>` : ''}<button type="button" id="clear">${L.clear}</button></div>`
    : on.length || f.q ? `<h1 class="sr" tabindex="-1">${L.books[x.books]}</h1><div class="on">${on.map(k => `<button type="button" data-f="${k}" data-v="">${name[k](f[k])} ✕</button>`).join('')}${f.q ? `<button type="button" id="noq">"${esc(f.q)}" ✕</button>` : ''}<button type="button" id="clear">${L.clear}</button></div>`
    : at > 1 ? `<h1 class="sr" tabindex="-1">${L.books[x.books]}</h1>` : `<h1 class="sr" tabindex="-1">${esc(x.site.name[x.lang])}</h1><p class="intro">${L.intro(x.tabs.filter(e => e[1] && e[0] !== 'all').map(([k, n]) => [L.langs[k], num(n)]), num(x.tabs[0][1]))}${x.preview ? ` ${L.preview}` : ''}</p>
${chips.length ? `<h2>${L.special}</h2><div class="chips">${chips.map(([k, l]) => `<button type="button" data-f="sec" data-v="${k}">${l} <span>${num(tally.sec[k])}</span></button>`).join('')}</div>` : ''}
${famous(x) ? `<h2>${L.famous}</h2><div class="chips">${famous(x).map(q => `<button type="button" data-q="${esc(q)}" lang="${script(q)}">${esc(q)}</button>`).join('')}</div>` : x.books === 'xx' ? `<h2>${L.lang}</h2><div class="chips">${Object.keys(tally.tongue).sort((a, b) => tally.tongue[b] - tally.tongue[a]).map(k => `<button type="button" data-f="tongue" data-v="${esc(k)}">${esc(tongue(k, x))} <span>${num(tally.tongue[k])}</span></button>`).join('')}</div>` : ''}`;
  const plain = !f.author && !on.length && !f.q && at === 1, mine = (x.fresh || []).filter(b => b.lang === x.books), fresh = plain ? (mine.length ? mine : x.fresh || []).slice(0, 8) : [];   // a language without new books shows those of the others
  return `<p class="status" role="status">${L.count(num(r.length))}${x.note ? ` · ${x.note}` : ''}</p>${head}
${fresh.length ? `<h2 id="new">${L.fresh}</h2><p class="status">${L.freshNote}</p>${grid(fresh, { ...x, books: 'all' })}<p class="pager"><button type="button" class="btn" data-fresh="1">${L.freshAll}</button></p><h2>${L.all}</h2>` : ''}
${show.length ? grid(show, x) : `<div class="none"><h2>${L.none}</h2><p>${L.noneTip}</p></div>`}
${pages > 1 ? `<nav class="pager"><button type="button" class="btn" id="prev"${at === 1 ? ' disabled' : ''}>${L.prev}</button><span>${L.pageOf(num(at), num(pages))}</span><button type="button" class="btn" id="next"${at === pages ? ' disabled' : ''}>${L.next}</button></nav>` : ''}`;
}

export function book(b, x) {
  const { L } = x, rel = x.all.filter(o => o.subject === b.subject && o.tongue === b.tongue && o.id !== b.id).slice(0, 6);
  const vols = b.items.length > 1 ? b.items.map(r => [volume(r), r]).sort((p, q) => (p[0] ?? 1e9) - (q[0] ?? 1e9)).slice(0, 60) : [];
  const info = [[L.author, by(b, x)], [L.lang, b.lang === 'xx' ? esc(tongue(b.tongue, x)) : L.langs[b.lang]], b.century && [L.century, L.cent(b.century)], b.pages && [L.pagesL, num(b.pages)], b.year && [L.published, `<span lang="ur">${esc(b.year)}</span>`], b.n > 1 && [L.vols, num(b.n)], [L.source, esc(x.site.sources[b.src] || b.src)]].filter(Boolean);
  return `<p class="back"><a href="${x.href('browse')}">${L.back}</a></p>
<article class="sheet"><div class="pic">${cover(b)}</div><div><h1 tabindex="-1">${tt(b, x)}</h1>${b.alt && title(b, x) !== b.alt ? `<p class="alt"><span lang="${script(b.alt)}" dir="auto">${txt(b.alt)}</span></p>` : ''}<p class="tags">${tags(b, x)}</p>
<dl>${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
<div class="acts">${out(b.read, L.read, 'btn solid')}${b.pdf && (b.added || b.pdf !== b.read) ? out(b.pdf, /archive\.org\/download\/[^/]+$/.test(b.pdf) ? L.files : b.added ? L.down : L.pdf, 'btn') : ''}${out(b.buy, L.buy, 'btn')}${saveBtn(b, x, 1)}${out(b.page, L.page, b.read ? 'btn' : 'btn solid')}${out('https://wa.me/?text=' + encodeURIComponent(title(b, x) + '\n' + b.page), L.wa, 'btn')}</div></div></article>
<div class="two">${vols.length ? `<section class="sheet"><h2>${L.vols}</h2><ul class="vols">${vols.map(([, r]) => { const u = links(r); return `<li>${t(r[1])}<span>${out(u.read || u.page, L.readS, 'btn')}</span></li>`; }).join('')}</ul></section>` : ''}
${b.own ? `<section class="sheet"><h2>${L.toc}</h2>${b.toc.length ? `<ol class="toc" lang="ur" dir="rtl">${b.toc.map(c => `<li>${txt(c)}</li>`).join('')}</ol><p>${out(b.page, L.tocMore)}</p>` : `<p>${L.noToc} ${out(b.page, L.getAll)}</p>`}</section>` : ''}
<section class="sheet"><h2>${L.cite}</h2><p id="cite">${txt(cite(b, x)).replace(esc(b.page), u => `<bdi dir="ltr">${u}</bdi>`)}</p><button type="button" class="btn solid" id="copy">${L.copyCite}</button></section></div>
${rel.length ? `<h2>${L.related}</h2>${grid(rel, x)}` : ''}`;
}
export const saved = (x, bs) => `<h1 tabindex="-1">${x.L.saved}</h1>${x.note ? `<p class="status">${x.note}</p>` : ''}${bs.length ? `<p class="status">${x.L.savedNote}</p>${grid(bs, x)}<p class="pager"><button type="button" class="btn solid" id="copyAll">${x.L.copyList}</button></p>` : `<div class="none"><h2>${x.L.savedNone}</h2><p>${x.L.savedTip}</p></div>`}`;
export const lost = x => `<div class="none"><h1 tabindex="-1">${x.L.lost}</h1><p><a href="${x.href('home')}">${x.L.home}</a></p></div>`;
export const footer = x => `<p>${x.L.foot}</p><p>${x.L.rights}</p>`;
export const dock = x => [['home', x.L.home, 'M3 11 12 4l9 7v9h-6v-6H9v6H3z'], ['find', x.L.phs.split(' ')[0], 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM16 16l5 5'], ['menu2', x.L.menu, 'M4 6h16M7 12h10M10 18h4'], ['saved', x.L.saved, 'm12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z']].map(([k, l, d]) => { const i = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg><span>${k === 'find' ? x.L.sort && { ur: 'تلاش', ar: 'بحث', en: 'Search' }[x.lang] : l}</span>`; return k === 'home' || k === 'saved' ? `<a href="${x.href(k)}">${i}</a>` : `<button type="button" id="${k}">${i}</button>`; }).join('');
