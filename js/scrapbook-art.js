// Hand-cut paper drawings for the scrapbook. Each entry is an SVG string, sized by CSS.
// Decorative only: anything a reader needs to know is in the page text as well.

const C = {
  navy: '#3a4672', dusty: '#7184a5', mist: '#b9c7de', cream: '#fff6e6', paper: '#fdfaf3', ink: '#3a3450',
  blush: '#f4b6c2', rose: '#e58fa2', gold: '#ffdda3', butter: '#f5d58b', sage: '#b8d69b', leaf: '#8dba7c', lav: '#c9b9e9', plum: '#9c89c9', peach: '#f4c5a1', wood: '#d9a877',
};
const wrap = (vb, body, cls = '') => `<svg viewBox="${vb}" class="art ${cls}" aria-hidden="true" focusable="false">${body}</svg>`;
const heart = (x, y, s, f = C.rose) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 9C-13-1-9-12-3.500-12-1-12 0-9.500 0-8.500 0-9.500 1-12 3.500-12 9-12 13-1 0 9z" fill="${f}"/>`;
const plane = (x, y, s, r = 0, f = C.paper, shade = '#dfd6ea') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-24 6 26-14 4 20-4 8z" fill="${f}"/><path d="M-4 8 26-14 0 22z" fill="${shade}"/></g>`;
const star = (x, y, s, f = C.butter) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z" fill="${f}"/>`;
const flower = (x, y, s, f = C.blush) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-6.500" rx="4.600" ry="6" fill="${f}" transform="rotate(${a})"/>`).join('')}<circle r="3.800" fill="${C.butter}"/></g>`;

const suitcase = (x, y, w, h, f, band, tag = true) => `<g transform="translate(${x} ${y})">
  <path d="M${w * 0.34} 4V-10q0-6 6-6h${w * 0.32 - 12}q6 0 6 6V4" fill="none" stroke="${C.ink}" stroke-opacity=".55" stroke-width="5"/>
  <rect width="${w}" height="${h}" rx="13" fill="${f}"/><rect width="${w}" height="${h * 0.34}" rx="13" fill="#fff" opacity=".18"/>
  <rect x="${w * 0.17}" width="9" height="${h}" fill="${band}"/><rect x="${w * 0.83 - 9}" width="9" height="${h}" fill="${band}"/>
  <rect x="${w * 0.17 - 2}" y="${h * 0.3}" width="13" height="10" rx="3" fill="${C.butter}"/><rect x="${w * 0.83 - 11}" y="${h * 0.3}" width="13" height="10" rx="3" fill="${C.butter}"/>
  <circle cx="${w * 0.2}" cy="${h + 4}" r="6" fill="${C.ink}" opacity=".7"/><circle cx="${w * 0.8}" cy="${h + 4}" r="6" fill="${C.ink}" opacity=".7"/>
  ${tag ? heart(w / 2, h * 0.58, 1.25, C.paper) : ''}</g>`;

function skyline(w, base, seed, tones, lit, min = 26, max = 78) {
  let x = 0, out = '', k = seed;
  const r = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  while (x < w) {
    const bw = 16 + r() * 18, bh = min + r() * (max - min), f = tones[Math.floor(r() * tones.length)];
    out += `<rect x="${x.toFixed(1)}" y="${(base - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3.500" fill="${f}"/>`;
    for (let wy = base - bh + 8; wy < base - 7; wy += 9) for (let wx = x + 4.5; wx < x + bw - 5; wx += 7) if (r() > 0.42) out += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="3.400" height="4.400" rx="1" fill="${lit[Math.floor(r() * lit.length)]}"/>`;
    x += bw + 2;
  }
  return out;
}

export const ART = {
  /* Two small suitcases that have finally stopped moving */
  suitcases: wrap('0 0 320 170', `
    <ellipse cx="160" cy="156" rx="142" ry="11" fill="${C.ink}" opacity=".12"/>
    ${suitcase(52, 62, 100, 86, C.blush, C.rose)}${suitcase(164, 44, 86, 104, C.dusty, C.navy)}
    ${flower(274, 140, 1.3, C.lav)}${flower(292, 148, 1, C.blush)}${flower(30, 146, 1.1, C.peach)}
    <path d="M30 40q40-30 84-16" fill="none" stroke="${C.dusty}" stroke-width="2.500" stroke-dasharray="1 8" stroke-linecap="round"/>${plane(130, 26, 0.7, 14)}`),

  'suitcase-flowers': wrap('0 0 320 170', `
    <ellipse cx="160" cy="156" rx="130" ry="11" fill="${C.ink}" opacity=".12"/>
    ${suitcase(72, 60, 104, 88, C.peach, C.wood)}
    <g><path d="M226 148 214 92M232 148l2-66M238 148l16-54" stroke="${C.leaf}" stroke-width="4" stroke-linecap="round"/>
      <path d="M206 98 262 98 246 152 224 152z" fill="${C.paper}"/><path d="M206 98 262 98 234 126z" fill="${C.blush}" opacity=".75"/><path d="M219 130h31" stroke="${C.rose}" stroke-width="5" stroke-linecap="round"/>
      ${flower(212, 84, 1.9, C.blush)}${flower(236, 70, 2.2, C.butter.replace('8b', 'b4'))}${flower(258, 86, 1.9, C.lav)}${flower(228, 96, 1.5, C.peach)}${flower(246, 98, 1.5, C.rose)}</g>
    ${heart(40, 66, 1.1)}${heart(56, 44, 0.7, C.lav)}`),

  /* An unnamed waterfront at night, and two people walking it */
  waterfront: wrap('0 0 400 250', `
    <defs><linearGradient id="wfS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3563"/><stop offset=".7" stop-color="#6d69a3"/><stop offset="1" stop-color="#d59bab"/></linearGradient>
    <linearGradient id="wfW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d76ad"/><stop offset="1" stop-color="#35406f"/></linearGradient><clipPath id="wfC"><rect width="400" height="250" rx="12"/></clipPath></defs>
    <g clip-path="url(#wfC)"><rect width="400" height="160" fill="url(#wfS)"/>${[[40, 26], [96, 44], [150, 20], [214, 38], [268, 18], [330, 34], [372, 22]].map(([x, y], i) => star(x, y, 0.28 + (i % 3) * 0.1, C.cream)).join('')}
      <circle cx="318" cy="56" r="15" fill="${C.cream}"/>
      <g opacity=".6">${skyline(400, 146, 77, ['#5c639a', '#6b6fa8'], ['#f6d7b0'], 40, 96)}</g>${skyline(400, 148, 411, ['#3b4577', '#465089', '#333c69'], [C.gold, C.gold, C.blush, '#d9ccf5'], 24, 74)}
      <rect y="146" width="400" height="64" fill="url(#wfW)"/>
      ${Array.from({ length: 34 }, (_, i) => `<rect x="${(i * 47) % 392}" y="${152 + ((i * 29) % 48)}" width="${10 + ((i * 13) % 26)}" height="2.200" rx="1.100" fill="${i % 3 ? C.gold : C.blush}" opacity="${0.25 + (i % 4) * 0.13}"/>`).join('')}
      <rect y="204" width="400" height="46" fill="#8b7f9f"/><rect y="204" width="400" height="5" fill="#b9aac4"/>
      <g stroke="#ddd0e2" stroke-width="3.400" stroke-linecap="round"><path d="M0 186H400M0 196H400"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 40} 182v24"/>`).join('')}</g>
      <g><path d="M62 232V150" stroke="#2b3157" stroke-width="4" stroke-linecap="round"/><circle cx="62" cy="146" r="8" fill="${C.gold}"/><circle cx="62" cy="146" r="20" fill="${C.gold}" opacity=".25"/><path d="M346 232V150" stroke="#2b3157" stroke-width="4" stroke-linecap="round"/><circle cx="346" cy="146" r="8" fill="${C.gold}"/><circle cx="346" cy="146" r="20" fill="${C.gold}" opacity=".25"/></g>
      <g fill="#262c50"><circle cx="190" cy="172" r="9"/><path d="M178 214q-1-31 12-31t12 31l-3 24h-6l-3-20-3 20h-6z"/><circle cx="216" cy="178" r="8.500"/><path d="M205 216q0-28 11-28t11 28l-3 22h-5l-3-18-3 18h-5z"/><path d="M200 198q4 9 9 2" fill="none" stroke="#262c50" stroke-width="5" stroke-linecap="round"/></g>
      ${heart(203, 152, 0.6, C.blush)}</g>`),

  /* A window seat, and a route home bent into a heart */
  'window-seat': wrap('0 0 360 180', `
    <rect x="16" y="10" width="128" height="160" rx="58" fill="#e9e2ee"/><rect x="28" y="22" width="104" height="136" rx="48" fill="#cfc4de"/>
    <clipPath id="wsC"><rect x="35" y="29" width="90" height="122" rx="42"/></clipPath><g clip-path="url(#wsC)"><rect x="35" y="29" width="90" height="122" fill="#bcd0ea"/><rect x="35" y="86" width="90" height="70" fill="#f8d9cf"/>
      <g fill="#fff"><ellipse cx="58" cy="112" rx="30" ry="12"/><ellipse cx="96" cy="126" rx="38" ry="14"/><ellipse cx="80" cy="102" rx="18" ry="8"/></g><path d="M125 92 70 124l10 6 50-18z" fill="#8d9ab8"/><rect x="35" y="29" width="90" height="24" fill="#f5eff7"/></g>
    <path d="M178 124C190 104 206 120 236 130 200 104 192 62 216 58c12-2 19 8 21 19 2-11 9-21 21-19 24 4 16 46-22 72C268 126 300 108 334 82" fill="none" stroke="${C.rose}" stroke-width="3.200" stroke-dasharray="1 8" stroke-linecap="round"/>
    <circle cx="178" cy="124" r="7" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.800"/><circle cx="336" cy="80" r="7" fill="${C.butter}" stroke="${C.ink}" stroke-width="1.800"/>${plane(292, 108, 0.6, 2)}
    <g font-family="Nunito Sans, sans-serif" font-weight="600" font-size="11" letter-spacing="1.500" fill="${C.dusty}" text-anchor="middle"><text x="194" y="152">%1</text><text x="322" y="62">%2</text></g>`),

  /* A tea, a bowl of frog porridge and an invented city skyline */
  singapore: wrap('0 0 360 190', `
    <rect x="6" y="8" width="348" height="112" rx="14" fill="#dfe6f4"/><clipPath id="sgC"><rect x="6" y="8" width="348" height="112" rx="14"/></clipPath>
    <g clip-path="url(#sgC)"><circle cx="292" cy="42" r="16" fill="${C.gold}"/><g opacity=".75">${skyline(360, 122, 93, ['#b9c7de', '#c9b9e9', '#aebbd6'], ['#fff6e6'], 30, 82)}</g>
      ${[40, 92, 146, 206, 262, 318].map((x, i) => `<circle cx="${x}" cy="${118 - (i % 2) * 5}" r="${17 + (i % 3) * 4}" fill="${i % 2 ? C.sage : C.leaf}"/>`).join('')}</g>
    <ellipse cx="182" cy="176" rx="158" ry="10" fill="${C.ink}" opacity=".12"/>
    <g><path d="M58 88h52l-7 84a7 7 0 0 1-7 6H72a7 7 0 0 1-7-6z" fill="${C.paper}"/><path d="M61 118h46l-4 52a7 7 0 0 1-7 6H72a7 7 0 0 1-7-6z" fill="${C.sage}"/><path d="M59 100h50l-1 20H60z" fill="#fff"/><rect x="53" y="80" width="62" height="11" rx="5" fill="${C.lav}"/><path d="M88 82 96 48" stroke="${C.rose}" stroke-width="6" stroke-linecap="round"/>${heart(84, 146, 0.8, C.paper)}</g>
    <g><path d="M122 100h44l-6 72a7 7 0 0 1-7 6h-18a7 7 0 0 1-7-6z" fill="${C.paper}"/><path d="M125 124h38l-4 46a7 7 0 0 1-7 6h-16a7 7 0 0 1-7-6z" fill="${C.peach}"/><rect x="117" y="92" width="54" height="11" rx="5" fill="${C.blush}"/><path d="M148 94 154 64" stroke="${C.plum}" stroke-width="6" stroke-linecap="round"/></g>
    <g><path d="M196 122h122c0 36-24 54-61 54s-61-18-61-54z" fill="${C.dusty}"/><path d="M202 140c10 24 28 30 55 30" stroke="#fff" stroke-opacity=".25" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="257" cy="122" rx="61" ry="14" fill="#8ea0bf"/><ellipse cx="257" cy="122" rx="53" ry="10.500" fill="${C.cream}"/>
      <path d="M226 121q8-6 15 0t15-1" stroke="#b9774d" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M262 125q9-6 18-1" stroke="#a5643f" stroke-width="6" fill="none" stroke-linecap="round"/><g stroke="${C.leaf}" stroke-width="3" stroke-linecap="round"><path d="m246 126 6 3M288 118l7 2M218 124l5-3M272 116l5 2"/></g>
      <g fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".8"><path d="M238 104q-6-9 0-17t0-17M258 102q-6-9 0-17t0-17M278 104q-6-9 0-17"/></g></g>`),

  /* One small map, two paper planes */
  'two-planes': wrap('0 0 400 270', `
    <path d="M64 62c14-14 34-12 40 4 4 10-4 18 2 28s4 26-8 24c-8-1-6-14-12-22s-16-2-22-12-6-16 0-22z" fill="${C.sage}" opacity=".85"/>
    <path d="M238 176c18-16 34-8 46-18 10-8 12-16 20-6 6 8 12 2 18 14 6 14 26 26 26 46s-18 34-38 34c-14 0-16-12-32-10s-30 10-40 0-14-46 0-60z" fill="${C.peach}" opacity=".85"/>
    <path d="M96 78C180 40 292 74 326 166" fill="none" stroke="${C.dusty}" stroke-width="2.600" stroke-dasharray="1 9" stroke-linecap="round"/>
    <circle cx="94" cy="80" r="6.500" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.800"/><circle cx="327" cy="172" r="6.500" fill="${C.butter}" stroke="${C.ink}" stroke-width="1.800"/>
    ${plane(150, 44, 0.85, 196, '#f7cdd5', '#e3a3b1')}${plane(286, 86, 0.85, 52, '#dcd0f2', '#b7a5dc')}${heart(216, 40, 0.85)}
    <g font-family="Nunito Sans, sans-serif" font-weight="600" font-size="12" letter-spacing="1.800" fill="${C.dusty}"><text x="40" y="146">%1</text><text x="268" y="262">%2</text></g>`),

  sushi: wrap('0 0 360 190', `
    <ellipse cx="150" cy="168" rx="140" ry="12" fill="${C.ink}" opacity=".12"/>
    ${[[26, 112, C.blush, '#e98a72'], [142, 134, C.lav, '#f0a08a']].map(([x, y, rim, fish]) => `<g transform="translate(${x} ${y})"><ellipse cx="62" cy="30" rx="64" ry="17" fill="${rim}"/><ellipse cx="62" cy="26" rx="64" ry="17" fill="${C.paper}"/><ellipse cx="62" cy="26" rx="50" ry="11.500" fill="none" stroke="${rim}" stroke-width="2.500"/>
      ${[16, 62].map((o) => `<rect x="${o}" y="2" width="40" height="22" rx="10" fill="#fffdf6"/><path d="M${o - 3} 8q22-20 46 0l-2 7q-21-9-42 0z" fill="${fish}"/><path d="m${o + 8} 1 5 9M${o + 20}-3l4 10M${o + 32} 0l2 9" stroke="#fff" stroke-opacity=".7" stroke-width="2.400" stroke-linecap="round"/>`).join('')}</g>`).join('')}
    <g stroke-linecap="round" stroke-width="6"><path d="M36 88 200 62" stroke="${C.wood}"/><path d="M40 100 204 72" stroke="#c4905f"/></g><rect x="60" y="86" width="22" height="13" rx="6" transform="rotate(-9 71 92)" fill="${C.rose}"/>
    <g transform="translate(276 16) rotate(5)"><path d="M0 0h66v138l-8-7-8 7-8.500-7-8.500 7-8.500-7-8.500 7-8-7-8 7z" fill="${C.paper}"/><path d="M0 0h66v138l-8-7-8 7-8.500-7-8.500 7-8.500-7-8.500 7-8-7-8 7z" fill="none" stroke="${C.ink}" stroke-opacity=".12"/>
      <text x="33" y="22" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="17" fill="${C.ink}">%1</text><g stroke="${C.ink}" stroke-opacity=".32" stroke-width="2.400" stroke-linecap="round"><path d="M10 38h30M50 38h6M10 50h24M50 50h6M10 62h32M50 62h6M10 74h20M50 74h6"/></g><path d="M10 86h46" stroke="${C.ink}" stroke-opacity=".3" stroke-dasharray="3 4"/>${heart(33, 106, 1.15)}</g>`),

  'packed-bags': wrap('0 0 360 180', `
    <circle cx="246" cy="62" r="46" fill="${C.gold}" opacity=".55"/><g fill="#fff"><ellipse cx="270" cy="96" rx="52" ry="14"/><ellipse cx="214" cy="104" rx="34" ry="11"/></g>
    <ellipse cx="130" cy="166" rx="118" ry="10" fill="${C.ink}" opacity=".12"/>${suitcase(34, 68, 92, 88, C.sage, C.leaf)}${suitcase(136, 88, 82, 68, C.blush, C.rose)}
    <g transform="translate(262 66) rotate(-16)"><path d="M-58 4q0-13 20-14h66q24 1 30 13-8 11-30 11h-68q-18 0-18-10z" fill="${C.paper}"/><path d="M-50-8l-14-22h12l20 20zM-6 4l-22 34h14L20 5zM-4-10l-12-20h10L16-10z" fill="${C.plum}"/><g fill="${C.dusty}">${[-20, -6, 8, 22].map((x) => `<circle cx="${x}" cy="-1" r="3.200"/>`).join('')}</g><path d="M40-6q12 1 15 7H42z" fill="${C.dusty}"/></g>
    <path d="M154 60q30 20 50 14" fill="none" stroke="${C.dusty}" stroke-width="2.600" stroke-dasharray="1 8" stroke-linecap="round"/>`),

  homeward: wrap('0 0 360 168', `
    <circle cx="70" cy="52" r="34" fill="${C.gold}" opacity=".6"/><g fill="#fff"><ellipse cx="92" cy="74" rx="40" ry="11"/><ellipse cx="48" cy="80" rx="28" ry="9"/><ellipse cx="292" cy="40" rx="34" ry="9"/></g>
    <path d="M44 118C96 34 226 18 318 92" fill="none" stroke="${C.dusty}" stroke-width="2.600" stroke-dasharray="1 9" stroke-linecap="round"/>
    <circle cx="44" cy="120" r="6.500" fill="${C.blush}" stroke="${C.ink}" stroke-width="1.800"/><circle cx="320" cy="95" r="6.500" fill="${C.butter}" stroke="${C.ink}" stroke-width="1.800"/>
    <g transform="translate(182 42) rotate(4) scale(.72)"><path d="M-58 4q0-13 20-14h66q24 1 30 13-8 11-30 11h-68q-18 0-18-10z" fill="${C.paper}"/><path d="M-50-8l-14-22h12l20 20zM-6 4l-22 34h14L20 5zM-4-10l-12-20h10L16-10z" fill="${C.lav}"/><g fill="${C.dusty}">${[-20, -6, 8, 22].map((x) => `<circle cx="${x}" cy="-1" r="3.200"/>`).join('')}</g><path d="M40-6q12 1 15 7H42z" fill="${C.dusty}"/></g>
    <ellipse cx="186" cy="158" rx="84" ry="7" fill="${C.ink}" opacity=".12"/>${suitcase(122, 98, 58, 52, C.blush, C.rose)}${suitcase(192, 88, 50, 62, C.dusty, C.navy)}
    <g font-family="Nunito Sans, sans-serif" font-weight="600" font-size="11" letter-spacing="1.500" fill="${C.dusty}" text-anchor="middle"><text x="48" y="144">%1</text><text x="314" y="120">%2</text></g>`),
};

/* Drawings carry no words of their own: %1, %2 are filled from a memory's `artText`. */
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const drawing = (name, text = []) => (ART[name] || '').replace(/%(\d)/g, (_, n) => esc(text[n - 1] ?? ''));

/* One desk on each side of the world, for the long-distance spread. */
export function desk(clock = [8, 0], flip = false) {
  const [h, m] = clock, ha = ((h % 12) + m / 60) * 30, ma = m * 6, a = flip ? [C.dusty, C.lav, C.peach] : [C.rose, C.sage, C.blush];
  const body = `
    <ellipse cx="180" cy="176" rx="160" ry="9" fill="${C.ink}" opacity=".13"/>
    <rect x="28" y="112" width="304" height="13" rx="6" fill="${C.wood}"/><rect x="44" y="124" width="12" height="52" rx="5" fill="#c4905f"/><rect x="304" y="124" width="12" height="52" rx="5" fill="#c4905f"/><rect x="216" y="124" width="82" height="24" rx="6" fill="#e2b98c"/><circle cx="257" cy="136" r="3.500" fill="${C.butter}"/>
    <g><path d="M74 112V72" stroke="${C.ink}" stroke-opacity=".6" stroke-width="4.500" stroke-linecap="round"/><path d="M50 76 62 46h24l12 30z" fill="${C.butter}"/><path d="M50 76h48l18 36H32z" fill="${C.gold}" opacity=".32"/><rect x="60" y="106" width="28" height="7" rx="3" fill="${C.ink}" opacity=".6"/></g>
    <g><rect x="136" y="66" width="80" height="46" rx="6" fill="#6b7596"/><rect x="141" y="71" width="70" height="36" rx="3" fill="#dfe6f4"/>${heart(176, 91, 0.8, a[0])}<path d="M126 112h100l-6-7h-88z" fill="#8b95b3"/></g>
    <g><rect x="246" y="90" width="22" height="22" rx="5" fill="${a[2]}"/><path d="M268 95q11 0 11 7t-11 6" fill="none" stroke="${a[2]}" stroke-width="4"/></g>
    <g><path d="M300 112q-10-18-2-32M302 112q2-18 14-26" stroke="${C.leaf}" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="297" cy="78" rx="6" ry="10" fill="${C.sage}"/><ellipse cx="318" cy="84" rx="6" ry="9" fill="${C.sage}" transform="rotate(40 318 84)"/><path d="M290 98h26l-4 15h-18z" fill="${a[1]}"/></g>`;
  const clockFace = `<g transform="translate(180 32)"><circle r="25" fill="${C.butter}"/><circle r="20.500" fill="${C.paper}"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0-17.500v${i % 3 ? 2 : 4}" transform="rotate(${i * 30})" stroke="${C.ink}" stroke-width="1.300"/>`).join('')}<path d="M0 0V-10" transform="rotate(${ha})" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/><path d="M0 0V-15" transform="rotate(${ma})" stroke="${C.ink}" stroke-width="2" stroke-linecap="round"/><circle r="2.200" fill="${C.rose}"/></g>`;
  return wrap('0 0 360 188', (flip ? `<g transform="translate(360 0) scale(-1 1)">${body}</g>` : body) + clockFace, 'desk-art');
}

/* The glowing thread: runs off one page and onto the next at the same height. */
export const thread = (right) => `<svg viewBox="0 0 400 60" preserveAspectRatio="none" class="thread" aria-hidden="true"><path d="${right ? 'M0 30C60 30 90 48 160 40S300 12 368 26' : 'M32 26C100 12 170 44 240 40S340 30 400 30'}" fill="none" stroke="#ffd98f" stroke-width="2.600" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`;

/* The route on a two-stop day: leaves one page, arrives on the next. */
export const route = (right) => (right
  ? wrap('0 0 400 44', `<path d="M0 22C60 6 90 36 128 24S250 8 300 24" fill="none" stroke="${C.dusty}" stroke-width="2.800" stroke-dasharray="1 9" stroke-linecap="round"/><circle cx="128" cy="24" r="8" fill="${C.butter}" stroke="${C.ink}" stroke-width="2"/><path d="M300 34c-9 0-13-6-12-13 1-6 6-8 7-14 6 3 9 8 9 12 2-1 3-3 3-5 4 5 6 9 5 13-1 5-6 7-12 7z" fill="#f0946e"/><path d="M300 34c-5 0-7-3-6-7 1-3 4-4 5-7 4 3 7 6 7 9 0 3-2 5-6 5z" fill="${C.gold}"/>`, 'route')
  : wrap('0 0 400 44', `<path d="M84 24C140 4 190 40 250 26S350 14 400 22" fill="none" stroke="${C.dusty}" stroke-width="2.800" stroke-dasharray="1 9" stroke-linecap="round"/><circle cx="84" cy="24" r="8" fill="${C.blush}" stroke="${C.ink}" stroke-width="2"/>${plane(262, 22, 0.42, 12, C.lav, C.plum)}`, 'route'));

/* The last thread: from one star, across the fold, to the other. */
export const starThread = (right) => `<svg viewBox="0 0 400 80" preserveAspectRatio="none" class="thread" aria-hidden="true"><path d="${right ? 'M0 46C70 46 120 66 176 50S240 30 272 30' : 'M128 30C160 30 190 66 250 56S340 46 400 46'}" fill="none" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>`;
export const STAR4 = star(12, 12, 1.15, 'currentColor'), HEART = heart(16, 18, 1.3, '#f3a3b4');

const towers = (y, f) => [[30, 60], [74, 92], [236, 84], [284, 56]].map(([x, h]) => `<rect x="${x}" y="${y - h}" width="40" height="${h}" rx="6" fill="${f}"/>${[0, 1, 2].map((k) => `<rect x="${x + 8 + (k % 2) * 14}" y="${y - h + 12 + k * 14}" width="9" height="9" rx="2" fill="${C.gold}"/>`).join('')}`).join('');
const cottage = (roof, door) => `<ellipse cx="180" cy="196" rx="130" ry="18" fill="${C.sage}"/><path d="M118 118h124v76H118z" fill="${C.cream}"/><path d="M100 126 180 58l80 68q-80 14-160 0z" fill="${roof}"/><path d="M196 194v-34a15 15 0 0 1 30 0v34z" fill="${door}"/><path d="M136 176v-20a15 15 0 0 1 30 0v20z" fill="${C.gold}"/>`;
/* What a pop-up shows when 3D is unavailable. */
export const POPUP_FLAT = {
  skytree: wrap('0 0 360 220', `${towers(204, C.lav)}<path d="M164 206q12-60 14-176h6q2 116 14 176z" fill="${C.mist}"/><rect x="166" y="74" width="30" height="11" rx="5" fill="${C.paper}"/><rect x="169" y="48" width="24" height="9" rx="4" fill="${C.paper}"/><path d="M181 30V8" stroke="${C.dusty}" stroke-width="3" stroke-linecap="round"/>`),
  fuji: wrap('0 0 360 220', `<path d="M20 202Q126 170 164 48h32q38 122 144 154z" fill="${C.dusty}"/><path d="M164 48h32q9 32 22 60l-14-9-12 14-12-15-14 14-11-14-13 11q13-29 22-61z" fill="#fff"/><ellipse cx="180" cy="200" rx="120" ry="14" fill="${C.mist}"/>`),
  kamakura: wrap('0 0 360 220', `<rect x="20" y="86" width="320" height="120" rx="18" fill="${C.mist}"/><path d="M20 150q80-34 160 0t160-8v46a18 18 0 0 1-18 18H38a18 18 0 0 1-18-18z" fill="${C.cream}"/><path d="M20 126q40-60 96-40l30 30q-60 10-126 34z" fill="${C.leaf}"/><path d="M206 156h84l-10 38h-64z" fill="#c98d74"/><path d="M214 156h68l-4 8h-60z" fill="#f0946e"/>`),
  shibuya: wrap('0 0 360 220', `${towers(136, C.lav)}<path d="M20 136h320v68H20z" fill="#8c89a6"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${52 + i * 30} 148h15l-9 44h-15z" fill="#fff"/>`).join('')}`),
  carousel: wrap('0 0 360 220', `<path d="M90 92q90-70 180 0z" fill="${C.blush}"/><path d="M100 92h160v10H100z" fill="${C.cream}"/><g stroke="${C.butter}" stroke-width="5"><path d="M122 102v84M180 102v84M238 102v84"/></g><rect x="92" y="184" width="176" height="16" rx="8" fill="${C.lav}"/>${heart(122, 142, 1.6)}${star(180, 146, 1.7)}${heart(238, 142, 1.6, C.plum)}${heart(180, 34, 1.3)}`),
  'night-street': wrap('0 0 360 220', `${towers(178, '#8b84c0')}<rect x="130" y="70" width="46" height="108" rx="6" fill="#7680b8"/><rect x="186" y="96" width="42" height="82" rx="6" fill="#a394cc"/><rect x="20" y="178" width="320" height="24" rx="8" fill="#6a6691"/>`),
  'home-thailand': wrap('0 0 360 220', cottage(C.sage, C.blush)), 'home-townsville': wrap('0 0 360 220', cottage(C.lav, C.butter)),
  'cable-car': wrap('0 0 360 220', `<path d="M20 200 110 70l54 78 60-98 116 150z" fill="${C.leaf}"/><path d="M110 70l28 40-26 12-24-20z" fill="${C.sage}"/><path d="M10 60 350 30" stroke="${C.ink}" stroke-width="2.500"/><path d="M170 46v18" stroke="${C.ink}" stroke-width="2.500"/><rect x="146" y="64" width="48" height="38" rx="12" fill="${C.blush}"/><rect x="153" y="71" width="34" height="16" rx="6" fill="${C.paper}"/>`),
  castle: wrap('0 0 360 220', `<path d="M120 200V110h120v90z" fill="${C.cream}"/><path d="M90 200V90h34v110zM236 200V90h34v110z" fill="${C.paper}"/><path d="M84 92l23-44 23 44zM230 92l23-44 23 44z" fill="${C.lav}"/><path d="M150 112V66h60v46z" fill="${C.cream}"/><path d="M142 68l38-52 38 52z" fill="${C.blush}"/><circle cx="180" cy="90" r="15" fill="${C.butter}"/><path d="M180 90V80M180 90v-7" stroke="${C.ink}" stroke-width="2.500"/><path d="M164 200v-34a16 16 0 0 1 32 0v34z" fill="${C.plum}"/>${star(50, 50, 1)}${star(314, 44, 1.2)}`),
  mountains: wrap('0 0 360 220', `<path d="M10 200 96 78l60 74 64-96 130 144z" fill="${C.dusty}"/><path d="M0 206q60-40 130-22t120-14 110 26v14H0z" fill="${C.sage}"/><g fill="#fff" opacity=".85"><ellipse cx="110" cy="160" rx="70" ry="11"/><ellipse cx="244" cy="150" rx="78" ry="12"/></g>`),
  'flight-path': wrap('0 0 360 220', `<ellipse cx="80" cy="170" rx="62" ry="20" fill="${C.sage}"/><ellipse cx="284" cy="170" rx="62" ry="20" fill="${C.blush}"/><path d="M80 160Q180 10 284 160" fill="none" stroke="${C.dusty}" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>${plane(182, 78, 1.1, 14)}`),
};
