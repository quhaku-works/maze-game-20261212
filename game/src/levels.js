import { BIOMES } from './biomes.js';

// 120 level definitions, laid out as six biomes with twenty rungs each.
export const LEVELS = BIOMES.flatMap((biome, biomeIndex) =>
  Array.from({ length: 20 }, (_, rung) => {
    const id = biomeIndex * 20 + rung + 1;
    return {
      id, biome, biomeIndex, rung,
      cols: 15 + Math.floor(rung * 8 / 19) * 2,
      rows: 11 + Math.floor((rung + 1) / 4) * 2,
      seed: (0x9e3779b9 ^ Math.imul(id, 0x1b873593)) >>> 0,
      algorithm: id % 2 ? 'backtracker' : 'prim',
      doors: 1 + Number(rung >= 9) + Number(rung >= 17),
      cracks: 2 + Math.floor(rung / 3) + (biome.extraCracks || 0),
      warps: Number(rung >= 7) + Number(rung >= 15) + (biome.extraWarps || 0),
      oil: 3 + Math.floor(rung / 5) + (biome.extraOil || 0),
      drain: (0.043 + rung * 0.0035 + biomeIndex * 0.002) * (biome.burn || 1),
    };
  }),
);

export function levelFor(id) {
  return LEVELS[id - 1] || LEVELS[0];
}

export function dailyLevel(date) {
  const seed = Number(date.replaceAll('-', ''));
  return { ...levelFor((seed % BIOMES.length) * 20 + 9 + seed % 10), seed };
}
