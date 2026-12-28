// node import.mjs : saves the full catalogue in data/feed/: the feed itself and the Dawat-e-Islami books it lacks. Also reads Minhaj Books.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dawat, same } from './dawat.mjs';
import { minhaj } from './minhaj.mjs';
import { shia } from './shia.mjs';
import { hidden } from './hide.mjs';
import { record, offline, restore, minhajRows, save } from './archive.mjs';
const site = JSON.parse(readFileSync('data/site.json', 'utf8')), { remote } = site.feed, dir = process.env.FEED_DIR || 'data/feed';
try { await minhaj(site); } catch (e) { console.log(`::warning::Minhaj Books could not be read this time, only data/books.csv is used: ${e.message}`); }
const get = async n => { for (let i = 1; ; i++) try { const r = await fetch((process.env.FEED_URL || remote) + n); if (!r.ok) throw new Error(`${n}: HTTP ${r.status}`); return await r.json(); } catch (e) { if (i === 3) throw e; await new Promise(r => setTimeout(r, 2000 * i)); } };
const rec = record(), minhajNew = minhajRows(rec); let meta, files, down = false, n = 0;
try {
  meta = await get('meta.json'); files = { 'meta.json': meta };
  for (const l of Object.keys(meta.languages)) for (const f of [`books-${l}.json`, `books-${l}-top.json`, `sections-${l}.json`]) files[f] = await get(f);
} catch (e) {                                               // the feed is offline: the library's own record takes its place
  const o = offline(rec); if (!o) throw e; ({ meta, files } = o); down = true; console.log(`::warning::The feed did not answer (${e.message}). The library's own record is used.`);
}
for (const l of Object.keys(meta.languages)) {          // books the library leaves out are never published, see hide.mjs
  const work = r => r[6] || r[0], all = files[`books-${l}.json`], keep = all.filter(r => !hidden(r, site.feed.hideMaslak)), left = new Set(keep.map(work)), gone = new Set(all.map(work).filter(k => !left.has(k)));
  files[`books-${l}.json`] = keep; files[`books-${l}-top.json`] = files[`books-${l}-top.json`].filter(r => !hidden(r, site.feed.hideMaslak));
  if (meta.languages[l].group_count) meta.languages[l].group_count -= gone.size; if (gone.size) console.log(`left out ${gone.size} works in ${l}`);
}
const have = new Set(); for (const l of Object.keys(meta.languages)) for (const r of files[`books-${l}.json`]) if (r[9] === 'dawateislami') have.add(same(r[14]));
try {
  for (const [l, rows] of Object.entries(await dawat(have))) {
    if (l === 'xx') { files['books-xx.json'] = rows; files['books-xx-top.json'] = rows.slice(0, 400); files['sections-xx.json'] = {}; meta.languages.xx = { group_count: rows.length }; }
    else { files[`books-${l}.json`].push(...rows); meta.languages[l].group_count = (meta.languages[l].group_count || 0) + rows.length; }
    console.log(`dawateislami ${l}: ${rows.length} added`);
  }
} catch (e) { console.log(`::warning::Dawat-e-Islami was left out this time: ${e.message}`); }
// Read Maududi (readmaududi.com): titles and links only, listed by hand in data/readmaududi.json. The site forbids bulk copying,
// so nothing is fetched from it here and its covers, texts and files are not used.
for (const [l, rows] of Object.entries(JSON.parse(readFileSync('data/readmaududi.json', 'utf8')))) if (files[`books-${l}.json`]) { files[`books-${l}.json`].push(...rows); meta.languages[l].group_count = (meta.languages[l].group_count || 0) + rows.length; }
try { const rows = await shia(); files['books-ur.json'].push(...rows); meta.languages.ur.group_count = (meta.languages.ur.group_count || 0) + rows.length; } catch (e) { console.log(`::warning::Shia Books was left out this time: ${e.message}`); }
// Books that a source has taken off its list, or whose source is offline today, come back from the library's own record.
const found = restore(rec, files, meta, site.feed.hideMaslak); save(rec, found, minhajNew, down, meta);
// New books, checked by hand and listed in data/new.json. The same filter as the feed's runs on them, and an id is never used twice.
if (existsSync('data/new.json')) for (const [l, rows] of Object.entries(JSON.parse(readFileSync('data/new.json', 'utf8')))) if (files[`books-${l}.json`]) {
  const ids = new Set(files[`books-${l}.json`].map(r => r[0])), add = rows.filter(r => !ids.has(r[0]) && !hidden(r, site.feed.hideMaslak));
  files[`books-${l}.json`].push(...add); meta.languages[l].group_count = (meta.languages[l].group_count || 0) + add.length; console.log(`new.json ${l}: ${add.length} of ${rows.length} added`);
}
// Aljam3 (aljam3.com): titles and links only, one line per book in data/aljam3.json: [number there, title, author, subject, pages].
// They come after every other book, carry no covers, and pass the same filter.
if (existsSync('data/aljam3.json') && files['books-ar.json']) {
  const added = '2026-12-28', page = id => `https://aljam3.com/ar/${id}`, ids = new Set(files['books-ar.json'].map(r => r[0]));
  const rows = JSON.parse(readFileSync('data/aljam3.json', 'utf8')).map(([id, title, author, subject, pages]) => [`aljam3:${id}`, title, author, subject, null, null, `aljam3:${id}`, 0, '', 'aljam3', '', '', '', '', page(id), '', '', page(id), null, '', pages, '', added]);
  const add = rows.filter(r => !ids.has(r[0]) && !hidden(r, site.feed.hideMaslak)); files['books-ar.json'] = files['books-ar.json'].concat(add);
  meta.languages.ar.group_count = (meta.languages.ar.group_count || 0) + add.length; console.log(`aljam3 ar: ${add.length} of ${rows.length} added`);
}
// Books on archive.org that the feed lacks: titles and links only, one line per book in data/archive-ur.json and data/archive-en.json:
// [archive.org identifier, title, author, subject, pages, identifier of the first volume (only for later volumes)].
// An identifier that has since appeared in any language of the feed is left out, so no book comes twice.
const fromArchive = l => {
  const file = `data/archive-${l}.json`, name = `books-${l}.json`; if (!existsSync(file) || !files[name]) return;
  const added = '2026-12-28', at = 'https://archive.org/', ids = new Set(Object.keys(meta.languages).flatMap(k => files[`books-${k}.json`].map(r => r[0])));
  const rows = JSON.parse(readFileSync(file, 'utf8')).map(([id, title, author, subject, pages, work]) => { const e = encodeURIComponent(id); return [id, title, author, subject, null, null, work || id, 0, '', 'archive', '', '', '', '', `${at}details/${e}`, `${at}download/${e}`, `${at}services/img/${e}`, `${at}details/${e}?view=theater`, null, '', pages || '', '', added]; });
  const add = rows.filter(r => !ids.has(r[0]) && !hidden(r, site.feed.hideMaslak)); files[name] = files[name].concat(add);
  meta.languages[l].group_count = (meta.languages[l].group_count || 0) + new Set(add.map(r => r[6])).size; console.log(`archive.org ${l}: ${add.length} of ${rows.length} added`);
};
fromArchive('ur');
// Arabic Collections Online (aco.dlib.nyu.edu): scanned Arabic books of university libraries, titles and links only, one line per book
// in data/aco.json: [its number there, title, author, subject, year].
if (existsSync('data/aco.json') && files['books-ar.json']) {
  const added = '2026-12-28', page = id => `https://aco.dlib.nyu.edu/book/${id}/1`, ids = new Set(files['books-ar.json'].map(r => r[0]));
  const rows = JSON.parse(readFileSync('data/aco.json', 'utf8')).map(([id, title, author, subject, year]) => [`aco:${id}`, title, author, subject, null, null, `aco:${id}`, 0, year, 'aco', '', '', '', '', page(id), '', '', page(id), null, '', '', '', added]);
  const add = rows.filter(r => !ids.has(r[0]) && !hidden(r, site.feed.hideMaslak)); files['books-ar.json'] = files['books-ar.json'].concat(add);
  meta.languages.ar.group_count = (meta.languages.ar.group_count || 0) + add.length; console.log(`aco ar: ${add.length} of ${rows.length} added`);
}
// IslamHouse (islamhouse.com): titles and links from its public API, by language in data/islamhouse.json:
// [its number there, title, author, subject, PDF, cover]; PDF and cover are addresses under https://d1.islamhouse.com/data/.
// Languages without a list of their own go under 'other languages', with the code used in site.json (tongues).
if (existsSync('data/islamhouse.json')) {
  const added = '2026-12-28', file = f => f && `https://d1.islamhouse.com/data/${f}`, own = ['ar', 'ur', 'en', 'hi'], sum = {};
  for (const [code, list] of Object.entries(JSON.parse(readFileSync('data/islamhouse.json', 'utf8')))) {
    const l = own.includes(code) ? code : 'xx', name = `books-${l}.json`; if (!files[name]) continue;
    const at = l === 'xx' ? site.tongues[code]?.tag || code : code, page = id => `https://islamhouse.com/${at}/books/${id}/`, ids = new Set(files[name].map(r => r[0]));
    const rows = list.map(([id, title, author, subject, pdf, cover]) => [`islamhouse:${id}`, title, author, subject, null, null, `islamhouse:${id}`, 0, '', 'islamhouse', '', '', '', '', page(id), file(pdf), file(cover), page(id), null, l === 'xx' ? code : '', '', '', added]);
    const add = rows.filter(r => !ids.has(r[0]) && !hidden(r, site.feed.hideMaslak)); files[name] = files[name].concat(add);
    meta.languages[l].group_count = (meta.languages[l].group_count || 0) + add.length; sum[l] = (sum[l] || 0) + add.length;
  }
  console.log(`islamhouse: ${JSON.stringify(sum)} added`);
}
fromArchive('en');                                          // after everything else, so that no older book moves
mkdirSync(dir, { recursive: true });                        // written only once everything has arrived whole
for (const f in files) { writeFileSync(`${dir}/${f}`, JSON.stringify(files[f])); if (/^books-\w\w\.json$/.test(f)) n += files[f].length; }
console.log(`saved ${n} records in ${dir}/`);
