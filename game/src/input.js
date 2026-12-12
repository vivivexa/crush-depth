// input.js — mouse first (click a card, click a foe, click a room),
// keyboard always: 1–5 pick cards, E or Enter ends the turn, Esc
// cancels a targeted card, M mutes, R dives again from the end screen.

import { hits, W, H } from './render.js';

function toGameCoords(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

function topHit(x, y) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

export function attachInput(canvas, ui, dispatch) {
  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = toGameCoords(canvas, event);
    const hit = topHit(x, y);
    ui.hoverCard = hit && (hit.action === 'card' || hit.action === 'reward') ? hit.data : -1;
    canvas.style.cursor = hit ? 'pointer' : 'default';
  });
  canvas.addEventListener('click', (event) => {
    const { x, y } = toGameCoords(canvas, event);
    const hit = topHit(x, y);
    if (hit) dispatch(hit.action, hit.data);
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '9') dispatch('keycard', Number(key) - 1);
    else if (key === 'e' || key === 'enter') dispatch('keyconfirm', null);
    else if (key === 'escape') dispatch('cancel', null);
    else if (key === 'm') dispatch('mute', null);
    else if (key === 'r') dispatch('restartkey', null);
  });
}
