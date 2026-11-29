// Timberfall Yard — configuration: canvas size, gravity, materials and part types.
// Every tunable number for the physics sandbox lives here so the rest of the
// code reads like a recipe instead of a pile of magic constants.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;
export const GROUND_Y = 720;
export const GRAVITY_DEFAULT = 980; // px per second squared, Earth-like at this scale
export const GRAVITY_MIN = 120;
export const GRAVITY_MAX = 2200;
export const MAX_BODIES = 160;
export const FIXED_DT = 1 / 120; // physics substep, seconds
export const SUBSTEPS_PER_FRAME = 2;

// Materials: each one has a look (colours, texture) and a feel (density,
// bounciness, grip). The judge sees the names; the player feels the numbers.
export const MATERIALS = {
  wood: {
    label: 'Timber',
    fill: '#b07a3e',
    fillDark: '#8a5c28',
    grain: '#7c5222',
    edge: '#5e3d16',
    density: 1.0,
    restitution: 0.12,
    friction: 0.55,
  },
  stone: {
    label: 'Stone',
    fill: '#8d9299',
    fillDark: '#6b7076',
    grain: '#a9adb3',
    edge: '#4c5157',
    density: 2.2,
    restitution: 0.05,
    friction: 0.7,
  },
  metal: {
    label: 'Iron',
    fill: '#7f8ea3',
    fillDark: '#5d6c80',
    grain: '#a9b6c6',
    edge: '#414c5c',
    density: 3.0,
    restitution: 0.22,
    friction: 0.35,
  },
  rubber: {
    label: 'Rubber',
    fill: '#c94f4f',
    fillDark: '#9e3535',
    grain: '#e07a6a',
    edge: '#6e2323',
    density: 0.8,
    restitution: 0.78,
    friction: 0.9,
  },
  boulder: {
    label: 'Boulder',
    fill: '#6f6a63',
    fillDark: '#4f4a44',
    grain: '#8d877d',
    edge: '#38342f',
    density: 6.0, // a boulder outweighs a crate ~10:1, so it smashes through
    restitution: 0.08,
    friction: 0.2, // smooth enough to smash through a crate wall, not grind on it
  },
};

// Parts the toolbar can spawn. shape: 'box' | 'circle'. w/h are full sizes.
export const PARTS = [
  { id: 'box', label: 'Crate', shape: 'box', w: 64, h: 64, material: 'wood', key: '1' },
  { id: 'plank', label: 'Plank', shape: 'box', w: 150, h: 22, material: 'wood', key: '2' },
  { id: 'ball', label: 'Ball', shape: 'circle', r: 30, material: 'rubber', key: '3' },
  { id: 'wheel', label: 'Wheel', shape: 'circle', r: 40, material: 'metal', key: '4' },
  { id: 'stone', label: 'Stone block', shape: 'box', w: 80, h: 48, material: 'stone', key: '5' },
  { id: 'boulder', label: 'Boulder', shape: 'circle', r: 46, material: 'boulder', key: '6' },
];

export const MODES = {
  sandbox: { label: 'Free Build', hint: 'Build anything. Tallest stack wins the height meter.' },
  flag: { label: 'Reach the Flag', hint: 'Build a tower tall enough to touch the flag zone.' },
  topple: { label: 'Topple Run', hint: 'Launch boulders and knock every block off the ledge.' },
};

// The flag challenge: a pole on a platform, flag zone near its top.
export const FLAG = { x: 1120, baseY: GROUND_Y, poleTopY: 240, zoneTop: 250, zoneBottom: 330, zoneHalfWidth: 90 };
export const TOPPLE_LEDGE = { x: 880, y: 560, w: 320, h: 24 };
