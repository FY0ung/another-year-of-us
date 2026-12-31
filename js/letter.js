// Chapter 06: the sealed envelope and the letter inside it.
import { CONFIG } from './config.js';
import { $, el, motion, session, store } from './util.js';
import { audio } from './audio.js';

const L = CONFIG.letter;
const STAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 12c1.600 9.500 6 14 20 20-14 6-18.400 10.500-20 20-1.600-9.500-6-14-20-20 14-6 18.400-10.500 20-20z"/></svg>';

export function createLetter({ onOpened, onClose }) {
  const overlay = $('#letter'), stage = $('#letter-stage');
  let envelope, paper, timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, motion.reduced ? Math.min(ms, 60) : ms));

  function build() {
    stage.innerHTML = '';
    timers.forEach(clearTimeout); timers = [];
    const seal = el('button', { class: 'seal', 'aria-label': 'Break the wax seal and open the letter', html: STAR });
    envelope = el('div', { class: 'envelope', 'data-state': 'sealed' }, [
      el('div', { class: 'env-back' }),
      el('div', { class: 'env-sheet' }, [el('span'), el('span'), el('span'), el('span')]),
      el('div', { class: 'env-front' }),
      el('div', { class: 'env-flap' }, [el('div', { class: 'flap-out' }), el('div', { class: 'flap-in' })]),
      el('span', { class: 'ribbon' }),
      seal,
    ]);
    const hint = el('p', { class: 'env-hint', text: 'Break the seal' });
    paper = el('article', { class: 'letter-paper', hidden: true, tabindex: '0', 'aria-label': 'The letter' }, [
      el('p', { class: 'greet', text: L.greeting }),
      ...L.paragraphs.map((t) => el('p', { text: t })),
      el('p', { class: 'signoff', text: L.signoff }),
      el('div', { class: 'rule', html: STAR }),
      el('p', { class: 'closing', text: L.closing }),
    ]);
    [...paper.children].forEach((c, i) => c.style.setProperty('--i', i));
    stage.append(el('div', { class: 'env-scene' }, [envelope, hint]), paper);
    seal.addEventListener('click', open);
  }

  function open() {
    if (envelope.dataset.state !== 'sealed') return;
    envelope.dataset.state = 'cracked';
    audio.play('seal');
    later(() => { envelope.dataset.state = 'flap'; audio.play('envelope'); }, 520);
    later(() => { envelope.dataset.state = 'rising'; }, 1500);
    later(() => {
      envelope.dataset.state = 'gone';
      paper.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => paper.classList.add('show')));
      store.state.letterOpened = true; store.save();
      session.publish('letter:opened', {});
      onOpened && onOpened();
    }, 2500);
    later(() => paper.focus({ preventScroll: true }), 3100);
  }

  $('#letter-close').addEventListener('click', () => onClose && onClose());

  return {
    open() {
      build();
      overlay.hidden = false;
      requestAnimationFrame(() => overlay.classList.add('show'));
      setTimeout(() => envelope.querySelector('.seal').focus({ preventScroll: true }), 450);
    },
    close() {
      overlay.classList.remove('show');
      timers.forEach(clearTimeout); timers = [];
      setTimeout(() => { overlay.hidden = true; }, 400);
    },
    get isOpen() { return !overlay.hidden; },
  };
}
