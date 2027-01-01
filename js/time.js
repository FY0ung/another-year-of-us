// The one source of time: the two clocks, the countdown, the scrapbook's clocks and the sky all read nowMs().
// All zone maths goes through Intl, never through a hard-coded number of hours.
import { CONFIG } from './config.js';

export function validZone(tz, fallback) {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch {
    console.warn(`Unknown time zone "${tz}", using ${fallback}.`);
    return fallback;
  }
}
export const HOME_ZONE = validZone(CONFIG.places.home.timeZone, 'Asia/Bangkok');

const fmtCache = new Map();
export function partsOf(tz, ms) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    fmtCache.set(tz, f);
  }
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return o;
}

/* How far ahead of UTC a zone is at a given instant, in ms. */
export function zoneOffset(tz, ms) {
  const p = partsOf(tz, ms);
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUTC - Math.floor(ms / 1000) * 1000;
}

/* The instant at which a wall-clock time occurs in a zone. */
export function zonedToUtc(tz, y, mo, d, h = 0, mi = 0, s = 0) {
  const wall = Date.UTC(y, mo, d, h, mi, s);
  let t = wall - zoneOffset(tz, wall);
  t = wall - zoneOffset(tz, t);                       // second pass settles DST edges
  return t;
}

/* ?now= pretends it is another moment, for testing. Without a zone it means Bangkok time, wherever the
   visitor is: 17:30 (today), 2027-01-01T17:30, or with a zone, 2027-01-01T10:30Z and 2027-01-01T17:30+07:00. */
export function parseNow(text, real = Date.now()) {
  const v = (text || '').trim().replace(/ (?=\d\d:?\d\d$)/, (_, i, all) => (/T?\d\d:\d\d/.test(all.slice(0, i)) ? '+' : ' '));      // a "+" in an address arrives as a space
  const m = v.match(/^(?:(\d{4})-(\d\d)-(\d\d))?(?:(?:^|[T ])(\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?)?$/);
  if (m && v) {
    const today = partsOf(HOME_ZONE, real), [y, mo, d] = m[1] ? [m[1], m[2], m[3]] : [today.year, today.month, today.day];
    const t = zonedToUtc(HOME_ZONE, +y, +mo - 1, +d, +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    return +mo > 12 || +d > 31 || +(m[4] || 0) > 23 || +(m[5] || 0) > 59 ? NaN : t;
  }
  return Date.parse(v);
}
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('now');
const at = asked ? parseNow(asked) : NaN;
const offset = Number.isNaN(at) ? 0 : at - Date.now();
if (asked && Number.isNaN(at)) console.warn(`?now=${asked} is not a time, so the real one is used.`);
export const nowMs = () => Date.now() + offset;
