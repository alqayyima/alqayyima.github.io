// Minhaj Books (minhajbooks.com): reads every book named in the site's own sitemap, in Urdu and English, and saves them in
// data/minhaj.json in the same columns as data/books.csv. Pages already read are kept in .cache/; a daily run reads new books
// and looks again at the 40 books checked longest ago. data/books.csv always wins over what is read here.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const SITE = process.env.MINHAJ_URL || 'https://www.minhajbooks.com', CACHE = '.cache/minhajbooks.json';
const UA = 'Mozilla/5.0 (compatible; AlMaktabaAlQayyima/1.0; +https://alqayyima.github.io/)';
const SUBJECT = { 'The-Quran-and-the-Quranic-Sciences': 'quran', 'The-Hadith': 'hadith', 'Science-of-Faith-and-Worship': 'aqaid', 'Science-of-Beliefs-Bases-and-Branches': 'aqaid', 'The-Prophet-s-life-Conduct-and-Virtues': 'seerah', 'Finality-of-Prophethood-and-the-Comparative-Study': 'aqaid', Jurisprudence: 'fiqh', 'Morality-and-Spiritualism': 'tasawwuf', 'Religious-Litanies-and-Devotions-Awrad-and-Wazaif': 'azkar', Economics: 'iqtisad', Ideologies: 'fikr', 'Constitutions-and-Legislative-Practices': 'qanoon', 'Celebrities-and-Luminaries': 'tarajim', 'Islam-and-Science': 'science', 'Human-Rights-and-Contemporary-Era': 'huqooq', 'Islamic-Teachings-Series': 'taleem', tarbiyat: 'taleem', 'Asanid-Ijazat': 'usul_hadith', 'Peace-Love-and-Counter-Terrorrism': 'huqooq', 'Farid-e-Millat': 'tarajim', 'Kids-Corner': 'taleem' };
// Categories such as "English Books" or an author's name say nothing of the subject, so the English title is asked instead.
const GUESS = [[/scien|superintelligence|artificial|space\b|creation of|universe/i, 'science'], [/tafs[ie]+r|exegesis/i, 'tafsir'], [/arbain|hadith|sunna|bukhari|prophetic tradition/i, 'hadith'], [/econom|financ|bank|trade|business|market|capital|currenc|intermediation|ethanol|sugar|zakat/i, 'iqtisad'], [/mawlid|milad|prophet|muhammad|seerah|sirat|mustafa/i, 'seerah'], [/qur.?an|sura/i, 'quran'], [/constitution|dastoor|shariah|law\b|legal/i, 'qanoon'], [/fatwa/i, 'fatawa'], [/right|women|peace|terror|human/i, 'huqooq'], [/tawhid|tawassul|bid.?a|faith|belief|intercession/i, 'aqaid'], [/salawat|dhikr|dua|invocation|supplication/i, 'azkar'], [/spiritual|sufi|tasawwuf|soul|heart|moral/i, 'tasawwuf'], [/nisab|course|kids|child|teaching|curriculum/i, 'taleem'],
  [/\bimf\b|\bmal aur|tijarat|tourism|globali|bijli|gandam|diversification/i, 'iqtisad'], [/dust[uo]+r|penal/i, 'qanoon'], [/awaited imam|imam mahdi|ghadir|istighath/i, 'aqaid'], [/akhl[aq]+i|adab|ghussa|waqt|istiqamat|ushaq|salikeen|pearls|divine pleasure|avagon/i, 'tasawwuf'], [/narrations/i, 'usul_hadith'],
  [/love|mercy|muslims|social media|environment|mahol?iyat|khidmat e khalq|rawadari/i, 'huqooq'], [/tehreek|revolution|jama|ijtima|ikhtilaf|rafaqat|jihad|philosoph|falsafa|ijtihad|commonwealth|taleem|education|asriyya|perspectives|knowledge|perception|innovation|irrational|impressions|khidmat|call of duty|compendium|naqsh/i, 'fikr']];
const plain = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#?apos;|&[rl]squo;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim();
const SKIP = /^(سرورق|فہرست.*|انتساب|ٹائٹل|title.*|contents|cover|buy the book|home title|الفہرس|الفهرس)$/i;
export function read(html) {
  const at = html.indexOf('lib-book-detail'), h = at < 0 ? '' : html.slice(at), m = (re, s = h) => (s.match(re) || [])[1] || '';
  const title = plain(m(/<h2[^>]*>([\s\S]*?)<\/h2>/)); if (!title) return null;
  const facts = {}, box = m(/class="product-price"[^>]*>([\s\S]*?)<\/div>/);
  for (const [, p] of box.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) { const t = plain(p), i = t.indexOf(':'), k = t.slice(0, i).trim(), key = /زمرہ|Category/.test(k) ? 'cat' : /مصنف|Author/.test(k) ? 'author' : /زبان|Language/.test(k) ? 'lang' : /صفحات|Pages/.test(k) ? 'pages' : /اشاعت|PUBLICATION/i.test(k) ? 'date' : ''; if (key) { facts[key] = t.slice(i + 1).trim(); facts[key + 'Id'] = (p.match(/href="[^"]*?([^"/]+)\/"/) || [])[1] || ''; } }
  const heads = [...h.matchAll(/<a[^>]*href="([^"]*\/read\/(?:txt|img)\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)], seen = new Set(), toc = [];
  for (const [, , a] of heads) { const t = plain(a).replace(/ : /g, ': ').replace(/\|/g, '/'); if (t && t.length < 160 && !SKIP.test(t) && !seen.has(t)) { seen.add(t); toc.push(t); } }
  const first = k => (heads.find(a => a[1].includes(`/read/${k}/`)) || [])[1] || '';
  return { title, sub: plain(m(/^[\s\S]{0,1500}?<\/h2>\s*<h3[^>]*>([\s\S]*?)<\/h3>/)), cover: m(/<img[^>]*src="([^"]*images-books\/[^"]+)"/), ...facts, read: first('txt') || first('img'), pdf: (h.match(/href="([^"]*\/images-books\/[^"]+\.pdf)"/i) || [])[1] || '', toc };
}
async function get(path) {
  for (let i = 1; ; i++) try {
    const r = await fetch(SITE + path, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.text();
  } catch (e) { if (i >= 3) throw new Error(`${path}: ${e.message}`); await new Promise(r => setTimeout(r, 2500 * i)); }
}
const web = u => !u ? '' : u.startsWith('/') ? SITE + u : u;
const TONGUE = [[/sindhi|\bji\b/i, 'si'], [/french|stratégie/i, 'fr'], [/german|\bauf den\b/i, 'de'], [/norwegian/i, 'no']];
const LANG = { Urdu: 'ur', Arabic: 'ar', English: 'en' };
export function row(number, slug, u, e, site) {
  const id = slug.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, ''), en = e?.title || u.title, by = u.authorId || (e?.author || u.author || '').replace(/[^A-Za-z]+/g, '-'), lang = LANG[u.langId] || 'xx';
  const author = Object.keys(site.authors).find(k => site.authors[k].page === by) || (by === 'MISC' ? '' : by);
  const subject = /^(Al-Hadith|Arbainat)-/.test(u.catId) ? 'hadith' : /tafs[ie]+r|exegesis/i.test(en) ? 'tafsir' : SUBJECT[u.catId] || (GUESS.find(([re]) => re.test(`${en} ${e?.sub || ''} ${slug}`)) || [0, 'other'])[1];
  return { number, id, subject, title_ur: u.title, title_en: en, sub_ur: u.sub, sub_en: e?.sub || '', author, author_ur: u.author, author_en: e?.author || u.author, lang, tongue: lang === 'xx' ? (TONGUE.find(([re]) => re.test(`${en} ${slug}`)) || [0, 'other'])[1] : '',
    pages: (u.pages || '').replace(/\D/g, ''), published: u.date || '', cover: web(u.cover).replace('/thumbnails600/', '/thumbnails400/'), pdf: web(u.pdf), read: web(u.read), source: `${SITE}/urdu/book/${number}/${slug}/`,
    toc: u.toc.slice(0, 24).join(' | '), section: u.catId === 'Islamic-Teachings-Series' ? 'silsila' : /^arbain/i.test(slug + ' ') || /^Arbainat-|-Arbainat$/.test(u.catId) ? 'arbaeen' : '' };
}
export async function minhaj(site) {
  const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}, found = new Map(), now = Date.now();
  try { for (const m of (await get('/sitemap.xml')).matchAll(/<loc>[^<]*\/book\/(\d+)\/([^<]+?)\/?<\/loc>/g)) found.set(m[1], decodeURI(m[2])); if (!found.size) throw new Error('no books in the sitemap'); }
  catch (e) { if (!Object.keys(cache).length) throw e; console.log('::warning::' + e.message); for (const n in cache) found.set(n, cache[n].slug); }
  const old = [...found.keys()].filter(n => cache[n]).sort((a, b) => cache[a].at - cache[b].at).slice(0, 40), todo = [...found.keys()].filter(n => !cache[n]).concat(old); let bad = 0, done = 0;
  console.log(`minhajbooks: ${found.size} books, ${todo.length} to read`);
  const work = async () => { while (todo.length && bad < 40) { const n = todo.shift(), slug = found.get(n), p = `/book/${n}/${encodeURI(slug)}/`; try { const [u, e] = [read(await get('/urdu' + p)), read(await get('/english' + p))]; if (!u && !e) throw new Error(`${p}: no book on this page`); cache[n] = { slug, at: now, u: u || e, e }; done++; } catch (e) { bad++; if (bad < 6) console.log('::warning::' + e.message); } } };
  await Promise.all(Array.from({ length: 5 }, work));
  mkdirSync('.cache', { recursive: true }); writeFileSync(CACHE, JSON.stringify(cache));
  const rows = [...found].filter(([n]) => cache[n]).sort((a, b) => b[0] - a[0]).map(([n, s]) => row(+n, s, cache[n].u, cache[n].e, site));
  writeFileSync('data/minhaj.json', JSON.stringify(rows));
  console.log(`minhajbooks: ${rows.length} books saved, ${done} read, ${bad} failed`);
}
