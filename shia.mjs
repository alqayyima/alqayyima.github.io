// Shia Books (shiabooks.in): its whole list comes from the site's public WooCommerce list in one or two requests.
// Every book opens on its own page there. The last good answer is kept in .cache/, so a day without an answer removes no books.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const SITE = process.env.SHIA_URL || 'https://shiabooks.in', CACHE = '.cache/shiabooks.json';
const UA = 'Mozilla/5.0 (compatible; AlMaktabaAlQayyima/1.0; +https://alqayyima.github.io/)';
const plain = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/اؔ/g, 'آ').replace(/\s+/g, ' ').trim();
// Books whose author the site names only in the blurb or title, and books by authors of another school than the site's own.
const BY = { 9922: 'عبدالکریم مشتاق', 9917: 'عبدالکریم مشتاق', 9911: 'عبدالکریم مشتاق', 9702: 'عبدالکریم مشتاق', 9729: 'مولانا اسمعیل', 9591: 'ابراہیم کلباسی نجفی', 9574: 'محمد علی سید', 9566: 'محمد علی سید', 9560: 'محمد علی سید', 9735: 'ابو الاعلیٰ مودودی', 9609: 'شیخ الاسلام ڈاکٹر محمد طاہرالقادری', 9469: 'ابن سعد', 9474: 'ابن سعد', 9480: 'ابن سعد', 9485: 'ابن سعد', 9451: 'علامہ دربندی' };
const SCHOOL = { 9735: 'other', 9609: 'ahlesunnat', 9469: 'ahlesunnat', 9474: 'ahlesunnat', 9480: 'ahlesunnat', 9485: 'ahlesunnat', 9334: '', 9341: '', 9348: '', 9602: '', 8931: '', 8937: '' };
export function row(p) {
  const title = plain(p.name).replace(/\. (عبدالکریم مشتاق|ابراہیم کلباسی نجفی)$/, '').replace(/ علامہ دربندی$/, '').replace(/۔$/, ''), cats = (p.categories || []).map(c => c.name).join(' '), seen = `${title} ${cats}`;
  const subject = /توحید|اعتقاد|عقائد|امامت/.test(title) ? 'aqaid' : /مقتل|مصائب|کربلا|الاحزان|القدس|طبقات|تاریخ کامل|عاشور|شہادت|شهدأ/.test(title) ? 'tareekh' : /ابو ?طالب|عباس|علی|فضائل|مناقب|معجز|المعجزات|عصمت|معصوم|امام|زینب|انسان/.test(title) ? 'tarajim' : /سماجیات/.test(cats) ? 'tasawwuf' : /حدیث/.test(cats) ? 'hadith' : /عقائد/.test(cats) ? 'aqaid' : /مقتل|تاریخ/.test(seen) ? 'tareekh' : 'other';
  const author = plain((p.attributes || []).filter(a => a.taxonomy === 'pa_book-author').flatMap(a => (a.terms || []).map(t => t.name)).join('، ')) || BY[p.id] || '';
  return [`shiabooks:${p.id}`, title, author, subject, SCHOOL[p.id] ?? 'shia', null, `shiabooks ${p.id}`, 300, '', 'shiabooks', '', '', '', '', p.permalink, '', p.images?.[0]?.thumbnail || p.images?.[0]?.src || '', p.permalink, null, '', 0];
}
export async function shia() {
  let list = [];
  try {
    for (let page = 1; page < 20; page++) {
      const r = await fetch(`${SITE}/wp-json/wc/store/v1/products?per_page=100&page=${page}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const got = await r.json(); list.push(...got); if (got.length < 100) break;
    }
    if (!list.length) throw new Error('no books in the answer');
    const rows = list.map(row); mkdirSync('.cache', { recursive: true }); writeFileSync(CACHE, JSON.stringify(rows)); console.log(`shiabooks: ${rows.length} books`); return rows;
  } catch (e) { if (!existsSync(CACHE)) throw e; console.log(`::warning::shiabooks: ${e.message}, the last good list is used`); return JSON.parse(readFileSync(CACHE, 'utf8')); }
}
