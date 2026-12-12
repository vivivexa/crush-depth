// enemies.js — 8 abyssal species, 2 elites and the thing at the bottom.
// Every foe telegraphs its next move as an intent (attack / defend /
// buff / ink) with the number printed large, so a turn is a plan, not a
// guess. Patterns are fixed rotations; the seed only picks the species.

export const ENEMIES = [
  { id: 'angler', name: 'Angler', hp: 26, salvage: 3, pattern: [['attack', 8], ['buff', 2], ['attack', 10]] },
  { id: 'gulper', name: 'Gulper Eel', hp: 34, salvage: 3, pattern: [['attack', 10], ['attack', 7], ['defend', 8]] },
  { id: 'viperfish', name: 'Viperfish', hp: 22, salvage: 2, pattern: [['attack', 7], ['attack', 9], ['attack', 6]] },
  { id: 'isopod', name: 'Giant Isopod', hp: 42, salvage: 4, pattern: [['defend', 10], ['attack', 9], ['attack', 11]] },
  { id: 'squid', name: 'Vampire Squid', hp: 28, salvage: 3, pattern: [['ink', 8], ['attack', 9], ['defend', 6]] },
  { id: 'hatchetfish', name: 'Hatchetfish', hp: 18, salvage: 2, pattern: [['attack', 5], ['buff', 2], ['attack', 8]] },
  { id: 'tripod', name: 'Tripod Walker', hp: 38, salvage: 4, pattern: [['attack', 11], ['defend', 8], ['attack', 9]] },
  { id: 'boneworm', name: 'Bone Worm', hp: 30, salvage: 3, pattern: [['attack', 6], ['ink', 10], ['attack', 10]] },
];

export const ELITES = [
  { id: 'colossal', name: 'Colossal Squid', hp: 64, salvage: 8, pattern: [['attack', 13], ['ink', 12], ['attack', 15], ['defend', 12]] },
  { id: 'crystal', name: 'Crystal Jelly', hp: 56, salvage: 8, pattern: [['buff', 3], ['attack', 12], ['defend', 14], ['attack', 14]] },
];

export const BOSS = {
  id: 'keelbreaker', name: 'THE KEELBREAKER', hp: 112, salvage: 20,
  pattern: [['attack', 14], ['defend', 14], ['buff', 3], ['attack', 18], ['ink', 14], ['attack', 16]],
};

const all = [...ENEMIES, ...ELITES, BOSS];
export const enemyDef = (id) => all.find((e) => e.id === id);

// Spawn one foe scaled by how deep the room sits: deeper water, thicker
// hides and heavier hits, paid for by your own depth bonus damage.
export function spawnEnemy(def, layer, rng) {
  const hp = def.hp + layer * 3 + rng.int(0, 4);
  const foe = {
    defId: def.id, name: def.name, hp, maxHp: hp, block: 0,
    vuln: 0, weak: 0, strength: 0, turn: rng.int(0, def.pattern.length - 1),
    salvage: def.salvage, intent: null,
  };
  rollIntent(foe, layer);
  return foe;
}

export function rollIntent(foe, layer) {
  const def = enemyDef(foe.defId);
  const [kind, base] = def.pattern[foe.turn % def.pattern.length];
  const scale = kind === 'attack' ? Math.floor(layer / 2) : 0;
  foe.intent = { kind, value: base + scale + (kind === 'attack' ? foe.strength : 0) };
  foe.turn += 1;
  return foe.intent;
}

export const INTENT_LABEL = {
  attack: (v) => `⚔ ${v}`,
  defend: (v) => `🛡 ${v}`,
  buff: (v) => `▲ +${v}`,
  ink: (v) => `💨 +${v}`,
};
