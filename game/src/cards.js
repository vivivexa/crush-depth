// cards.js — the 25-card pool and 5 relics of THE CRUSH DEPTH.
// Three archetypes share one deck: PRESSURE cards hit harder while the
// hull gauge climbs, VENT cards bleed that pressure off, and FORGE cards
// pull salvage out of a fight so the forge room can rivet upgrades on.
// A forged (upgraded) card gains +3 damage, +3 block, +10 vent, +3 heal.

export const CARDS = [
  // --- riveted basics every dive starts with ---
  { id: 'rivet-strike', name: 'Rivet Strike', cost: 1, kind: 'attack', arch: 'basic', icon: '⚒', dmg: 6, target: true },
  { id: 'hull-plate', name: 'Hull Plate', cost: 1, kind: 'skill', arch: 'basic', icon: '🛡', block: 5 },
  // --- pressure archetype: depth is a weapon, until it is not ---
  { id: 'depth-charge', name: 'Depth Charge', cost: 2, kind: 'attack', arch: 'pressure', icon: '💥', dmg: 14, target: true },
  { id: 'crush-lance', name: 'Crush Lance', cost: 2, kind: 'attack', arch: 'pressure', icon: '🗡', dmg: 11, vuln: 2, target: true },
  { id: 'ballast-drop', name: 'Ballast Drop', cost: 1, kind: 'attack', arch: 'pressure', icon: '⬇', dmg: 8, pressure: 8, target: true },
  { id: 'abyssal-slam', name: 'Abyssal Slam', cost: 3, kind: 'attack', arch: 'pressure', icon: '🌊', dmg: 22, target: true },
  { id: 'overpressure', name: 'Overpressure', cost: 0, kind: 'skill', arch: 'pressure', icon: '🔥', pressure: 18, energy: 1, draw: 1 },
  { id: 'keel-strike', name: 'Keel Strike', cost: 1, kind: 'attack', arch: 'pressure', icon: '⚓', dmg: 7, surge: 5, target: true },
  { id: 'sonar-ping', name: 'Sonar Ping', cost: 0, kind: 'skill', arch: 'pressure', icon: '📡', vuln: 2, draw: 1, target: true },
  { id: 'harpoon', name: 'Harpoon', cost: 1, kind: 'attack', arch: 'pressure', icon: '🎯', dmg: 7, weak: 1, target: true },
  // --- vent archetype: let the sea back out, slowly ---
  { id: 'vent-steam', name: 'Vent Steam', cost: 1, kind: 'skill', arch: 'vent', icon: '♨', vent: 25, block: 4 },
  { id: 'blow-tanks', name: 'Blow Tanks', cost: 0, kind: 'skill', arch: 'vent', icon: '🫧', vent: 18 },
  { id: 'emergency-vent', name: 'Emergency Vent', cost: 2, kind: 'skill', arch: 'vent', icon: '🚨', vent: 45, heal: 4 },
  { id: 'cool-loop', name: 'Coolant Loop', cost: 1, kind: 'skill', arch: 'vent', icon: '❄', vent: 15, draw: 2 },
  { id: 'trim-tanks', name: 'Trim Tanks', cost: 1, kind: 'skill', arch: 'vent', icon: '⚖', block: 8, vent: 10 },
  // --- forge archetype: salvage is tomorrow's damage ---
  { id: 'scrap-shot', name: 'Scrap Shot', cost: 1, kind: 'attack', arch: 'forge', icon: '🔩', dmg: 5, salvage: 1, target: true },
  { id: 'magnet-claw', name: 'Magnet Claw', cost: 1, kind: 'attack', arch: 'forge', icon: '🧲', dmg: 6, salvage: 2, target: true },
  { id: 'rivet-storm', name: 'Rivet Storm', cost: 2, kind: 'attack', arch: 'forge', icon: '✦', dmg: 4, hits: 3, target: true },
  { id: 'salvage-net', name: 'Salvage Net', cost: 0, kind: 'skill', arch: 'forge', icon: '🕸', salvage: 1, draw: 1 },
  { id: 'brass-ram', name: 'Brass Ram', cost: 2, kind: 'attack', arch: 'forge', icon: '🐏', dmg: 12, block: 6, target: true },
  { id: 'forge-heart', name: 'Forge Heart', cost: 1, kind: 'skill', arch: 'forge', icon: '⚙', salvage: 3, block: 3 },
  // --- hull craft: stay alive long enough to matter ---
  { id: 'bulkhead', name: 'Bulkhead', cost: 2, kind: 'skill', arch: 'basic', icon: '🧱', block: 14 },
  { id: 'patch-kit', name: 'Patch Kit', cost: 1, kind: 'skill', arch: 'basic', icon: '🩹', heal: 5 },
  { id: 'counterweight', name: 'Counterweight', cost: 1, kind: 'skill', arch: 'basic', icon: '🏋', block: 6, draw: 1 },
  { id: 'floodlight', name: 'Floodlight', cost: 1, kind: 'skill', arch: 'basic', icon: '🔦', weak: 2, block: 3, target: true },
];

export const RELICS = [
  { id: 'brass-governor', name: 'Brass Governor', icon: '🎛', text: 'Pressure limit +15. The hull complains later.' },
  { id: 'salvage-magnet', name: 'Salvage Magnet', icon: '🧲', text: '+2 salvage after every fight.' },
  { id: 'reinforced-keel', name: 'Reinforced Keel', icon: '⚓', text: '+12 max hull, repaired at once.' },
  { id: 'vent-siphon', name: 'Vent Siphon', icon: '♨', text: 'Vent cards bleed 10 extra pressure.' },
  { id: 'depth-gauge', name: 'Depth Gauge', icon: '📏', text: '+1 depth bonus damage on every attack.' },
];

const byId = new Map(CARDS.map((c) => [c.id, c]));
export const cardDef = (id) => byId.get(id);
export const relicDef = (id) => RELICS.find((r) => r.id === id);

let uidCounter = 1;
export function makeCard(id, up = false) {
  return { uid: uidCounter++, id, up };
}

// The ten cards bolted into the bathysphere before the first descent.
export function starterDeck() {
  return [
    ...Array.from({ length: 5 }, () => makeCard('rivet-strike')),
    ...Array.from({ length: 4 }, () => makeCard('hull-plate')),
    makeCard('vent-steam'),
  ];
}

// Numbers a card actually deals right now: forging, depth and a hot
// pressure gauge all feed the same green figure printed on the card.
export function cardNumbers(card, run) {
  const def = cardDef(card.id);
  const depthBonus = Math.floor(run.depth / 800) + (run.relics.includes('depth-gauge') ? 1 : 0);
  const surge = def.surge && run.pressure >= 50 ? def.surge : 0;
  const hot = def.kind === 'attack' && run.pressure >= 50 ? 2 : 0;
  return {
    def,
    dmg: def.dmg ? def.dmg + (card.up ? 3 : 0) + depthBonus + surge + hot : 0,
    baseDmg: def.dmg ? def.dmg + (card.up ? 3 : 0) : 0,
    bonus: depthBonus + surge + hot,
    depthBonus,
    block: def.block ? def.block + (card.up ? 3 : 0) : 0,
    vent: def.vent ? def.vent + (card.up ? 10 : 0) + (run.relics.includes('vent-siphon') ? 10 : 0) : 0,
    heal: def.heal ? def.heal + (card.up ? 3 : 0) : 0,
  };
}

export function cardText(card, run) {
  const { def, dmg, block, vent, heal } = cardNumbers(card, run);
  const lines = [];
  if (def.dmg) lines.push(`Deal ${dmg}${def.hits ? ` × ${def.hits}` : ''} damage.`);
  if (block) lines.push(`Gain ${block} block.`);
  if (def.vuln) lines.push(`Apply ${def.vuln} vulnerable.`);
  if (def.weak) lines.push(`Apply ${def.weak} weak.`);
  if (vent) lines.push(`Vent ${vent} pressure.`);
  if (def.pressure) lines.push(`Pressure +${def.pressure}.`);
  if (def.surge) lines.push(run.pressure >= 50 ? 'Surge active: +5.' : 'At 50+ pressure: +5 damage.');
  if (def.salvage) lines.push(`Gain ${def.salvage} salvage ⚙.`);
  if (heal) lines.push(`Repair ${heal} hull.`);
  if (def.draw) lines.push(`Draw ${def.draw}.`);
  if (def.energy) lines.push(`Gain ${def.energy} energy.`);
  return lines;
}

// Reward pool: everything except the two basics you already own.
export const rewardPool = () => CARDS.filter((c) => c.id !== 'rivet-strike' && c.id !== 'hull-plate');
