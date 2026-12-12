// main.js — boot and the action dispatcher: every click and key lands
// here, mutates the run through the logic modules, and lets render.js
// paint the result. Also stages the deterministic ?shot= scenes and
// exposes a small snapshot hook the headless driver tests against.

import { seedFromUrl } from './rng.js';
import { cardDef } from './cards.js';
import { playCard, endTurn } from './combat.js';
import { applyForge, reinforceHull } from './forge.js';
import {
  createRun, beginDive, enterRoom, finishCombat, chooseReward,
  leaveRoom, shotScene, snapshot,
} from './game.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('sea');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = seedFromUrl(location.search);
const shot = params.get('shot');
let run = shot ? shotScene(shot, seed) : createRun(seed);
const ui = { hoverCard: -1, selected: -1, muted: false };

function afterCombatAction() {
  ui.selected = -1;
  if (run.combat && run.combat.over) {
    const wasBoss = run.combat.roomType === 'boss';
    finishCombat(run);
    if (run.phase === 'end') (run.won ? sfx.win : sfx.lose)();
    else if (wasBoss) sfx.win();
  }
}

function tryPlayCard(index, foeIndex = -1) {
  const card = run.combat && run.combat.hand[index];
  if (!card) return;
  const def = cardDef(card.id);
  const living = run.combat.foes.filter((f) => f.hp > 0).length;
  if (def.target && foeIndex < 0 && living > 1) {
    ui.selected = ui.selected === index ? -1 : index;
    sfx.click();
    return;
  }
  const result = playCard(run, index, foeIndex);
  if (result.ok) {
    if (def.vent) sfx.vent();
    else if (def.dmg) sfx.hit();
    else if (def.block) sfx.block();
    else sfx.card();
    afterCombatAction();
  } else {
    sfx.click();
  }
}

function dispatch(action, data) {
  if (action === 'mute') { ui.muted = toggleMute(); return; }
  if (action === 'cancel') { ui.selected = -1; return; }
  if (action === 'restartkey') {
    if (run.phase === 'end') dispatch('restart', null);
    return;
  }
  if (action === 'keyconfirm') {
    if (run.phase === 'title') dispatch('start', null);
    else if (run.phase === 'combat') dispatch('endturn', null);
    else if (run.phase === 'end') dispatch('restart', null);
    return;
  }
  if (action === 'keycard') {
    if (run.phase === 'combat') tryPlayCard(data);
    else if (run.phase === 'reward' && run.reward[data]) dispatch('reward', data);
    return;
  }
  switch (action) {
    case 'start':
      beginDive(run);
      sfx.vent();
      break;
    case 'room':
      if (enterRoom(run, data)) sfx.click();
      break;
    case 'card':
      tryPlayCard(data);
      break;
    case 'foe':
      if (ui.selected >= 0) tryPlayCard(ui.selected, data);
      break;
    case 'endturn': {
      const hullBefore = run.hull;
      endTurn(run);
      if (run.hull < hullBefore) sfx.hurt();
      afterCombatAction();
      break;
    }
    case 'reward':
      chooseReward(run, data);
      sfx.card();
      break;
    case 'skip':
      chooseReward(run, -1);
      sfx.click();
      break;
    case 'forge':
      if (applyForge(run, data)) { sfx.forge(); leaveRoom(run); }
      break;
    case 'reinforce':
      if (reinforceHull(run)) { sfx.forge(); leaveRoom(run); }
      break;
    case 'leave':
      leaveRoom(run);
      sfx.click();
      break;
    case 'ventblow':
      run.pressure = Math.max(0, run.pressure - 40);
      run.hull = Math.min(run.maxHull, run.hull + 4);
      sfx.vent();
      leaveRoom(run);
      break;
    case 'ventstrip':
      run.salvage += 4;
      sfx.forge();
      leaveRoom(run);
      break;
    case 'event':
      run.event.choices[data].apply(run);
      sfx.click();
      leaveRoom(run);
      break;
    case 'restart':
      run = createRun(run.seed + 1);
      beginDive(run);
      ui.selected = -1;
      sfx.vent();
      break;
    default:
      break;
  }
  ui.muted = isMuted();
}

attachInput(canvas, ui, dispatch);

// Test hook: the driver reads snapshots and drives real actions.
window.__crush = {
  snapshot: () => snapshot(run),
  act: (action, data) => { dispatch(action, data); return snapshot(run); },
};

function frame(time) {
  render(ctx, run, ui, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
