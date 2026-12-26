// Dawat-e-Islami's library (dawateislami.net/bookslibrary): finds every book page through the site's own sitemaps and
// returns the ones the feed lacks. Pages already read are kept in .cache/, so a daily run asks only for new or changed ones.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const SITE = process.env.DAWAT_URL || 'https://www.dawateislami.net', CACHE = '.cache/dawateislami.json', KNOWN = { ur: 'ur', ar: 'ar', en: 'en', hi: 'hi' };
const UA = 'Mozilla/5.0 (compatible; AlMaktabaAlQayyima/1.0; +https://alqayyima.github.io/)';
const SUBJECT = [[/hadees/i, 'hadith'], [/quran|tafseer/i, 'quran'], [/fiqh/i, 'fiqh'], [/aqaid/i, 'aqaid'], [/seerat/i, 'seerah'], [/auraad|wazaif/i, 'azkar'], [/naat/i, 'naat'], [/tasawwuf|akhlaaq|sila rehmi/i, 'tasawwuf'], [/karamaat|hikayaat/i, 'tarajim']];
const plain = s => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export const same = u => { try { return decodeURIComponent(u).replace(/\/$/, ''); } catch { return u; } };
async function get(path, tries = 3) {
  for (let i = 1; ; i++) try {
    const r = await fetch(path, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text();
  } catch (e) { if (i >= tries) throw new Error(`${path}: ${e.message}`); await new Promise(r => setTimeout(r, 2500 * i)); }
}
const pairs = xml => [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>(?:\s*<lastmod>([^<]*)<\/lastmod>)?/g)].map(m => [plain(m[1]), m[2] || '']);
export function read(html, url, code) {
  let b;
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) try { for (const d of [JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, ' '))].flat()) { if (d['@type'] === 'Book') b ||= d; else if (d.mainEntity?.['@type'] === 'Book') b ||= d.mainEntity; } } catch {}
  if (!b) {   // the site sometimes leaves a stray quote in this block: read its fields one by one
    const raw = (html.match(/<script type="application\/ld\+json">((?:(?!<\/script>)[\s\S])*?"@type":\s*"Book"[\s\S]*?)<\/script>/) || [])[1];
    if (raw) { const f = k => (raw.match(new RegExp(`"${k}":\\s*"(.*)"\\s*,?\\s*$`, 'm')) || [])[1]; b = { name: f('name'), alternateName: f('alternateName'), image: f('image'), datePublished: f('datePublished'), author: (raw.match(/"author":\s*\{[^}]*?"name":\s*"([^"]*)"/) || [])[1] }; }
  }
  const title = plain(b?.name); if (!title) return null;
  const genre = [].concat(b.genre || []).join(' '), pdf = (html.match(/https:\/\/data2\.dawateislami\.net\/Data\/Books\/Download\/+[^"' ]+?\.pdf/) || [''])[0], alt = plain(b.alternateName), xx = !KNOWN[code], slug = url.replace(/\/$/, '').split('/').pop();
  return [`dawateislami:${xx ? code + '/' : ''}${slug}`, title, plain(typeof b.author === 'object' ? b.author?.name : b.author), (SUBJECT.find(([re]) => re.test(genre)) || [0, 'other'])[1], 'ahlesunnat', null, `${title} ${slug}`, 300,
    (String(b.datePublished || '').match(/\d{4}/) || [''])[0], 'dawateislami', alt, alt === title ? '' : alt, '', '', url, pdf, String(b.image || ''), url, null, xx ? code : '', +b.numberOfPages || 0];
}
export async function dawat(have) {
  const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}, found = new Map(), out = {};
  let maps = [], lostMaps = 0;
  try { maps = pairs(await get(SITE + '/sitemap.xml')).map(p => p[0]).filter(u => /\/sitemap-books-/.test(u)); if (!maps.length) throw new Error('no book sitemaps found'); }
  catch (e) { if (!Object.keys(cache).length) throw e; lostMaps++; console.log('::warning::' + e.message); }
  for (const m of maps) try {
    for (const [u, mod] of pairs(await get(encodeURI(decodeURI(m)), 5))) { const p = new URL(u).pathname.split('/').filter(Boolean); if (p[0] === 'bookslibrary' && p.length === 3 && !have.has(same(u))) found.set(u, [p[1], mod]); }
  } catch (e) { lostMaps++; console.log('::warning::' + e.message); }
  if (lostMaps) for (const u in cache) if (!found.has(u) && !have.has(same(u))) found.set(u, [new URL(u).pathname.split('/')[2], cache[u].mod]);   // a sitemap that did not answer removes no books
  const todo = [...found].filter(([u, [, mod]]) => !cache[u] || cache[u].mod !== mod); let bad = 0, n = 0;
  console.log(`dawateislami: ${found.size} books the feed lacks, ${todo.length} pages to read`);
  const work = async () => { while (todo.length && bad < 60) { const [u, [code, mod]] = todo.shift(); try { const row = read(await get(encodeURI(decodeURI(u))), u, code); if (row) { cache[u] = { mod, row }; n++; } } catch (e) { bad++; if (bad < 6) console.log('::warning::' + e.message); } } };
  await Promise.all(Array.from({ length: 6 }, work));
  mkdirSync('.cache', { recursive: true }); writeFileSync(CACHE, JSON.stringify(cache));
  for (const u of found.keys()) if (cache[u]) { const [code] = found.get(u); const row = [...cache[u].row]; row[6] = `${code} ${same(u)}`; (out[KNOWN[code] || 'xx'] ||= []).push(row); }   // translations of one book stay separate books
  console.log(`dawateislami: read ${n} pages, ${bad} failed`);
  return out;
}
