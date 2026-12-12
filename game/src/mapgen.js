// mapgen.js — the dive chart: 13 rooms in 8 depth layers, branching
// down to the boss on the seabed. Forge and vent rooms sit on the chart
// where a greedy diver must choose between power now and hull later.

export const ROOM_TYPES = {
  combat: { icon: '⚔', label: 'COMBAT', color: '#ff7a4d' },
  elite: { icon: '☠', label: 'ELITE', color: '#ff4d6d' },
  forge: { icon: '⚙', label: 'FORGE', color: '#e8b64c' },
  vent: { icon: '♨', label: 'VENT', color: '#4dd8c2' },
  event: { icon: '?', label: 'SIGNAL', color: '#7ac7ff' },
  boss: { icon: '👁', label: 'BOSS', color: '#ff3355' },
};

// Fixed skeleton (13 rooms), seeded horizontal jitter and wiring.
const LAYERS = [
  ['combat'],
  ['combat', 'forge'],
  ['event', 'combat'],
  ['elite', 'vent'],
  ['combat', 'forge'],
  ['combat', 'elite'],
  ['vent'],
  ['boss'],
];

export const depthOfLayer = (layer) => 400 + layer * 400;

export function generateMap(rng) {
  const nodes = [];
  LAYERS.forEach((types, layer) => {
    types.forEach((type, i) => {
      const spread = types.length === 1 ? 0.5 : 0.3 + i * 0.4;
      nodes.push({
        id: nodes.length, type, layer,
        depth: depthOfLayer(layer),
        x: spread + (rng.next() - 0.5) * 0.08,
        y: layer / (LAYERS.length - 1),
        next: [], visited: false,
      });
    });
  });
  // Wire each room to one or two rooms below; every room below keeps at
  // least one rope up, so no branch is ever a dead end before the boss.
  for (let layer = 0; layer < LAYERS.length - 1; layer++) {
    const here = nodes.filter((n) => n.layer === layer);
    const below = nodes.filter((n) => n.layer === layer + 1);
    here.forEach((node, i) => {
      const nearest = below[Math.min(i, below.length - 1)];
      node.next.push(nearest.id);
      if (below.length > 1 && rng.chance(0.65)) {
        const other = below.find((b) => b.id !== nearest.id);
        if (other) node.next.push(other.id);
      }
    });
    below.forEach((node) => {
      if (!here.some((h) => h.next.includes(node.id))) {
        here[0].next.push(node.id);
      }
    });
  }
  return nodes;
}

export function reachableRooms(run) {
  if (run.pos === null) return run.map.filter((n) => n.layer === 0);
  const here = run.map[run.pos];
  return here.next.map((id) => run.map[id]);
}
