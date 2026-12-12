export const BIOMES = [
  {
    name: 'Frostvault', trait: 'Ice carries you', prop: 'ice', slide: true,
    palette: { floor: '#647f86', stone: '#93b8bd', edge: '#445c67', accent: '#9ffbff' },
  },
  {
    name: 'Emberdeep', trait: 'Faster burn, extra oil', prop: 'ember', burn: 1.5, extraOil: 3,
    palette: { floor: '#85615b', stone: '#c28370', edge: '#624039', accent: '#ff9975' },
  },
  {
    name: 'Mosswake', trait: 'Memory lingers brighter', prop: 'moss', memory: 0.78,
    palette: { floor: '#5f7d65', stone: '#9bb492', edge: '#425d49', accent: '#c9eb91' },
  },
  {
    name: 'Glassrift', trait: 'Extra warp pairs', prop: 'crystal', extraWarps: 2,
    palette: { floor: '#776487', stone: '#af9bc7', edge: '#4b3e68', accent: '#e0b5ff' },
  },
  {
    name: 'Duneworn', trait: 'More breakable walls', prop: 'sand', extraCracks: 5,
    palette: { floor: '#8b7659', stone: '#c6ad7b', edge: '#67513c', accent: '#ffca79' },
  },
  {
    name: 'The Abyss', trait: 'Darkest fog, double score', prop: 'abyss', memory: 0.42, multiplier: 2,
    palette: { floor: '#4c547c', stone: '#838db7', edge: '#303858', accent: '#b5c0ff' },
  },
];

export function isSlipperyCell(maze, cell) {
  return (cell * 17 + maze.seed) % 7 < 3;
}
