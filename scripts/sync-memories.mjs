#!/usr/bin/env node
// Brings photos and videos from a folder on this Mac into the memory book.
//
//   node scripts/sync-memories.mjs              import anything new or changed
//   node scripts/sync-memories.mjs --check      say what would happen, change nothing
//   node scripts/sync-memories.mjs --watch      keep importing as files are added
//   node scripts/sync-memories.mjs --source ~/Pictures/other-folder
//
// Files are named  DD_MM_YY(number).ext  with the year in the Buddhist calendar:
// 25_12_68(1).JPG is the first photo of 25 December 2025, 02_01_69(2).MOV the second
// thing from 2 January 2026, a video.
//
// A file can also be named after a group,  between(1).PNG , when it belongs to a memory rather
// than a day. scripts/photo-groups.json says which memory (by its id) each group goes to.
//
// Everything happens on this machine, using the image and video tools built into macOS.
// The source folder is only ever read. Nothing already imported is deleted.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, watch } from 'node:fs';
import { access, mkdir, mkdtemp, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT = 'assets/photos/memories';                       // as the website sees it
const MANIFEST = join(ROOT, 'js/photos.generated.js');      // which photo belongs to which memory
const LEDGER = join(ROOT, 'scripts/memories-import.json');  // which source file became which copy
const SIZES = [['', 2000, 0.86], ['-small', 1000, 0.84]];     // name ending, longest edge in pixels, JPEG quality
const CONVERTER = join(ROOT, 'scripts/convert-photo.js');
const GROUPS = join(ROOT, 'scripts/photo-groups.json');     // named groups, and the memory each belongs to
const READER = join(ROOT, 'scripts/read-video.js');
const STRIPPER = join(ROOT, 'scripts/strip-video.js');
const AVCONVERT = '/usr/bin/avconvert';
const IMAGES = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']), VIDEOS = new Set(['.mov', '.mp4', '.m4v']);
const typeOf = (file) => { const ext = extname(file).toLowerCase(); return IMAGES.has(ext) ? 'image' : VIDEOS.has(ext) ? 'video' : ''; };

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const expand = (p) => resolve(p.replace(/^~(?=$|\/)/, homedir()));
const SOURCE = expand(option('source') || process.env.MEMORIES_SOURCE || '~/Desktop/book');

/* ── Names and dates ──────────────────────────────────────────────────────── */
export function parseName(file) {
  let stem = file.normalize('NFC').trim();
  while (typeOf(stem)) stem = basename(stem, extname(stem)).trim();        // also "….HEIC.heic", which some apps produce
  const m = stem.match(/^(\d{1,2})[_\-. ](\d{1,2})[_\-. ](\d{2}|\d{4})\s*(?:\((\d{1,3})\))?$/);
  if (!m) {
    const g = stem.match(/^(\p{L}[\p{L}\p{M} '-]*?)\s*\((\d{1,3})\)$/u);                                  // a word and a number: a named group
    return g ? { group: g[1].toLowerCase(), index: +g[2] } : { error: 'the name should look like 25_12_68(1)' };
  }
  const [d, mo, yy] = [+m[1], +m[2], +m[3]], be = yy < 100 ? 2500 + yy : yy, year = be - 543;      // Buddhist Era to Gregorian
  const real = new Date(Date.UTC(year, mo - 1, d));
  if (real.getUTCFullYear() !== year || real.getUTCMonth() !== mo - 1 || real.getUTCDate() !== d) return { error: `${m[1]}_${m[2]}_${m[3]} is not a real date` };
  const pad = (n) => String(n).padStart(2, '0');
  return { date: `${year}-${pad(mo)}-${pad(d)}`, index: m[4] ? +m[4] : 0 };
}
/* The memory for a date: an exact day first, then a period that contains it. */
export const memoryFor = (memories, date) => memories.find((m) => m.date === date && !m.until) || memories.find((m) => m.until && m.date <= date && date <= m.until) || memories.find((m) => m.date === date);
/* The memory for a file (or for what the ledger remembers of one): by its group if it has one, otherwise by its date. */
const placeFor = (memories, groups, p) => (p.group ? memories.find((m) => m.id === groups[p.group]) : memoryFor(memories, p.date));
async function readGroups(memories) {
  const groups = Object.fromEntries(Object.entries(await readJson(GROUPS, {})).map(([name, id]) => [name.toLowerCase(), id]));
  for (const [name, id] of Object.entries(groups)) if (!memories.some((m) => m.id === id)) throw new Error(`photo-groups.json sends "${name}" to "${id}", but no memory has that id.`);
  return groups;
}

/* ── Images ───────────────────────────────────────────────────────────────── */
/* The converter redraws each photo, so nothing private should reach this point. As a second
   lock, keep only the parts of the file that draw the picture and its colour profile. */
export function stripJpeg(buf) {
  if (buf.readUInt16BE(0) !== 0xffd8) throw new Error('not a JPEG');
  const keep = [buf.subarray(0, 2)];
  for (let i = 2; i < buf.length;) {
    if (buf[i] !== 0xff) throw new Error('unexpected data');
    const marker = buf[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0xda) { keep.push(buf.subarray(i)); break; }
    const len = 2 + buf.readUInt16BE(i + 2), seg = buf.subarray(i, i + len);
    const app = marker >= 0xe0 && marker <= 0xef, colour = marker === 0xe2 && seg.subarray(4, 15).toString('latin1') === 'ICC_PROFILE';
    if ((!app && marker !== 0xfe) || marker === 0xe0 || colour) keep.push(seg);
    i += len;
  }
  return Buffer.concat(keep);
}
/* Is the whole file here? A photo that is still being copied looks fine from the front,
   so check that it reaches its own ending. Goes by content, not by extension. */
export function isWhole(b) {
  if (b.length < 12) return false;
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 4 < b.length;) { if (b[i] !== 0xff) return false; const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m === 0xda) return b.lastIndexOf(Buffer.from([0xff, 0xd9])) > i; i += 2 + b.readUInt16BE(i + 2); }
    return false;
  }
  if (b.readUInt32BE(0) === 0x89504e47) return b.lastIndexOf('IEND', undefined, 'latin1') > 0;
  if (b.toString('latin1', 0, 4) === 'RIFF') return b.readUInt32LE(4) + 8 <= b.length + 1;
  if (b.toString('latin1', 4, 8) === 'ftyp') {
    for (let i = 0; i < b.length;) { if (i + 8 > b.length) return false; let n = b.readUInt32BE(i); if (n === 0) return true; if (n === 1) { if (i + 16 > b.length) return false; n = Number(b.readBigUInt64BE(i + 8)); } if (n < 8 || i + n > b.length) return false; i += n; }
    return true;
  }
  return true;                                                                     // something unusual: let macOS decide
}
async function convert(source, outBase, work) {
  const jobs = SIZES.map(([end, edge, quality], i) => ({ tmp: join(work, `${i}.jpg`), dest: `${outBase}${end}.jpg`, edge, quality }));
  const { stdout } = await run('/usr/bin/osascript', ['-l', 'JavaScript', CONVERTER, source, ...jobs.flatMap((j) => [j.tmp, String(j.edge), String(j.quality)])]);
  const [w, h] = stdout.trim().split(' ')[0].split('x').map(Number);
  if (!w || !h) throw new Error('the converter gave no picture back');
  for (const { tmp, dest } of jobs) { await writeFile(`${dest}.part`, stripJpeg(await readFile(tmp))); await rename(`${dest}.part`, dest); }      // never leaves half a picture behind
  return { w, h };
}

/* ── Videos ───────────────────────────────────────────────────────────────── */
/* A video is made of labelled blocks. It is whole when they all fit and its index ("moov") is there. */
export async function videoIsWhole(path) {
  const f = await open(path), { size } = await f.stat(), head = Buffer.alloc(16);
  try {
    let index = false;
    for (let at = 0; at < size;) {
      const { bytesRead } = await f.read(head, 0, 16, at);
      if (bytesRead < 8) return false;
      if (head.toString('latin1', 4, 8) === 'moov') index = true;
      let n = head.readUInt32BE(0);
      if (n === 0) break;                                                          // this block runs to the end
      if (n === 1) n = Number(head.readBigUInt64BE(8));
      if (n < 8 || at + n > size) return false;
      at += n;
    }
    return index;
  } finally { await f.close(); }
}
const look = async (video, ...frames) => JSON.parse((await run('/usr/bin/osascript', ['-l', 'JavaScript', READER, video, ...frames])).stdout);
const MB = (n) => `${(n / 1048576).toFixed(1)} MB`;
/* Every browser plays H.264 with AAC sound in an MP4. A video that is already that, and not
   needlessly heavy, is copied without re-encoding; anything else is converted. Longer videos get
   a smaller picture. Neither route enlarges a video, and both leave location and device details out. */
async function convertVideo(source, outBase, work) {
  if (!(await exists(AVCONVERT))) throw new Error('this Mac has no avconvert, so the video could not be converted');
  const from = await look(source), tmp = join(work, 'video.mp4');
  const plays = from.video === 'avc1' && ['aac', ''].includes(from.audio) && from.kbps < 12000 && Math.max(from.w, from.h) <= 1920;
  const preset = from.seconds <= 30 ? 'Preset1920x1080' : from.seconds <= 120 ? 'Preset1280x720' : 'Preset960x540';
  let made, how;
  for (const p of plays ? ['PresetPassthrough', preset] : [preset]) {
    await run(AVCONVERT, ['--source', source, '--preset', p, '--output', tmp, '--replace']);
    made = await look(tmp);
    if (made.other) {                                                              // hidden data tracks came along: keep only the picture and sound
      const clean = join(work, 'clean.mp4'); await rm(clean, { force: true });
      await run('/usr/bin/osascript', ['-l', 'JavaScript', STRIPPER, tmp, clean]); await rename(clean, tmp); made = await look(tmp);
    }
    how = p === 'PresetPassthrough' ? 'copied without re-encoding' : `converted from ${from.video === 'avc1' ? 'H.264' : /^hvc1|hev1|dvh/.test(from.video) ? 'HEVC' : from.video}`;
    if (!made.other) break;
  }
  if (made.video !== 'avc1' || (from.audio && made.audio !== 'aac') || made.other) throw new Error('the converted video did not come out in a format every browser plays');
  if (Math.abs(made.seconds - from.seconds) > 0.5 || Math.abs(made.w / made.h / (from.w / from.h) - 1) > 0.02) throw new Error('the converted video does not match the original in length or shape');
  // the still for the page: the most detailed of three moments, which avoids black or blurred ones
  const stills = [0.2, 0.45, 0.7].map((at, i) => [join(work, `still${i}.png`), at]);
  await look(tmp, ...stills.flatMap(([f, at]) => [f, String(at)]));
  const sizes = await Promise.all(stills.map(async ([f]) => (await stat(f)).size));
  await convert(stills[sizes.indexOf(Math.max(...sizes))][0], outBase, work);
  const [before, after] = [(await stat(source)).size, (await stat(tmp)).size];
  await writeFile(`${outBase}.mp4.part`, await readFile(tmp)); await rename(`${outBase}.mp4.part`, `${outBase}.mp4`);
  return { size: { w: made.w, h: made.h, seconds: made.seconds, sound: !!made.audio }, how: `${how}, ${MB(before)} to ${MB(after)}` };
}
const hash = async (path) => { const h = createHash('sha256'); for await (const part of createReadStream(path)) h.update(part); return h.digest('hex'); };

/* ── Sync ─────────────────────────────────────────────────────────────────── */
const exists = (p) => access(p).then(() => true, () => false);
const readJson = async (p, fallback) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw new Error(`${basename(p)} can't be read (${e.message}). Fix or remove it, then run this again.`); } };
async function writeIfChanged(p, text) { if ((await readFile(p, 'utf8').catch(() => null)) === text) return false; await writeFile(`${p}.part`, text); await rename(`${p}.part`, p); return true; }

export async function sync({ check = false } = {}) {
  const { MEMORIES } = await import(`${pathToFileURL(join(ROOT, 'js/memories.js')).href}?t=${Date.now()}`);
  const memories = [...MEMORIES].sort((a, b) => a.date.localeCompare(b.date));
  const groups = await readGroups(memories), ledger = await readJson(LEDGER, { photos: {} });
  const files = (await readdir(SOURCE, { withFileTypes: true })).filter((f) => f.isFile() && !f.name.startsWith('.')).map((f) => f.name).sort(new Intl.Collator('en', { numeric: true }).compare);
  const r = { found: { image: 0, video: 0 }, added: [], updated: [], unchanged: [], duplicate: [], unmatched: [], invalid: [], failed: [], ignored: [], kept: [] };

  const work = await mkdtemp(join(tmpdir(), 'memories-'));
  try {
    for (const file of files) {
      const type = typeOf(file), path = join(SOURCE, file);
      if (!type) { r.ignored.push(file); continue; }
      r.found[type]++;
      const name = parseName(file);
      if (name.error) { r.invalid.push([file, name.error]); continue; }
      const memory = placeFor(memories, groups, name);
      if (!memory) { r.unmatched.push([file, name.group ? `no group called "${name.group}" in scripts/photo-groups.json` : `no memory on ${name.date}`]); continue; }
      const key = name.group || name.date;

      if (!(type === 'video' ? await videoIsWhole(path) : isWhole(await readFile(path)))) { r.failed.push([file, 'the file is incomplete; it may still be copying']); continue; }
      const sha256 = await hash(path), had = ledger.photos[file];
      const twin = Object.entries(ledger.photos).find(([other, p]) => other !== file && p.sha256 === sha256 && !p.replacedBy);
      if (twin && files.includes(twin[0]) && (twin[1].group || twin[1].date) === key && !had) { r.duplicate.push([file, twin[0]]); continue; }

      const made = ['.jpg', '-small.jpg', ...(type === 'video' ? ['.mp4'] : [])];
      const ready = had && had.sha256 === sha256 && (await Promise.all(made.map((end) => exists(join(ROOT, OUT, `${had.out}${end}`))))).every(Boolean);
      if (ready) { had.memory = memory.id; had.type = type; delete had.replacedBy; r.unchanged.push(file); continue; }

      // a stable name from the date (or group) and number; a letter is added only if two files claim the same number
      const taken = new Set(Object.entries(ledger.photos).filter(([other]) => other !== file).map(([, p]) => p.out));
      const stem = `${key.replace(/[^\p{L}\p{M}\d]+/gu, '-')}-${String(name.index).padStart(2, '0')}`;
      let out = had?.out || stem;
      for (let c = 98; !had && taken.has(out); c++) out = `${stem}${String.fromCharCode(c)}`;
      let how = '';
      if (!check) {
        try {
          await mkdir(join(ROOT, OUT), { recursive: true });
          const base = join(ROOT, OUT, out);
          let size;
          if (type === 'video') ({ size, how } = await convertVideo(path, base, work)); else size = await convert(path, base, work);
          ledger.photos[file] = { type, ...(name.group ? { group: name.group } : {}), date: name.date || memory.date, index: name.index, memory: memory.id, out, ...size, sha256 };
        } catch (e) { r.failed.push([file, (e.stderr || e.message || '').trim().split('\n').pop().replace(/^.*?(?:Error: )+/, '').replace(/ \(-?\d+\)$/, '')]); continue; }
        // the same picture under a new name means the file was renamed: show it once, under the new date
        if (twin && !files.includes(twin[0])) twin[1].replacedBy = file;
      }
      (had ? r.updated : r.added).push([file, `${out}${type === 'video' ? '.mp4' : '.jpg'}`, memory.id, how]);
    }
  } finally { await rm(work, { recursive: true, force: true }); }

  for (const [file, p] of Object.entries(ledger.photos)) if (!files.includes(file) && !p.replacedBy) r.kept.push(file);

  if (!check) {
    const shown = Object.values(ledger.photos).filter((p) => !p.replacedBy).sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index || a.out.localeCompare(b.out));
    const entry = (p) => {
      const at = (end) => `${OUT}/${p.out}${end}?v=${p.sha256.slice(0, 8)}`, common = { small: at('-small.jpg'), w: p.w, h: p.h, ...(p.group ? {} : { date: p.date }) };
      return p.type === 'video' ? { type: 'video', src: at('.mp4'), poster: at('.jpg'), ...common, seconds: p.seconds, sound: p.sound } : { type: 'image', src: at('.jpg'), ...common };
    };
    const byMemory = {};
    for (const m of memories) { const list = shown.filter((p) => placeFor(memories, groups, p)?.id === m.id); if (list.length) byMemory[m.id] = list.map(entry); }
    const lines = Object.entries(byMemory).map(([id, list]) => `  ${JSON.stringify(id)}: [\n${list.map((p) => `    ${JSON.stringify(p)},`).join('\n')}\n  ],`).join('\n');
    await writeIfChanged(MANIFEST, `// Written by scripts/sync-memories.mjs. Don't edit by hand; run the script again instead.\n// Titles, captions and dates live in memories.js and are never touched by it.\n// Photos and videos share one list per memory; "type" says which is which.\nexport const PHOTOS = {\n${lines}\n};\n`);
    const sorted = Object.fromEntries(Object.entries(ledger.photos).sort(([, a], [, b]) => a.date.localeCompare(b.date) || a.index - b.index));
    await writeIfChanged(LEDGER, `${JSON.stringify({ note: 'Which source file became which copy. Kept by scripts/sync-memories.mjs.', photos: sorted }, null, 2)}\n`);
    r.waiting = memories.filter((m) => !byMemory[m.id]).map((m) => `${m.date}  ${m.title}`);
    r.byMemory = Object.entries(byMemory).map(([id, l]) => [id, l.filter((p) => p.type === 'image').length, l.filter((p) => p.type === 'video').length]);
  }
  return r;
}

const some = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
function report(r, check) {
  const list = (title, items, fmt = (x) => x) => { if (items.length) { console.log(`\n${title} (${items.length})`); items.forEach((x) => console.log(`  ${fmt(x)}`)); } };
  console.log(`\n${check ? 'Check only, nothing changed. ' : ''}Found ${some(r.found.image, 'photo')} and ${some(r.found.video, 'video')}: ${r.added.length} ${check ? 'to import' : 'imported'}, ${r.updated.length} updated, ${r.unchanged.length} unchanged, ${r.unmatched.length} unmatched, ${r.invalid.length} with an unreadable name${r.failed.length ? `, ${r.failed.length} not ready` : ''}.`);
  list(check ? 'Would import' : 'Imported', r.added, ([f, o, m, how]) => `${f}  ->  ${o}  (${m})${how ? `  ${how}` : ''}`);
  list('Updated', r.updated, ([f, o, , how]) => `${f}  ->  ${o}${how ? `  ${how}` : ''}`);
  list('Nowhere to put these yet, so left out', r.unmatched, ([f, why]) => `${f}  (${why})`);
  list("Couldn't read the date from the name", r.invalid, ([f, why]) => `${f}  (${why})`);
  list('Same file twice on one day, imported once', r.duplicate, ([f, o]) => `${f}  =  ${o}`);
  list("Couldn't be converted; will be tried again next time", r.failed, ([f, why]) => `${f}  (${why})`);
  list('No longer in the folder; the imported copy was kept', r.kept);
  list('Not photos or videos, skipped', r.ignored);
  if (r.byMemory) list('In the book', r.byMemory, ([id, n, v]) => `${id}  ${[n && some(n, 'photo'), v && some(v, 'video')].filter(Boolean).join(', ')}`);
  if (r.waiting) list('Still waiting for photos', r.waiting);
  console.log('');
}

/* ── Command line ─────────────────────────────────────────────────────────── */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.platform !== 'darwin') throw new Error('This script uses the image and video tools built into macOS, so it needs to run on a Mac.');
    if (!(await exists(SOURCE))) throw new Error(`The photo folder wasn't found: ${SOURCE.replace(homedir(), '~')}`);
    const r = await sync({ check: flag('check') });
    report(r, flag('check'));
    if (r.failed.length) process.exitCode = 1;
    if (flag('watch')) {
      console.log('Watching for new files. Press Ctrl+C to stop.');
      let timer, busy = false;
      watch(SOURCE, () => { clearTimeout(timer); timer = setTimeout(async function go() { if (busy) { timer = setTimeout(go, 1000); return; } busy = true; try { const n = await sync(); if (n.added.length || n.updated.length || n.failed.length || n.invalid.length) report(n, false); } catch (e) { console.error(e.message); } busy = false; }, 1500); });
    }
  } catch (e) { console.error(`\n${e.message}\n`); process.exitCode = 1; }
}
