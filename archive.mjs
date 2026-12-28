// The library's own record of every book it has ever listed. A source that takes a book off its list, or goes offline, removes
// nothing here: import.mjs puts the book back from this record. Titles, authors and links only; the books themselves are not kept.
//   data/archive/base.json.gz      every record of 28 December 2026: { meta, books: { lang: rows }, sections, minhaj }
//   data/archive/new-*.json.gz     records first seen by a later build, in the same form (saved to the repository by the workflow)
//   data/archive/kept.json         for the monthly audit, books that their source no longer lists:
//                                  [language, id, title, author, source, day it was first missing]
//   data/removed.json              ids the library itself has taken out; they never come back
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { hidden, removed } from './hide.mjs';
import { same } from './dawat.mjs';
const DIR = process.env.ARCHIVE_DIR || 'data/archive', work = r => r[6] || r[0];
const inRepo = r => r[22] || r[9] === 'readmaududi';      // these are already files of the repository

export function record() {
  const all = { meta: null, books: {}, sections: {}, minhaj: new Map() };
  const names = existsSync(DIR) ? readdirSync(DIR).filter(f => /^(base|new-.*)\.json\.gz$/.test(f)).sort() : [];
  for (const f of names) {                                // base first, then by date
    const d = JSON.parse(gunzipSync(readFileSync(`${DIR}/${f}`)));
    all.meta ||= d.meta;
    for (const l in d.books || {}) { const m = all.books[l] ||= new Map(); for (const r of d.books[l]) if (!m.has(r[0])) m.set(r[0], r); }
    for (const l in d.sections || {}) for (const k in d.sections[l]) { const s = (all.sections[l] ||= {})[k] ||= new Set(); d.sections[l][k].forEach(id => s.add(id)); }
    for (const r of d.minhaj || []) if (!all.minhaj.has(r.number)) all.minhaj.set(r.number, r);
  }
  return all;
}

// The whole catalogue from the record alone, for a day when the feed does not answer.
export function offline(rec) {
  if (!rec.meta) return null;
  const meta = structuredClone(rec.meta), files = { 'meta.json': meta };
  for (const l in meta.languages) meta.languages[l].group_count = 0;
  for (const l of Object.keys(meta.languages)) if (l !== 'xx') { files[`books-${l}.json`] = []; files[`books-${l}-top.json`] = []; files[`sections-${l}.json`] = {}; } else delete meta.languages.xx;
  return { meta, files };
}

// Puts back what today's lists lack and returns what the record itself lacks.
export function restore(rec, files, meta, hideMaslak) {
  const kept = [], fresh = { books: {}, sections: {} };
  for (const l of new Set([...Object.keys(meta.languages), ...Object.keys(rec.books)])) {
    const name = `books-${l}.json`;
    if (!files[name]) { files[name] = []; files[`books-${l}-top.json`] = []; files[`sections-${l}.json`] = {}; meta.languages[l] = { group_count: 0 }; }
    const all = files[name], stay = all.filter(r => !removed.has(r[0]));       // the feed's own rows were filtered already, these came from the other sources
    if (stay.length < all.length) { meta.languages[l].group_count -= new Set(all.map(work)).size - new Set(stay.map(work)).size; files[name] = stay; }
    const rows = files[name], ids = new Set(rows.map(r => r[0])), works = new Set(rows.map(work)), pages = new Set(rows.filter(r => r[9] === 'dawateislami').map(r => same(r[14])));
    const old = rec.books[l] || new Map(), add = rows.filter(r => !old.has(r[0]) && !inRepo(r)); if (add.length) fresh.books[l] = add;
    let back = 0;
    for (const r of old.values()) {
      if (ids.has(r[0]) || hidden(r, hideMaslak) || (r[9] === 'dawateislami' && pages.has(same(r[14])))) continue;
      rows.push(r); kept.push([l, r[0], r[1], r[2], r[9]]); back++;
      if (!works.has(work(r))) { works.add(work(r)); meta.languages[l].group_count = (meta.languages[l].group_count || 0) + 1; }
    }
    if (!files[`books-${l}-top.json`]?.length) files[`books-${l}-top.json`] = [...rows].sort((a, b) => b[7] - a[7]).slice(0, 400);
    const sec = files[`sections-${l}.json`] ||= {}, was = rec.sections[l] || {};
    for (const k of new Set([...Object.keys(sec), ...Object.keys(was)])) {
      const now = new Set(sec[k] || []), more = [...now].filter(id => !was[k]?.has(id)); if (more.length) (fresh.sections[l] ||= {})[k] = more;
      if (was[k]) sec[k] = [...now, ...[...was[k]].filter(id => !now.has(id))];
    }
    if (back) console.log(`record ${l}: ${back} books put back that their source no longer lists`);
  }
  for (const a in rec.meta?.authors || {}) meta.authors[a] ??= rec.meta.authors[a];
  return { kept, fresh };
}

export function minhajRows(rec) {                         // the same for Minhaj Books: today's rows, then the recorded ones it lacks
  const f = 'data/minhaj.json', now = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [], have = new Set(now.map(r => r.number));
  const back = [...rec.minhaj.values()].filter(r => !have.has(r.number) && !removed.has(r.id));
  if (back.length) { writeFileSync(f, JSON.stringify([...now, ...back])); console.log(`record minhajbooks: ${back.length} books put back`); }
  return now.filter(r => !rec.minhaj.has(r.number));
}

export function save(rec, { kept, fresh }, minhaj, down, meta) {
  mkdirSync(DIR, { recursive: true });
  const n = Object.values(fresh.books).reduce((s, r) => s + r.length, 0) + minhaj.length + Object.keys(fresh.sections).length;
  if (n) {
    const first = !rec.meta, name = first ? 'base' : `new-${new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}`;
    const gone = Object.fromEntries(Object.entries(meta.languages).map(([l, v]) => [l, { label: v.label }]));
    writeFileSync(`${DIR}/${name}.json.gz`, gzipSync(JSON.stringify({ ...(first && { meta: { updated: meta.updated, languages: gone, fann: meta.fann, maslak: meta.maslak, authors: meta.authors, sources: meta.sources } }), ...fresh, minhaj }), { level: 9 }));
    console.log(`record: ${n} new entries saved in ${name}.json.gz`);
  }
  const list = `${DIR}/kept.json`, since = new Map((existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : []).map(k => [k[0] + k[1], k[5]])), today = new Date().toISOString().slice(0, 10);
  if (!down) writeFileSync(list, '[\n' + kept.map(k => JSON.stringify([...k, since.get(k[0] + k[1]) || today])).sort().join(',\n') + '\n]\n');   // on a day without the feed this list would say nothing
}
