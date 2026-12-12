// forge.js — salvage in, power out. A forge room offers three cards from
// your own deck to rivet a brass upgrade onto (3 salvage each), or the
// same salvage spent thickening the hull instead. One choice per visit.

export const FORGE_COST = 3;

export function forgeChoices(run) {
  const plain = run.deck.filter((c) => !c.up);
  const picks = run.rng.sample(plain, Math.min(3, plain.length));
  return picks.map((card) => ({ uid: card.uid, id: card.id, cost: FORGE_COST }));
}

export function applyForge(run, uid) {
  const card = run.deck.find((c) => c.uid === uid);
  if (!card || card.up || run.salvage < FORGE_COST) return false;
  run.salvage -= FORGE_COST;
  card.up = true;
  run.forged += 1;
  run.log.push(`Forged ${card.id} with salvage.`);
  return true;
}

// The other spend: a thicker hull raises the pressure limit and repairs.
export function reinforceHull(run) {
  if (run.salvage < FORGE_COST) return false;
  run.salvage -= FORGE_COST;
  run.pressureLimit += 10;
  run.maxHull += 6;
  run.hull = Math.min(run.maxHull, run.hull + 8);
  run.log.push('Hull reinforced at the forge.');
  return true;
}
