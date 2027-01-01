// Which way the walking keys point: W A S D, or the arrow keys. It only keeps track of what is held down; js/life.js does the walking.
// Keys are known by where they are on the keyboard, not by the letter on them, so they work while typing Thai is switched on.
const WAYS = { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] };
export const typing = (e) => !!e?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');

/* `ready()` says whether walking makes sense right now. Whatever is held is forgotten as soon as it does not. */
export function createWalkKeys(ready) {
  const held = new Set(), clear = () => held.clear();
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return clear();                   // a shortcut; and while Cmd is down a Mac never says that the other key was let go
    if (!WAYS[e.code] || e.isComposing || typing(e.target) || !ready()) return;
    e.preventDefault(); if (!e.repeat) held.add(e.code);                      // a key that was already down before counts again once it is pressed again
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', clear);
  window.addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  document.addEventListener('focusin', (e) => { if (typing(e.target)) clear(); });
  return {
    clear,
    /* { side, near }, each -1, 0 or 1: to the right, and towards the viewer. Null if nothing is held, or opposite keys cancel out. */
    way() {
      if (!held.size) return null; if (!ready()) { clear(); return null; }
      let side = 0, near = 0; for (const k of held) { side += WAYS[k][0]; near += WAYS[k][1]; }
      return side || near ? { side: Math.sign(side), near: Math.sign(near) } : null;
    },
  };
}
