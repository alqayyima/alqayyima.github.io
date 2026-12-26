// Search that forgives Urdu/Arabic letter variants, vowel marks and Roman Urdu spellings.
const urdu = s => s.normalize('NFKC').toLowerCase()
  .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200b-\u200f\u093c]/g, '')
  .replace(/[يىئ]/g, 'ی').replace(/ك/g, 'ک').replace(/[ةهھۀۃ]/g, 'ہ').replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و')
  .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632);
const roman = w => /^[a-z]+$/.test(w)
  ? w.replace(/a[uw](?!a)/g, 'o').replace(/ee|ea|y(?=[^aeiou]|$)/g, 'i').replace(/oo|ou/g, 'u').replace(/w/g, 'v').replace(/q/g, 'k').replace(/([a-z])\1/g, '$1') : w;
export const words = s => urdu(String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’'`]/g, ''))
  .split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map(roman);

let also = {}, names = {}, same = [];
export function setup(aliases, subjects, sameAuthor = {}) {
  same = Object.entries(sameAuthor).map(([id, v]) => [id, v.map(n => words(n).join(''))]); known.clear();
  also = Object.fromEntries(Object.entries(aliases).map(([k, v]) => [words(k)[0], words(v)[0]]));
  names = Object.fromEntries(subjects.map(s => [s.id, words(`${s.ur} ${s.ar} ${s.en}`).join(' ')]));
}
// One short id per author. Spellings that differ only in letter forms or spaces share it, and so do the names listed in sameAuthor.
const known = new Map();
export function authorId(name) {
  let id = known.get(name);
  if (!id) {
    const k = words(name).join(''), own = same.find(([, v]) => v.some(n => k.includes(n)));
    let h = 5381; for (let i = 0; i < k.length; i++) h = (h * 33 ^ k.charCodeAt(i)) >>> 0;
    known.set(name, id = own ? own[0] : h.toString(36));
  }
  return id;
}
export function index(b) {
  b._t = ' ' + words([b.title, b.alt, b.roman, ...b.items.slice(0, 12).map(r => `${r[10] || ''} ${/^[\x20-\x7e]+$/.test(r[0]) ? r[0].replace(/([a-z])([A-Z])/g, '$1 $2') : ''}`)].join(' ')).join(' ') + ' ';
  b._a = ' ' + words([b.author, ...b.toc].join(' ')).join(' ') + ' ' + (names[b.subject] || '') + ' ';
}
const hit = (b, t) => b._t.includes(' ' + t + ' ') ? 6 : b._t.includes(' ' + t) ? 4 : t.length > 2 && b._t.includes(t) ? 2 : b._a.includes(' ' + t) ? 1 : 0;
export function score(b, terms) {
  if (!b._t) index(b);
  let n = 0;
  for (const t of terms) { const s = Math.max(hit(b, t), also[t] ? hit(b, also[t]) : 0); if (!s) return 0; n += s; }
  return n;
}
