// combat.js — one fight inside the bathysphere: draw five, spend three
// energy, read the intents, end the turn and take what is coming.
// Pressure is the second health bar: above the limit the hull groans
// for 2 damage a turn, but a hot gauge adds +2 to every attack.

import { cardDef, cardNumbers } from './cards.js';
import { ENEMIES, ELITES, BOSS, spawnEnemy, rollIntent } from './enemies.js';

export function startCombat(run, roomType, layer) {
  let foes;
  if (roomType === 'boss') foes = [spawnEnemy(BOSS, layer, run.rng)];
  else if (roomType === 'elite') foes = [spawnEnemy(run.rng.pick(ELITES), layer, run.rng)];
  else {
    const count = layer === 0 ? 1 : run.rng.chance(0.55) ? 2 : 1;
    foes = Array.from({ length: count }, () => spawnEnemy(run.rng.pick(ENEMIES), layer, run.rng));
  }
  const combat = {
    foes, layer, roomType, turn: 1, energy: 3, maxEnergy: 3, block: 0,
    draw: run.rng.shuffle(run.deck), hand: [], discard: [], over: false,
    fx: [], banner: roomType === 'boss' ? 'THE KEELBREAKER' : roomType === 'elite' ? 'ELITE!' : '',
  };
  run.combat = combat;
  drawCards(run, 5);
  return combat;
}

export function drawCards(run, count) {
  const c = run.combat;
  for (let i = 0; i < count; i++) {
    if (c.draw.length === 0) {
      if (c.discard.length === 0) return;
      c.draw = run.rng.shuffle(c.discard);
      c.discard = [];
    }
    if (c.hand.length < 10) c.hand.push(c.draw.pop());
  }
}

export function incomingDamage(run) {
  return run.combat.foes
    .filter((f) => f.hp > 0 && f.intent.kind === 'attack')
    .reduce((sum, f) => sum + Math.max(0, Math.floor(f.intent.value * (f.weak > 0 ? 0.75 : 1))), 0);
}

function hurtFoe(run, foe, amount) {
  const boosted = foe.vuln > 0 ? Math.floor(amount * 1.5) : amount;
  const through = Math.max(0, boosted - foe.block);
  foe.block = Math.max(0, foe.block - boosted);
  foe.hp -= through;
  run.combat.fx.push({ kind: 'dmg', foe: foe.defId, text: `-${through}`, t: Date.now() });
  if (foe.hp <= 0 && !foe.counted) {
    foe.counted = true;
    run.kills += 1;
    run.salvage += foe.salvage;
    run.combat.fx.push({ kind: 'salvage', foe: foe.defId, text: `+${foe.salvage} ⚙`, t: Date.now() });
  }
  return through;
}

export function playCard(run, handIndex, foeIndex = -1) {
  const c = run.combat;
  if (!c || c.over) return { ok: false, why: 'no combat' };
  const card = c.hand[handIndex];
  if (!card) return { ok: false, why: 'no card' };
  const def = cardDef(card.id);
  if (def.cost > c.energy) return { ok: false, why: 'energy' };
  const living = c.foes.filter((f) => f.hp > 0);
  let foe = null;
  if (def.target) {
    foe = c.foes[foeIndex] && c.foes[foeIndex].hp > 0 ? c.foes[foeIndex] : living[0];
    if (!foe) return { ok: false, why: 'no target' };
  }
  const n = cardNumbers(card, run);
  c.energy -= def.cost;
  c.hand.splice(handIndex, 1);
  c.discard.push(card);
  if (def.dmg && foe) {
    const hits = def.hits || 1;
    for (let h = 0; h < hits && foe.hp > 0; h++) hurtFoe(run, foe, n.dmg);
  }
  if (n.block) c.block += n.block;
  if (def.vuln && foe) foe.vuln += def.vuln;
  if (def.weak && foe) foe.weak += def.weak;
  if (n.vent) run.pressure = Math.max(0, run.pressure - n.vent);
  if (def.pressure) run.pressure = Math.min(100, run.pressure + def.pressure);
  if (def.salvage) run.salvage += def.salvage;
  if (n.heal) run.hull = Math.min(run.maxHull, run.hull + n.heal);
  if (def.energy) c.energy += def.energy;
  if (def.draw) drawCards(run, def.draw);
  run.log.push(`Played ${def.name}.`);
  if (c.foes.every((f) => f.hp <= 0)) c.over = true;
  return { ok: true, def };
}

export function endTurn(run) {
  const c = run.combat;
  if (!c || c.over) return { ok: false };
  c.discard.push(...c.hand);
  c.hand = [];
  // The sea answers: each living foe does exactly what its intent said.
  for (const foe of c.foes) {
    if (foe.hp <= 0) continue;
    const { kind, value } = foe.intent;
    if (kind === 'attack') {
      const raw = Math.max(0, Math.floor(value * (foe.weak > 0 ? 0.75 : 1)));
      const through = Math.max(0, raw - c.block);
      c.block = Math.max(0, c.block - raw);
      run.hull -= through;
      c.fx.push({ kind: 'hurt', text: `-${through} HULL`, t: Date.now() });
    } else if (kind === 'defend') foe.block += value;
    else if (kind === 'buff') foe.strength += value;
    else if (kind === 'ink') run.pressure = Math.min(100, run.pressure + value);
    if (foe.vuln > 0) foe.vuln -= 1;
    if (foe.weak > 0) foe.weak -= 1;
    rollIntent(foe, c.layer);
  }
  if (run.hull <= 0) { run.hull = 0; c.over = true; return { ok: true, dead: true }; }
  // A gauge past the limit costs hull every turn until you vent.
  if (run.pressure > run.pressureLimit) {
    run.hull = Math.max(0, run.hull - 2);
    c.fx.push({ kind: 'hurt', text: 'HULL GROANS -2', t: Date.now() });
    if (run.hull <= 0) { c.over = true; return { ok: true, dead: true }; }
  }
  c.turn += 1;
  c.energy = c.maxEnergy;
  c.block = 0;
  drawCards(run, 5);
  return { ok: true };
}
