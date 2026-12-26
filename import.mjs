// node import.mjs : saves a copy of the full feed in data/feed/, so that the site no longer depends on the feed's own server.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const { remote } = JSON.parse(readFileSync('data/site.json', 'utf8')).feed, dir = process.env.FEED_DIR || 'data/feed';
const get = async n => { for (let i = 1; ; i++) try { const r = await fetch((process.env.FEED_URL || remote) + n); if (!r.ok) throw new Error(`${n}: HTTP ${r.status}`); const t = await r.text(); JSON.parse(t); return t; } catch (e) { if (i === 3) throw e; await new Promise(r => setTimeout(r, 2000 * i)); } };
const meta = await get('meta.json'), files = [['meta.json', meta]]; let n = 0;
for (const l of Object.keys(JSON.parse(meta).languages)) for (const f of [`books-${l}.json`, `books-${l}-top.json`, `sections-${l}.json`]) { const t = await get(f); files.push([f, t]); if (f === `books-${l}.json`) { const c = JSON.parse(t).length; n += c; console.log(`${l}: ${c} records`); } }
mkdirSync(dir, { recursive: true });                        // written only once everything has arrived whole
for (const [f, t] of files) writeFileSync(`${dir}/${f}`, t);
console.log(`saved ${n} records in ${dir}/`);
