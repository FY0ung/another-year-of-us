// The sky over the little world, as it is in Bangkok right now, whoever is looking and wherever they are.
// Everything follows one number, how high the sun stands, so each moment is a blend and nothing ever jumps.
// It only turns the colours and strengths of lights and materials that already exist; nothing is rebuilt.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { clamp, lerp, smooth } from './util.js';
import { HOME_ZONE, nowMs, zoneOffset } from './time.js';
import { plainSky, skyAt } from './astro.js';
import { moonPhase } from './textures.js';

/* The filmic look (ACES) lightens and greys pale colours. This is that look backwards, so the skies below can be
   written as the colours you see. Text is a colour as seen; a number goes to the renderer as it is. */
const EXPOSURE = 1.12;
const IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777).invert();
const OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert();
function colour(value) {
  const c = new THREE.Color(value);
  if (typeof value === 'number') return c;
  const v = new THREE.Vector3(c.r, c.g, c.b).applyMatrix3(OUT);
  for (const k of ['x', 'y', 'z']) { const y = clamp(v[k], 0, 0.97), a = 0.983729 * y - 1, b = 0.432951 * y - 0.0245786, e = 0.238081 * y + 0.000090537; v[k] = (-b - Math.sqrt(b * b - 4 * a * e)) / (2 * a); }
  v.applyMatrix3(IN).multiplyScalar(0.6 / EXPOSURE);
  return c.setRGB(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z));
}

/* The day in eight moments, by the sun's height in degrees. The first is the night the world was painted for. */
const MOMENTS = [
  { at: -14, top: 0x070b1f, mid: 0x18213f, hor: 0x3a4875, haze: 0x8f86c4, fog: 0x3a4875, far: 0x2a3660, middle: 0x1f2a4e, near: 0x182142, valley: 0x18213f, cloud: 0xa79cd0, cloud2: 0x7f90b8, cloudy: 1,
    shine: 0x000000, hemi: 0x8d9cc9, under: 0x232a4a, hemiK: 0.85, sun: 0xffb08a, sunK: 0, fill: 0xc4bdf0, fillK: 0.7, key: 0xffdfb8, keyK: 470, around: 0.5, bloom: 0.48, edge: 0.93 },
  { at: -8, top: '#1b2459', mid: '#454a92', hor: '#8c7dbd', haze: 0x8f86c4, fog: '#6f6db0', far: '#5a5fa2', middle: '#474f8f', near: '#36427b', valley: '#36427b', cloud: '#a48ac6', cloud2: '#8380bd', cloudy: 1.3,
    shine: 0x3a1c30, hemi: 0xa3a4d8, under: 0x3a3c62, hemiK: 1.15, sun: 0xffa07c, sunK: 0, fill: 0xd0b8ee, fillK: 0.85, key: 0xffd9b0, keyK: 420, around: 0.5, bloom: 0.44, edge: 0.93 },
  { at: -3, top: '#4a4f9c', mid: '#9a7fc2', hor: '#eaa5b8', haze: 0xb58fc0, fog: '#b796c9', far: '#a58ac4', middle: '#8a7bb8', near: '#6f6ba8', valley: '#7d74ae', cloud: '#f0a9bd', cloud2: '#c79bd0', cloudy: 1.7,
    shine: 0x6e2a26, hemi: 0xc9b4e2, under: 0x6d6480, hemiK: 1.45, sun: 0xff9d73, sunK: 0.6, fill: 0xeebfd6, fillK: 0.95, key: 0xffcfa0, keyK: 300, around: 0.5, bloom: 0.36, edge: 0.95 },
  { at: 2, top: '#7f80cc', mid: '#d79bcb', hor: '#ffbe9c', haze: 0xc98f9a, fog: '#dcaac6', far: '#c9a4cf', middle: '#aa95c6', near: '#9090bc', valley: '#a59bc4', cloud: '#ffc3b4', cloud2: '#e8b0cf', cloudy: 1.9,
    shine: 0x7c3418, hemi: 0xd9b6da, under: 0x8c7a80, hemiK: 1.2, sun: 0xff9f5e, sunK: 2.6, fill: 0xf0bcc8, fillK: 0.6, key: 0xffc68c, keyK: 170, around: 0.45, bloom: 0.24, edge: 1.0 },
  { at: 7, top: '#8c9cdf', mid: '#dcaad4', hor: '#ffcb9e', haze: 0xb08a80, fog: '#e6bacb', far: '#d3b7d8', middle: '#b7abd2', near: '#a3abca', valley: '#b8b2cd', cloud: '#ffd8c6', cloud2: '#f3c3d8', cloudy: 1.9,
    shine: 0x6a3312, hemi: 0xdcc4de, under: 0xa09480, hemiK: 1.05, sun: 0xffb269, sunK: 3.7, fill: 0xf2c8c4, fillK: 0.45, key: 0xffcf9c, keyK: 90, around: 0.42, bloom: 0.18, edge: 1.1 },
  { at: 16, top: '#74aeea', mid: '#97c8f3', hor: '#d9e6f2', haze: 0x9a7c70, fog: '#bcd2ea', far: '#a9c4e6', middle: '#98bcd8', near: '#8fbcba', valley: '#a2c4cc', cloud: '#f6f8fc', cloud2: '#eaeff8', cloudy: 1.45,
    shine: 0x2c1c0c, hemi: 0xcfdcf6, under: 0x9aa67e, hemiK: 0.95, sun: 0xffdcae, sunK: 2.5, fill: 0xf0dcd6, fillK: 0.35, key: 0xffe6c6, keyK: 40, around: 0.36, bloom: 0.12, edge: 1.2 },
  { at: 40, top: '#4c9ae6', mid: '#78bbf3', hor: '#c2e2f7', haze: 0x707880, fog: '#abd0ef', far: '#92bfe8', middle: '#84b8d6', near: '#82bdaf', valley: '#97c8c4', cloud: '#eff6fd', cloud2: '#e2eefa', cloudy: 1.45,
    shine: 0x14100a, hemi: 0xcfe2fb, under: 0x9cab80, hemiK: 0.95, sun: 0xfff0d4, sunK: 2.5, fill: 0xe6eaf4, fillK: 0.35, key: 0xfff0dc, keyK: 20, around: 0.34, bloom: 0.1, edge: 1.25 },
].map((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'string' || /^(top|mid|hor|haze|fog|far|middle|near|valley|cloud2?|shine|hemi|under|sun|fill|key)$/.test(k) ? colour(v) : v])));

/* Blends the two moments either side of this height into `out`, reusing its colours. */
function blend(height, out) {
  let i = 0;
  while (i < MOMENTS.length - 2 && height > MOMENTS[i + 1].at) i++;
  const a = MOMENTS[i], b = MOMENTS[i + 1], k = clamp((height - a.at) / (b.at - a.at), 0, 1);
  for (const key in a) {
    if (a[key].isColor) (out[key] ||= new THREE.Color()).lerpColors(a[key], b[key], k); else out[key] = lerp(a[key], b[key], k);
  }
  return out;
}

const { lat, lon } = CONFIG.places.home, mapped = Number.isFinite(lat) && Number.isFinite(lon);
const LOOK_EVERY = 5;                                  // seconds between looks at the clock; the sun moves a fiftieth of a degree in that time

export function createDaylight({ world, scene, bloom, fireworks }) {
  const { hemi, moonLight: main, fill, key } = world.parts.lights, S = world.parts.sky, now = {}, dir = new THREE.Vector3();
  const seen = { sun: 0, sunAcross: 0, moon: 0, moonAcross: 0 }, goal = { ...seen };
  let since = Infinity, moment = null, painted = NaN, paintedMoon = NaN, preview = null, first = true, part = '', tall = null;

  function look() {
    const ms = preview ?? nowMs();
    moment = mapped ? skyAt(ms, { lat, lon }) : plainSky(((ms + zoneOffset(HOME_ZONE, ms)) / 36e5) % 24);
    goal.sun = moment.sun.alt; goal.sunAcross = moment.sun.across; goal.moon = moment.moon.alt; goal.moonAcross = moment.moon.across;
    moonPhase(S.moon.material.map, moment.moon.lit); S.moon.material.rotation = THREE.MathUtils.degToRad(90 - moment.moon.limb);
  }

  /* The toy sky faces south, as Bangkok's sun does for most of the year: up on the left, down on the right.
     Its arc is drawn low and close, so the sun and moon can be seen above the hills instead of overhead. */
  function hang(sprite, middle, reach, across, height, low, peak, soft) {
    dir.setFromSphericalCoords(sprite.userData.far, Math.PI / 2 - THREE.MathUtils.degToRad(low + peak * Math.tanh((height + 0.83) / soft)), Math.PI - THREE.MathUtils.degToRad(middle + reach * across));
    sprite.position.copy(dir);
  }

  function paint() {
    const h = seen.sun, m = blend(h, now), day = smooth(-9, 4, h), lamp = 1 - smooth(-6, 4, h), stars = 1 - smooth(-13.5, -4, h);
    S.dome.top.value.copy(m.top); S.dome.mid.value.copy(m.mid); S.dome.hor.value.copy(m.hor); S.dome.haze.value.copy(m.haze); S.dome.shine.value.copy(m.shine);
    scene.fog.color.copy(m.fog);
    [m.far, m.middle, m.near].forEach((c, i) => S.ridges[i].color.copy(c)); S.valley.color.copy(m.valley); S.wire.color.lerpColors(WIRE[0], WIRE[1], day); S.ground.value = day;
    for (const c of S.clouds) { c.material.color.copy(c.userData.other ? m.cloud : m.cloud2); c.material.opacity = Math.min(0.62, c.userData.opacity * m.cloudy); }

    // the sun and the moon share one light, which changes hands while it is out
    const up = clamp(h, 13, 58), side = clamp(seen.sunAcross, -1, 1) * 1.15, front = lerp(-0.12, 0.85, smooth(6, 22, h));
    if (h > -3.5) { dir.set(side, Math.hypot(side, front) * Math.tan(THREE.MathUtils.degToRad(up)), front).normalize(); main.color.copy(m.sun); main.intensity = m.sunK * smooth(-2.8, 2, h); }
    else { dir.copy(S.moonDir); main.color.copy(S.moonColor); main.intensity = 1.9 * (1 - smooth(-12, -4, h)); }
    main.position.copy(dir).multiplyScalar(40).y += 6;
    hemi.color.copy(m.hemi); hemi.groundColor.copy(m.under); hemi.intensity = m.hemiK;
    fill.color.copy(m.fill); fill.intensity = m.fillK; key.color.copy(m.key); key.intensity = m.keyK;
    scene.environmentIntensity = m.around; bloom.strength = m.bloom; bloom.threshold = m.edge;

    hang(S.sun, ...(tall ? [-21, 13] : [-22, 17]), seen.sunAcross, h, 2.5, 7.1, 13);
    S.dome.sunAt.value.copy(S.sun.position).normalize();
    S.sun.visible = h > -4; S.sun.material.color.copy(m.sun).lerp(WHITE, smooth(4, 20, h) * 0.75).multiplyScalar(2);

    world.glow.lamp = lamp; world.glow.stars = stars; world.glow.flies = 1 - smooth(-9, 0, h);
    world.cottage.setLamp(lamp); world.setStars(stars);
    fireworks.setSky(day);
  }
  function paintMoon() {
    hang(S.moon, ...(tall ? [-27, 11] : [-36, 15]), seen.moonAcross, seen.moon, 0.4, 12, 25);
    S.moon.visible = seen.moon > -2.5; S.moon.material.opacity = lerp(1, 0.45, smooth(-6, 6, seen.sun)) * smooth(-2.5, 0.5, seen.moon)
      * lerp(1, smooth(3, 9, THREE.MathUtils.radToDeg(S.moon.position.angleTo(S.sun.position))), smooth(-3, 3, seen.sun));                   // and lost in the glare beside the sun      // pale by day, as it really is
  }

  /* What the page itself needs to know: which words suit the sky, and the colour around the browser's edges. */
  function page() {
    const h = seen.sun, next = h > 12 ? 'day' : h > 0 ? (seen.sunAcross < 0 ? 'sunrise' : 'sunset') : h > -12 ? (seen.sunAcross < 0 ? 'dawn' : 'dusk') : 'night';
    if (next === part) return; part = next;
    document.body.classList.toggle('bright', h > 0);
    document.querySelector('meta[name="theme-color"]').content = { day: '#7db9ee', sunrise: '#8f9adb', sunset: '#8b92d8', dawn: '#2c3470', dusk: '#2c3470', night: '#141a33' }[part];
    document.querySelector('#scene').setAttribute('aria-label', `A tiny cottage on a hill, under Bangkok's ${{ day: 'daytime sky', sunrise: 'sky just after sunrise', sunset: 'sky before sunset', dawn: 'sky at dawn', dusk: 'sky at dusk', night: 'night sky' }[part]}. Use the labelled buttons to explore.`);
  }

  function update(seconds) {
    since += seconds;
    if (since >= LOOK_EVERY) { since = 0; look(); }
    // follow the clock; after a long sleep the sky drifts to the right time instead of switching
    const dt = Math.min(seconds, 0.1), k = 1 - Math.exp(-dt * 1.6);
    for (const n in seen) { const most = dt * (n.endsWith('Across') ? 0.2 : 11), gap = goal[n] - seen[n]; seen[n] = first ? goal[n] : seen[n] + clamp(gap * k, -most, most); }
    first = false;
    const upright = innerWidth / innerHeight < 0.85;                      // a phone sees a narrower slice of sky, so the arcs draw in
    if (upright !== tall) { tall = upright; painted = NaN; }
    if (!(Math.abs(seen.sun - painted) < 0.004)) { painted = seen.sun; paint(); page(); paintedMoon = NaN; }
    if (!(Math.abs(seen.moon - paintedMoon) < 0.02)) { paintedMoon = seen.moon; paintMoon(); }
  }
  update(0);

  return {
    update,
    repaint() { painted = NaN; },                      // after someone has been indoors, where the light has its own settings
    repage() { part = ''; page(); },                   // after the loading screen has set its own
    get now() { return { ...moment, seen: { ...seen }, part, lamp: world.glow.lamp, stars: world.glow.stars }; },
    preview(ms, instantly = true) { preview = ms; since = Infinity; first = instantly; update(0); },      // for testing from the console
  };
}
const WHITE = new THREE.Color(0xffffff), WIRE = [new THREE.Color(0x1c1b2e), new THREE.Color(0x8a7690)];
