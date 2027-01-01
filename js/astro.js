// Where the sun and moon really are, for one place and one instant. Low-precision formulas from the
// Astronomical Almanac: sunrise and sunset come out within a minute or two, the moon within about a degree.
// Nothing is looked up online, and the weather plays no part.
const RAD = Math.PI / 180, DAY = 864e5;
const sin = (d) => Math.sin(d * RAD), cos = (d) => Math.cos(d * RAD), wrap = (d) => ((d % 360) + 540) % 360 - 180;
export const HORIZON_DIP = -0.833;                    // the sun's upper edge meets the horizon here, refraction included

/* From ecliptic longitude and latitude to height, direction and the share of the way across the sky. */
function place(days, lat, lon, L, B) {
  const tilt = 23.439 - 4e-7 * days;
  const dec = Math.asin(sin(B) * cos(tilt) + cos(B) * sin(tilt) * sin(L)) / RAD;
  const ra = Math.atan2(sin(L) * cos(tilt) - Math.tan(B * RAD) * sin(tilt), cos(L)) / RAD;
  const hour = wrap(280.46062 + 360.98564737 * days + lon - ra);                                 // 0 at its highest, negative before
  const alt = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(hour)) / RAD;
  const az = Math.atan2(sin(hour), cos(hour) * sin(lat) - Math.tan(dec * RAD) * cos(lat)) / RAD + 180;        // clockwise from north
  const half = Math.acos(Math.min(1, Math.max(-1, (sin(HORIZON_DIP) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec))))) / RAD;
  return { alt, az, across: hour / Math.max(1, half) };                                          // -1 rising, 0 highest, 1 setting
}

export function skyAt(ms, { lat, lon }) {
  const d = ms / DAY - 10957.5;                       // days since noon UTC, 1 January 2000
  const g = 357.529 + 0.98560028 * d, sunL = 280.459 + 0.98564736 * d + 1.915 * sin(g) + 0.02 * sin(2 * g);
  const sun = place(d, lat, lon, sunL, 0);

  const M = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, D = 297.85 + 12.190749 * d;
  const moonL = 218.316 + 13.176396 * d + 6.289 * sin(M) - 1.274 * sin(M - 2 * D) + 0.658 * sin(2 * D) - 0.186 * sin(g);
  const moon = place(d, lat, lon, moonL, 5.128 * sin(F));
  moon.alt -= 0.95 * cos(moon.alt);                   // it is near enough that standing on the ground lowers it a little
  moon.lit = (1 - cos(moonL - sunL) * cos(5.128 * sin(F))) / 2;                                  // 0 new, 1 full
  const da = sun.az - moon.az;                        // which way its bright side faces, clockwise from straight up
  moon.limb = Math.atan2(cos(sun.alt) * sin(da), sin(sun.alt) * cos(moon.alt) - cos(sun.alt) * sin(moon.alt) * cos(da)) / RAD;
  return { sun, moon };
}

/* Fallback when the place has no usable coordinates: a plain approximate day, sunrise 06:15, sunset 18:15,
   highest at 60 degrees, and a full moon opposite the sun. `hours` is the local time of day, 0 to 24. */
export function plainSky(hours) {
  const across = wrap((hours - 12.25) * 15) / 90, alt = 60 * Math.cos(across * Math.PI / 2);
  return { sun: { alt, az: 0, across }, moon: { alt: -alt, az: 0, across: across > 0 ? across - 2 : across + 2, lit: 1, limb: 90 } };
}
