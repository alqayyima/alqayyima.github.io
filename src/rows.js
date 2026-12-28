// Turns catalogue rows into books. Row layout of the feed (books-<lang>.json):
// [0 id, 1 title, 2 author, 3 subject, 4 maslak, 5 century, 6 work key, 7 reads, 8 year, 9 source, 10 uploaded title,
//  11 title in its own script, 12 site name, 13 size, 14 page, 15 pdf, 16 cover, 17 reader, 18 number of copies (preview only),
//  19 language code of a book under 'other languages', 20 pages, 21 shop page, 22 date added (books of data/new.json only)]
const enc = encodeURIComponent, isArchive = s => !s || s === 'archive' || s === 'idara';
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
// The part of the address after #book-: only letters, digits and hyphens, and still unique.
export const slug = (lang, id) => { const s = id.replace(/[^A-Za-z0-9-]+/g, '-'); return `${lang}-${s}${s === id ? '' : '-' + hash(id)}`; };
const VOL = /(?:جلد|حصہ|حصه|الجزء|المجلد|مجلد|jild|jilid|vol(?:ume)?|part|juz)[\s._#:-]*([0-9٠-٩۰-۹]{1,3})(?![0-9٠-٩۰-۹])/i;
export const volume = r => { const m = `${r[10] || ''} ${r[1]} ${r[0].replace(/[_-]/g, ' ')}`.match(VOL); return m ? +m[1].replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776) : null; };
const web = u => /^https?:\/\//.test(u || '') ? u : '';
export function links(r) {
  const id = r[0], src = r[9];
  if (r[22]) return { page: web(r[14]), read: web(r[17]), pdf: web(r[15]), cover: web(r[16]) };   // new books: a button only for a link that was really found
  if (src === 'telegram') { const page = `https://t.me/${id.slice(3)}`; return { page, read: page, pdf: '', cover: '' }; }
  if (isArchive(src)) return { page: `https://archive.org/details/${enc(id)}`, read: `https://archive.org/details/${enc(id)}?view=theater`, pdf: `https://archive.org/download/${enc(id)}`, cover: r[16] === '-' ? '' : r[16] || `https://archive.org/services/img/${enc(id)}` };
  return { page: web(r[14]), read: web(r[17]) || web(r[15]) || web(r[14]), pdf: web(r[15]), cover: web(r[16]) || (/^covers\//.test(r[16]) ? r[16] : '') };
}
export function fromFeed(rows, lang, authors, sections, hidden = [], names = {}) {
  const works = new Map();
  for (const r of rows) { const k = r[6] || r[0]; const w = works.get(k); if (w) w.push(r); else works.set(k, [r]); }
  const sets = Object.entries(sections || {}).map(([k, ids]) => [k, new Set(ids)]), out = [];
  for (const items of works.values()) {
    items.sort((a, b) => b[7] - a[7]);
    const h = items[0], pick = i => { const f = items.find(r => r[i]); return f ? f[i] : null; };
    let maslak = pick(4) || 'none'; if (maslak === 'mutaqaddimin') maslak = 'ahlesunnat';
    if (hidden.includes(maslak)) continue;
    const sec = sets.filter(([, s]) => items.some(r => s.has(r[0]))).map(([k]) => k);
    if (h[22] && web(h[17])) sec.unshift('new');
    out.push({ id: slug(lang, h[0]), lang, title: h[1], alt: h[11] || '', author: names[h[2]] ?? h[2], died: authors[names[h[2]] ?? h[2]]?.death || '', tongue: h[19] || '', pages: items.length < 2 && h[20] || 0, subject: h[3] || 'other', maslak, century: pick(5), n: h[18] || items.length, pop: items.reduce((s, r) => s + (r[7] || 0), 0), year: h[8] || '', src: h[9] || 'archive', sec, items, toc: [], buy: web(h[21]), added: h[22] || '', ...links(h) });
  }
  return out;
}
export const fromOwn = (b, site) => ({ id: b.id, own: true, lang: b.lang, title: b.title_ur, alt: b.title_en, author: site.authors[b.author].ur, authorKey: b.author, died: '', subject: b.subject, tongue: b.tongue || '', maslak: 'ahlesunnat', century: !b.author || b.author === 'mp' ? null : 15, n: 1, pop: 0, pages: b.pages, year: b.published, src: 'minhajbooks', sec: b.section ? [b.section] : [], items: [], toc: b.toc, roman: b.roman, page: b.source, read: b.read || b.pdf, pdf: b.pdf, cover: b.cover });
// Order of the front list: chosen books, then Ahl-e-Sunnat books by reads with the library's own books spread among them.
export function order(books, featured) {
  const own = books.filter(b => b.own), fresh = books.filter(b => b.added), rest = books.filter(b => !b.own && !b.added).sort((a, b) => (a.maslak === 'ahlesunnat' ? 0 : 1) - (b.maslak === 'ahlesunnat' ? 0 : 1) || b.pop - a.pop);
  own.sort((a, b) => (featured.indexOf(a.id) + 1 || 99) - (featured.indexOf(b.id) + 1 || 99));
  const out = []; let i = 0, j = 0;
  while (i < own.length || j < rest.length) { if (i < own.length) out.push(own[i++]); for (let k = 0; k < 2 && j < rest.length; k++) out.push(rest[j++]); }
  out.push(...fresh);                             // new books never move the older ones
  out.forEach((b, n) => b.rank = n);
  return out;
}
