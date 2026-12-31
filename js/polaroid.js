// Chapter 03: the Polaroid booth. Pick a photo, press the shutter, watch it
// develop, caption it, download it as a PNG. Everything stays in the browser.
import { CONFIG } from './config.js';
import * as TX from './textures.js';
import { $, el, tween, ease, wait, motion, session } from './util.js';
import { audio } from './audio.js';

const HAND = '"Caveat", "Mali", "Segoe Print", cursive';

function drawCover(g, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

/* Paint the finished Polaroid at export resolution. */
export async function renderPolaroid(image, caption) {
  const W = 1200, H = 1440, M = 80, PW = W - M * 2;
  const [c, g] = TX.makeCanvas(W, H);
  try { await document.fonts.load(`600 96px ${HAND}`, caption || 'a'); } catch { /* use fallback font */ }

  // card
  g.save();
  g.beginPath(); g.roundRect(0, 0, W, H, 14); g.clip();
  g.drawImage(TX.paperCanvas(512, { base: '#f8f3e8', seed: 31, fibres: 620, stain: 0.035 }), 0, 0, W, H);
  // paper imperfections: uneven edge tone, a few specks, a faint handling crease
  const edge = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.78);
  edge.addColorStop(0, 'rgba(120,96,60,0)'); edge.addColorStop(1, 'rgba(120,96,60,0.10)');
  g.fillStyle = edge; g.fillRect(0, 0, W, H);
  const speck = [[0.08, 0.93], [0.9, 0.9], [0.62, 0.965], [0.21, 0.86], [0.95, 0.4], [0.03, 0.3], [0.77, 0.845]];
  speck.forEach(([x, y], i) => { g.fillStyle = `rgba(110,90,60,${0.1 + (i % 3) * 0.05})`; g.beginPath(); g.arc(x * W, y * H, 1.2 + (i % 2), 0, Math.PI * 2); g.fill(); });
  g.strokeStyle = 'rgba(120,100,70,0.10)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(W * 0.86, H); g.quadraticCurveTo(W * 0.93, H * 0.955, W, H * 0.93); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(W * 0.862, H); g.quadraticCurveTo(W * 0.932, H * 0.957, W, H * 0.932); g.stroke();

  // the print: recessed window, photo, film tone
  g.fillStyle = '#1d1c22'; g.fillRect(M - 3, M - 3, PW + 6, PW + 6);
  g.save();
  g.beginPath(); g.rect(M, M, PW, PW); g.clip();
  drawCover(g, image, M, M, PW, PW);
  g.fillStyle = 'rgba(255,232,196,0.07)'; g.fillRect(M, M, PW, PW);
  const vg = g.createRadialGradient(W / 2, M + PW / 2, PW * 0.38, W / 2, M + PW / 2, PW * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(24,16,28,0.22)');
  g.fillStyle = vg; g.fillRect(M, M, PW, PW);
  const top = g.createLinearGradient(0, M, 0, M + 26);
  top.addColorStop(0, 'rgba(0,0,0,0.32)'); top.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = top; g.fillRect(M, M, PW, 26);
  const side = g.createLinearGradient(M, 0, M + 22, 0);
  side.addColorStop(0, 'rgba(0,0,0,0.24)'); side.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = side; g.fillRect(M, M, 22, PW);
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; g.strokeRect(M - 4, M - 4, PW + 8, PW + 8);

  // caption
  if (caption) {
    let size = 104;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a3450';
    do { g.font = `600 ${size}px ${HAND}`; size -= 4; } while (g.measureText(caption).width > W - M * 2.4 && size > 40);
    g.save();
    g.translate(W / 2, M + PW + (H - M - PW) / 2 - 6); g.rotate(-0.012);
    g.globalAlpha = 0.9; g.fillText(caption, 0, 0);
    g.restore();
  }
  g.restore();
  return c;
}

export function createBooth({ props, onShot }) {
  const panel = $('#booth'), stage = $('#print-stage'), list = $('#booth-photos');
  const card = $('#polaroid'), photoCanvas = $('#polaroid-photo'), capEl = $('#polaroid-caption'), capInput = $('#caption-input');
  const status = $('#print-status'), flash = $('#flash');
  const cam = props.camera;
  const pg = photoCanvas.getContext('2d');

  const choices = CONFIG.photos.map((p, i) => ({ ...p, index: i, image: null, custom: false }));
  let selected = 0, busy = false, shown = null, customURL = null;

  function addChoice(ch, pos) {
    const btn = el('button', { class: 'thumb', role: 'radio', 'aria-checked': 'false', type: 'button', title: ch.caption || 'Photo', 'aria-label': ch.alt || ch.caption || 'Photo' });
    const img = ch.custom ? Object.assign(new Image(), { src: ch.src, alt: '' }) : TX.photoImg(ch, ch.index, { size: 320 });
    btn.append(img);
    btn.addEventListener('click', () => select(choices.indexOf(ch)));
    ch.button = btn;
    if (pos === 'first') list.prepend(btn); else list.append(btn);
  }
  choices.forEach((ch) => addChoice(ch));

  function select(i) {
    selected = i;
    choices.forEach((ch, k) => { ch.button.setAttribute('aria-checked', k === i ? 'true' : 'false'); ch.button.tabIndex = k === i ? 0 : -1; });
    audio.play('soft');
  }
  select(0);
  list.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    select((selected + d + choices.length) % choices.length);
    choices[selected].button.focus();
  });

  $('#booth-file').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (customURL) URL.revokeObjectURL(customURL);
    customURL = URL.createObjectURL(file);                                // stays in this tab; never uploaded
    const old = choices.findIndex((c) => c.custom);
    if (old >= 0) { choices[old].button.remove(); choices.splice(old, 1); }
    const ch = { id: 'custom', src: customURL, caption: '', alt: 'Your photo', index: 0, custom: true };
    choices.unshift(ch); addChoice(ch, 'first');
    select(0);
  });

  async function shoot() {
    if (busy) return;
    busy = true;
    const ch = choices[selected];
    const calm = motion.reduced;
    const { image } = await TX.loadDrawable(ch.src, ch.index, 1080);
    shown = { image, caption: ch.caption || '' };
    $('#booth-shoot').disabled = true;

    // the physical press
    const rest = cam.shutterRest;
    tween({ duration: 0.09, easing: ease.out, update: (k) => { cam.shutter.position.z = rest - 0.016 * k; } })
      .then(() => tween({ duration: 0.22, easing: ease.outBack, update: (k) => { cam.shutter.position.z = rest - 0.016 * (1 - k); } }));
    audio.play('shutter');
    await wait(0.08);

    // flash
    flash.style.transition = 'none'; flash.style.opacity = calm ? 0.3 : 0.92;
    cam.flashLight.intensity = 60; cam.flashMat.emissiveIntensity = 9;
    requestAnimationFrame(() => { flash.style.transition = `opacity ${calm ? 0.5 : 0.9}s ease-out`; flash.style.opacity = 0; });
    tween({ duration: 0.7, easing: ease.out, update: (k) => { cam.flashLight.intensity = 60 * (1 - k); cam.flashMat.emissiveIntensity = 0.12 + 9 * (1 - k); } });
    await wait(0.35);

    // the print rises out of the camera
    cam.paintPrint(image);
    cam.print.visible = true;
    audio.play('print');
    await tween({ duration: calm ? 0.2 : 1.5, easing: ease.linear, update: (k) => { cam.print.position.y = 0.04 + 0.36 * k + (calm ? 0 : Math.sin(k * 50) * 0.0012); } });
    await wait(0.25);

    showStage();
    session.publish('photo:taken', { photo: ch.id });
    onShot && onShot(ch);
    busy = false;
  }

  function showStage() {
    pg.clearRect(0, 0, 720, 720);
    drawCover(pg, shown.image, 0, 0, 720, 720);
    capInput.value = shown.caption; capEl.textContent = shown.caption; fitCaption();
    status.textContent = 'Developing…';
    card.classList.remove('developed'); card.classList.add('fresh');
    panel.classList.remove('show');
    stage.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => { stage.classList.add('show'); card.classList.remove('fresh'); card.classList.add('developed'); }));
    setTimeout(() => { if (!stage.hidden) status.textContent = 'Developed. Add a caption, then keep it.'; }, motion.reduced ? 900 : 6200);
    setTimeout(() => capInput.focus({ preventScroll: true }), 500);
  }

  function hideStage() {
    stage.classList.remove('show');
    setTimeout(() => { stage.hidden = true; }, 350);
    cam.print.visible = false; cam.print.position.y = 0.04;
    $('#booth-shoot').disabled = false;
  }

  const fitCaption = () => { const n = capEl.textContent.length; capEl.style.fontSize = n > 20 ? `${Math.max(0.52, 20 / n).toFixed(3)}em` : ''; };
  capInput.addEventListener('input', () => { capEl.textContent = capInput.value; if (shown) shown.caption = capInput.value; fitCaption(); });

  async function download() {
    if (!shown) return;
    const btn = $('#download');
    btn.disabled = true;
    try {
      const canvas = await renderPolaroid(shown.image, capInput.value.trim());
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) throw new Error('empty image');
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: `our-polaroid-${new Date().toISOString().slice(0, 10)}.png` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      status.textContent = 'Saved to your downloads.';
    } catch (e) {
      console.error(e);
      status.textContent = "That couldn't be saved. Try another photo.";
    }
    btn.disabled = false;
  }

  $('#booth-shoot').addEventListener('click', shoot);
  $('#download').addEventListener('click', download);
  $('#again').addEventListener('click', () => { hideStage(); panel.classList.add('show'); $('#booth-shoot').focus({ preventScroll: true }); });

  // tactile tilt
  const wrap = stage.querySelector('.polaroid-wrap');
  wrap.addEventListener('pointermove', (e) => {
    if (motion.reduced) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`);
    card.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`);
    card.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`);
  });
  wrap.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });

  return {
    shoot,
    get stageOpen() { return !stage.hidden; },
    enter() { panel.hidden = false; requestAnimationFrame(() => panel.classList.add('show')); },
    exit() { hideStage(); panel.classList.remove('show'); setTimeout(() => { panel.hidden = true; }, 350); },
    /* for the no-WebGL fallback: there is no camera to press, so go straight to the print */
    _debug: { get shown() { return shown; } },
  };
}
