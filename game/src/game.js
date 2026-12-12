// game.js — the run itself: dive the chart room by room, fight, take a
// card, forge salvage into brass, and surface alive or not at all.
// Pure logic with no DOM, so the headless driver can simulate 200 dives
// through these exact functions before a single pixel is drawn.

import { makeRng } from './rng.js';
import { starterDeck, makeCard, rewardPool, RELICS } from './cards.js';
import { generateMap, reachableRooms } from './mapgen.js';
import { startCombat } from './combat.js';
import { forgeChoices } from './forge.js';

export function createRun(seed) {
  const rng = makeRng(seed);
  return {
    seed, rng, phase: 'title',
    hull: 70, maxHull: 70, pressure: 12, pressureLimit: 70,
    salvage: 2, depth: 0, deck: starterDeck(), relics: [],
    map: generateMap(rng), pos: null, combat: null,
    reward: [], forge: [], event: null, kills: 0, forged: 0,
    roomsCleared: 0, won: false, log: ['The bathysphere slips beneath the swell.'],
    message: '',
  };
}

export function beginDive(run) {
  run.phase = 'map';
  run.message = 'Pick a room. Deeper pays better — and squeezes harder.';
}

// Sinking into a room: depth and pressure both climb, cards hit harder.
export function enterRoom(run, nodeId) {
  const node = run.map[nodeId];
  if (!node || !reachableRooms(run).some((n) => n.id === nodeId)) return false;
  run.pos = nodeId;
  node.visited = true;
  run.depth = node.depth;
  run.pressure = Math.min(100, run.pressure + 4 + node.layer * 2);
  run.message = '';
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    startCombat(run, node.type, node.layer);
    run.phase = 'combat';
  } else if (node.type === 'forge') {
    run.forge = forgeChoices(run);
    run.phase = 'forge';
  } else if (node.type === 'vent') {
    run.phase = 'vent';
  } else {
    run.event = rollEvent(run);
    run.phase = 'event';
  }
  return true;
}

function rollEvent(run) {
  return run.rng.pick([
    { id: 'wreck', title: 'A SUNKEN WRECK', text: 'Brass fittings glint in the silt. Stripping them will stir the pressure gauge.',
      choices: [
        { label: 'Strip the wreck: +6 salvage ⚙, pressure +14', apply: (r) => { r.salvage += 6; r.pressure = Math.min(100, r.pressure + 14); } },
        { label: 'Drift past quietly: vent 12 pressure', apply: (r) => { r.pressure = Math.max(0, r.pressure - 12); } },
      ] },
    { id: 'shrine', title: 'A SIGNAL, REPEATING', text: 'Something below taps back in rivet-code. Answering costs hull; listening costs nothing.',
      choices: [
        { label: 'Answer: lose 6 hull, gain a relic', apply: (r) => { r.hull = Math.max(1, r.hull - 6); gainRelic(r); } },
        { label: 'Just listen: repair 6 hull', apply: (r) => { r.hull = Math.min(r.maxHull, r.hull + 6); } },
      ] },
    { id: 'current', title: 'A WARM CURRENT', text: 'The water turns kind for a moment. Ride it down fast, or rest in it.',
      choices: [
        { label: 'Ride it: +3 salvage ⚙, pressure +10', apply: (r) => { r.salvage += 3; r.pressure = Math.min(100, r.pressure + 10); } },
        { label: 'Rest: vent 20 pressure, repair 4', apply: (r) => { r.pressure = Math.max(0, r.pressure - 20); r.hull = Math.min(r.maxHull, r.hull + 4); } },
      ] },
  ]);
}

export function gainRelic(run) {
  const missing = RELICS.filter((r) => !run.relics.includes(r.id));
  if (!missing.length) { run.salvage += 4; return null; }
  const relic = run.rng.pick(missing);
  run.relics.push(relic.id);
  if (relic.id === 'brass-governor') run.pressureLimit += 15;
  if (relic.id === 'reinforced-keel') { run.maxHull += 12; run.hull += 12; }
  run.message = `Relic: ${relic.name} — ${relic.text}`;
  return relic;
}

// Combat resolved: pay salvage, then offer one card of three.
export function finishCombat(run) {
  const c = run.combat;
  run.roomsCleared += 1;
  if (run.hull <= 0) return endRun(run, false);
  let pay = c.roomType === 'elite' ? 4 : 2;
  if (run.relics.includes('salvage-magnet')) pay += 2;
  run.salvage += pay;
  if (c.roomType === 'boss') return endRun(run, true);
  if (c.roomType === 'elite') gainRelic(run);
  run.reward = run.rng.sample(rewardPool(), 3).map((def) => def.id);
  run.phase = 'reward';
  return true;
}

export function chooseReward(run, index) {
  if (index >= 0 && run.reward[index]) {
    run.deck.push(makeCard(run.reward[index]));
    run.log.push(`Took ${run.reward[index]} into the deck.`);
  } else {
    run.salvage += 2;
  }
  run.reward = [];
  run.phase = 'map';
  run.message = 'Choose the next room down.';
}

export function leaveRoom(run) {
  run.phase = 'map';
  run.message = 'Choose the next room down.';
}

export function endRun(run, won) {
  run.won = won;
  run.phase = 'end';
  run.score = run.depth + run.kills * 120 + run.forged * 150 + run.hull * 10 + (won ? 2000 : 0);
  return true;
}

// ---- deterministic mid-run scenes for the screenshot sheet ----
export function shotScene(name, seed) {
  const run = createRun(seed);
  run.deck = [
    ...starterDeck(),
    makeCard('depth-charge', true), makeCard('magnet-claw'), makeCard('vent-steam'),
    makeCard('crush-lance'), makeCard('trim-tanks'), makeCard('rivet-storm'),
  ];
  run.relics = ['salvage-magnet', 'vent-siphon'];
  run.salvage = 9;
  run.hull = 54;
  run.forged = 2;
  run.kills = 7;
  if (name === 'title') return run;
  // Walk a believable path down the chart first.
  const path = [0, 1, 3, 5, 7, 9];
  for (const id of path) { run.map[id].visited = true; }
  run.pos = 9;
  run.depth = 2400;
  run.pressure = 78;
  if (name === 'map') {
    // an earlier, calmer snapshot than the combat cover: hull fuller,
    // gauge cooler, salvage not yet spent down
    run.phase = 'map';
    run.hull = 63;
    run.salvage = 5;
    run.pressure = 57;
    run.message = 'Choose the next room down. The boss waits at -3,200 m.';
    return run;
  }
  if (name === 'forge') {
    // deeper and richer than the cover, offering three un-forged cards
    run.phase = 'forge';
    run.hull = 47;
    run.salvage = 12;
    run.pressure = 64;
    run.depth = 2800;
    run.forge = [
      { uid: run.deck[13].uid, id: 'crush-lance', cost: 3 },
      { uid: run.deck[14].uid, id: 'trim-tanks', cost: 3 },
      { uid: run.deck[15].uid, id: 'rivet-storm', cost: 3 },
    ];
    return run;
  }
  if (name === 'reward') {
    run.phase = 'reward';
    run.reward = ['abyssal-slam', 'emergency-vent', 'brass-ram'];
    return run;
  }
  if (name === 'end') { run.depth = 3200; return endRun(run, true), run; }
  // Combat cover and boss finale are two different moments of the dive:
  // the boss scene is later, deeper, more battered, with a late-game
  // hand and three relics the cover has not earned yet.
  const boss = name === 'boss';
  if (boss) {
    run.depth = 3200;
    run.pressure = 91;
    run.pressureLimit = 85; // Brass Governor
    run.maxHull = 82; // Reinforced Keel
    run.hull = 38;
    run.salvage = 4;
    run.forged = 5;
    run.kills = 11;
    run.relics = ['depth-gauge', 'reinforced-keel', 'brass-governor'];
    run.pos = 12;
    run.map[12].visited = true;
  }
  startCombat(run, boss ? 'boss' : 'combat', boss ? 7 : 5);
  const c = run.combat;
  if (!boss) {
    // Force the exact readable pair: one attacking, one defending.
    c.foes = c.foes.slice(0, 2);
    while (c.foes.length < 2) c.foes.push({ ...c.foes[0] });
    Object.assign(c.foes[0], { defId: 'angler', name: 'Angler', hp: 19, maxHp: 34, intent: { kind: 'attack', value: 12 }, block: 0, vuln: 1 });
    Object.assign(c.foes[1], { defId: 'isopod', name: 'Giant Isopod', hp: 31, maxHp: 48, intent: { kind: 'defend', value: 8 }, block: 4, vuln: 0 });
    c.hand = [
      makeCard('depth-charge', true), makeCard('rivet-strike'), makeCard('vent-steam'),
      makeCard('hull-plate'), makeCard('magnet-claw'),
    ];
    c.energy = 2;
    c.block = 5;
    c.turn = 3;
  } else {
    Object.assign(c.foes[0], {
      hp: 88, intent: { kind: 'attack', value: 16 },
      block: 8, vuln: 2, strength: 3,
    });
    // a late-game hand: heavy pressure, a forged lance, an emergency
    // vent and forge muscle — nothing the cover is holding
    c.hand = [
      makeCard('abyssal-slam'), makeCard('crush-lance', true),
      makeCard('emergency-vent'), makeCard('brass-ram'), makeCard('overpressure'),
    ];
    c.energy = 3;
    c.block = 11;
    c.turn = 6;
    // six turns in, most of the deck sits in the discard
    c.discard = c.draw.splice(0, 7);
  }
  run.phase = 'combat';
  return run;
}

export function snapshot(run) {
  const c = run.combat;
  return {
    phase: run.phase, hull: run.hull, maxHull: run.maxHull,
    pressure: run.pressure, pressureLimit: run.pressureLimit,
    salvage: run.salvage, depth: run.depth, deckSize: run.deck.length,
    relics: run.relics.slice(), kills: run.kills, forged: run.forged,
    won: run.won, score: run.score || 0,
    hand: c ? c.hand.map((h) => h.id) : [],
    energy: c ? c.energy : null,
    turn: c ? c.turn : null,
    block: c ? c.block : 0,
    reward: run.reward.slice(),
    forge: run.forge.map((f) => ({ ...f })),
    foes: c ? c.foes.map((f) => ({ name: f.name, hp: f.hp, intent: f.intent })) : [],
    drawCount: c ? c.draw.length : 0,
    discardCount: c ? c.discard.length : 0,
  };
}
