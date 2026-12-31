// Two clocks and the New Year countdown. All zone maths goes through Intl:
// offsets, the gap between the two places and each midnight are derived from
// the IANA zones in config.js, never from a hard-coded number of hours.
import { CONFIG } from './config.js';
import { $, $$, el, nowMs, store } from './util.js';

function validZone(tz, fallback) {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch {
    console.warn(`Unknown time zone "${tz}", using ${fallback}.`);
    return fallback;
  }
}

const fmtCache = new Map();
function partsOf(tz, ms) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    fmtCache.set(tz, f);
  }
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
  return o;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];   // display only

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

const pad = (n) => String(Math.floor(n)).padStart(2, '0');
function hms(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return { d, h, m, s: sec, text: (d ? `${d}d ` : '') + `${pad(h)}:${pad(m)}:${pad(sec)}` };
}
function gapText(ms) {
  const mins = Math.round(Math.abs(ms) / 60000), h = Math.floor(mins / 60), m = mins % 60;
  return (h ? `${h} hour${h === 1 ? '' : 's'}` : '') + (h && m ? ' ' : '') + (m ? `${m} minutes` : '') || 'no time at all';
}

/* One fixed-width cell per character, so the clock never shivers as digits change. */
function setDigits(node, text) {
  if (node.dataset.text === text) return;
  node.dataset.text = text;
  const chars = [...text.replace(/ /g, '\u00a0')];
  while (node.children.length > chars.length) node.lastChild.remove();
  if (!node.children.length) node.textContent = '';
  chars.forEach((c, i) => {
    const cell = node.children[i] || node.appendChild(document.createElement('i'));
    if (cell.textContent !== c) cell.textContent = c;
    cell.className = /\d/.test(c) ? '' : c === ':' ? 'sep' : 'unit';
  });
}

export function createClocks({ onMidnight } = {}) {
  const P = CONFIG.places;
  const zones = {
    home: { ...P.home, timeZone: validZone(P.home.timeZone, 'Asia/Bangkok') },
    away: { ...P.away, timeZone: validZone(P.away.timeZone, 'Australia/Brisbane') },
  };
  const year = CONFIG.newYear.year;
  const target = { home: zonedToUtc(zones.home.timeZone, year, 0, 1), away: zonedToUtc(zones.away.timeZone, year, 0, 1) };
  let follow = store.state.countdownFollows || CONFIG.newYear.countdownFollows || 'home';
  if (!zones[follow]) follow = 'home';

  const panel = $('#clocks');
  $('#tb-home-label').textContent = zones.home.city; $('#tb-away-label').textContent = zones.away.city;
  $('#follow-home').textContent = zones.home.city; $('#follow-away').textContent = zones.away.city;

  function dial(id, z) {
    const ticks = Array.from({ length: 12 }, (_, i) => `<line x1="50" y1="${i % 3 ? 9 : 7}" x2="50" y2="${i % 3 ? 12.5 : 14}" transform="rotate(${i * 30} 50 50)"/>`).join('');
    const root = $(id);
    root.innerHTML = `
      <svg viewBox="0 0 100 100" role="img" aria-label="Clock for ${z.city}, ${z.country}">
        <circle cx="50" cy="50" r="47" class="rim"/><circle cx="50" cy="50" r="42.5" class="face"/>
        <g class="ticks">${ticks}</g>
        <line class="hand h" x1="50" y1="50" x2="50" y2="27"/><line class="hand m" x1="50" y1="50" x2="50" y2="15"/>
        <line class="hand s" x1="50" y1="56" x2="50" y2="13"/><circle cx="50" cy="50" r="2.600" class="pin"/>
      </svg>
      <p class="d-place">${z.country}</p><p class="d-city">${z.city}</p>
      <p class="d-time"></p><p class="d-date"></p>`;
    return { h: root.querySelector('.h'), m: root.querySelector('.m'), s: root.querySelector('.s'), time: root.querySelector('.d-time'), date: root.querySelector('.d-date') };
  }
  const dials = { home: dial('#dial-home', zones.home), away: dial('#dial-away', zones.away) };

  $$('input[name="follow"]').forEach((r) => {
    r.checked = r.value === follow;
    r.addEventListener('change', () => { follow = r.value; store.state.countdownFollows = follow; store.save(); tick(); });
  });

  let lastRemain = { home: null, away: null };
  function tick() {
    const now = nowMs();
    for (const key of ['home', 'away']) {
      const z = zones[key], p = partsOf(z.timeZone, now);
      $(`#tb-${key}`).textContent = `${p.hour}:${p.minute}`;
      const d = dials[key];
      const h = +p.hour, m = +p.minute, s = +p.second;
      d.h.setAttribute('transform', `rotate(${(h % 12) * 30 + m * 0.5} 50 50)`);
      d.m.setAttribute('transform', `rotate(${m * 6 + s * 0.1} 50 50)`);
      d.s.setAttribute('transform', `rotate(${s * 6} 50 50)`);
      d.time.textContent = `${p.hour}:${p.minute}:${p.second}`;
      d.date.textContent = `${p.weekday} ${+p.day} ${MONTHS[+p.month - 1]} ${p.year}`;
      const remain = target[key] - now;
      if (lastRemain[key] != null && lastRemain[key] > 0 && remain <= 0) onMidnight && onMidnight(z, key);
      lastRemain[key] = remain;
    }
    // the gap between the two places, right now (this changes with daylight saving)
    const gap = zoneOffset(zones.away.timeZone, now) - zoneOffset(zones.home.timeZone, now);
    $('#clock-gap').textContent = gap === 0 ? 'the same hour' : `${gapText(gap)} ${gap > 0 ? 'ahead' : 'behind'}`;

    const z = zones[follow], other = follow === 'home' ? 'away' : 'home', zo = zones[other];
    const remain = target[follow] - now, remainOther = target[other] - now;
    const tb = $('#tb-count'), until = $('#tb-until'), big = $('#count-big'), title = $('#count-title'), note = $('#count-note');
    if (remain > 0) {
      const t = hms(remain);
      until.textContent = `until ${year}`; setDigits(tb, t.text);
      title.textContent = `Until ${year} in ${z.city}`;
      big.textContent = t.text; big.classList.remove('celebrate');
      document.body.classList.remove('new-year');
    } else {
      until.textContent = 'Happy New Year'; setDigits(tb, String(year));
      title.textContent = `It's ${year} in ${z.city}`;
      big.textContent = 'Happy New Year'; big.classList.add('celebrate');
      document.body.classList.add('new-year');
    }
    const lead = target[follow] - target[other];
    if (remain <= 0 && remainOther <= 0) note.textContent = `It's ${year} under both skies now.`;
    else if (remainOther <= 0) note.textContent = `It's already ${year} in ${zo.city}. ${z.city} follows in ${hms(remain).text}.`;
    else if (remain <= 0) note.textContent = `${zo.city} joins in ${hms(remainOther).text}.`;
    else if (lead === 0) note.textContent = `Midnight arrives in ${z.city} and ${zo.city} at the same moment.`;
    else note.textContent = `Midnight reaches ${lead < 0 ? z.city : zo.city} ${gapText(lead)} before ${lead < 0 ? zo.city : z.city}.`;
  }
  tick();
  setInterval(tick, 500);

  const open = () => { panel.hidden = false; requestAnimationFrame(() => panel.classList.add('show')); $('#timebar').setAttribute('aria-expanded', 'true'); $('#clocks-close').focus({ preventScroll: true }); };
  const close = () => { if (panel.hidden) return; panel.classList.remove('show'); $('#timebar').setAttribute('aria-expanded', 'false'); setTimeout(() => { panel.hidden = true; }, 300); };
  $('#timebar').addEventListener('click', () => (panel.hidden ? open() : close()));
  $('#clocks-close').addEventListener('click', () => { close(); $('#timebar').focus({ preventScroll: true }); });

  return {
    zones, target, open, close,
    get isOpen() { return !panel.hidden; },
    passed: (key) => target[key] - nowMs() <= 0,
  };
}
