// Timberfall Yard — the world: what is in the yard, the three play modes, the
// goals and the score. Physics lives in physics.js; this file decides what the
// player is trying to do and whether they did it.
import { createBody, wakeBody } from './physics.js';
import {
  CANVAS_WIDTH,
  GROUND_Y,
  MAX_BODIES,
  MATERIALS,
  PARTS,
  FLAG,
  TOPPLE_LEDGE,
  MODES,
} from './config.js';
import { mulberry32, randomBetween } from './random.js';

export function createWorld() {
  return {
    bodies: [],
    particles: [],
    mode: 'sandbox',
    gravity: 980,
    paused: false,
    selectedPart: PARTS[0],
    partsPlaced: 0,
    bouldersLaunched: 0,
    flagReached: false,
    flagReachedAt: null,
    flagPartsUsed: 0,
    toppleKnocked: 0,
    toppleTotal: 0,
    toppleWon: false,
    bestHeight: 0,
    message: '',
    messageUntil: 0,
    time: 0,
    muted: false,
    seed: 7,
  };
}

export function spawnPart(world, partId, x, y, angle = 0) {
  const part = PARTS.find((p) => p.id === partId) ?? PARTS[0];
  const mat = MATERIALS[part.material];
  if (world.bodies.filter((b) => !b.isStatic).length >= MAX_BODIES) {
    showMessage(world, 'Yard is full — delete something first!');
    return null;
  }
  const body = createBody({
    shape: part.shape,
    x,
    y,
    angle,
    w: part.w,
    h: part.h,
    r: part.r,
    material: part.material,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    label: part.label,
    seed: Math.random(),
  });
  world.bodies.push(body);
  world.partsPlaced++;
  return body;
}

export function addStaticBox(world, x, y, w, h, material = 'stone', label = '') {
  const mat = MATERIALS[material];
  const body = createBody({
    shape: 'box',
    x,
    y,
    w,
    h,
    material,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    isStatic: true,
    label,
  });
  world.bodies.push(body);
  return body;
}

export function clearDynamicBodies(world) {
  world.bodies = world.bodies.filter((b) => b.isStatic);
  world.particles = [];
  world.partsPlaced = 0;
  world.flagReached = false;
  world.flagReachedAt = null;
  world.toppleKnocked = 0;
  world.toppleWon = false;
  world.bestHeight = 0;
  world.bouldersLaunched = 0;
}

export function showMessage(world, text, seconds = 3) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

// --- Mode setups -----------------------------------------------------------

export function setMode(world, mode) {
  world.mode = mode;
  world.bodies = [];
  world.particles = [];
  world.partsPlaced = 0;
  world.flagReached = false;
  world.flagReachedAt = null;
  world.toppleKnocked = 0;
  world.toppleWon = false;
  world.bestHeight = 0;
  world.bouldersLaunched = 0;
  if (mode === 'flag') {
    // The flag pole stands on a stone platform at the right edge.
    addStaticBox(world, FLAG.x, GROUND_Y - 14, 200, 28, 'stone', 'Flag platform');
    showMessage(world, 'Build a tower that touches the glowing flag zone!', 5);
  } else if (mode === 'topple') {
    // A ledge holds a tower of crates; knock them all off.
    addStaticBox(world, TOPPLE_LEDGE.x, TOPPLE_LEDGE.y + 12, TOPPLE_LEDGE.w, 24, 'stone', 'Ledge');
    buildToppleTower(world);
    showMessage(world, 'Launch boulders — knock every crate off the ledge!', 5);
  } else {
    buildStarterYard(world);
    showMessage(world, 'Free build! Place parts, drag them, stack them high.', 4);
  }
}

function buildStarterYard(world) {
  // A half-finished little yard so the scene looks built, not dumped.
  const rng = mulberry32(42);
  addStaticBox(world, 180, GROUND_Y - 20, 260, 40, 'stone', 'Step');
  spawnPart(world, 'box', 150, GROUND_Y - 80, 0);
  spawnPart(world, 'box', 214, GROUND_Y - 80, 0);
  spawnPart(world, 'plank', 182, GROUND_Y - 130, 0);
  spawnPart(world, 'ball', 320, GROUND_Y - 40, 0);
  spawnPart(world, 'wheel', 420, GROUND_Y - 50, 0);
  spawnPart(world, 'stone', 560, GROUND_Y - 40, randomBetween(rng, -0.1, 0.1));
  spawnPart(world, 'box', 560, GROUND_Y - 110, 0);
}

function buildToppleTower(world) {
  const rng = mulberry32(99);
  const baseY = TOPPLE_LEDGE.y - 12;
  let count = 0;
  for (let row = 0; row < 4; row++) {
    const y = baseY - 32 - row * 64;
    const n = 4 - row;
    for (let i = 0; i < n; i++) {
      const x = TOPPLE_LEDGE.x - ((n - 1) * 66) / 2 + i * 66;
      const body = spawnPart(world, 'box', x, y, randomBetween(rng, -0.05, 0.05));
      if (body) {
        body.toppleBlock = true;
        count++;
      }
    }
  }
  spawnPart(world, 'plank', TOPPLE_LEDGE.x, baseY - 32 - 4 * 64, 0.02);
  world.toppleTotal = count;
}

export function launchBoulder(world) {
  if (world.mode !== 'topple') return;
  const body = spawnPart(world, 'boulder', 120, 300, 0);
  if (!body) return;
  // Fast and flat, aimed at the second row's face so the hit is head-on:
  // the earlier arcs clipped a crate's top corner, and the corner's grip
  // ground the boulder to a stop before it reached the row.
  body.vx = 1050;
  body.vy = -130;
  body.angVel = 5;
  world.bouldersLaunched++;
  spawnBurst(world, 120, 300, '#d8c49a', 10);
}

// --- Particles (dust and sparks on hard impacts) ---------------------------

export function spawnBurst(world, x, y, color, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 60,
      life: 0.4 + Math.random() * 0.4,
      maxLife: 0.8,
      size: 2 + Math.random() * 4,
      color,
    });
  }
  if (world.particles.length > 300) world.particles.splice(0, world.particles.length - 300);
}

export function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.vx *= 0.98;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// --- Scoring ----------------------------------------------------------------

export function updateGoals(world, dt) {
  world.time += dt;
  // Tallest stack: highest dynamic body top, measured in metres (1 m = 100 px).
  let highest = GROUND_Y;
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const top = b.shape === 'circle' ? b.y - b.r : b.y - Math.hypot(b.w, b.h) / 2;
    if (top < highest) highest = top;
  }
  const heightMetres = Math.max(0, (GROUND_Y - highest) / 100);
  if (heightMetres > world.bestHeight) world.bestHeight = heightMetres;

  if (world.mode === 'flag' && !world.flagReached) {
    for (const b of world.bodies) {
      if (b.isStatic) continue;
      const top = b.shape === 'circle' ? b.y - b.r : b.y - Math.hypot(b.w, b.h) / 2;
      const inZone =
        b.x > FLAG.x - FLAG.zoneHalfWidth &&
        b.x < FLAG.x + FLAG.zoneHalfWidth &&
        top < FLAG.zoneBottom &&
        b.y > FLAG.zoneTop - 60;
      if (inZone) {
        world.flagReached = true;
        world.flagReachedAt = world.time;
        world.flagPartsUsed = world.partsPlaced;
        showMessage(
          world,
          `FLAG REACHED! Tower touched the flag with ${world.flagPartsUsed} parts.`,
          6,
        );
        spawnBurst(world, FLAG.x, FLAG.zoneTop + 40, '#ffd94a', 40);
        break;
      }
    }
  }

  if (world.mode === 'topple' && !world.toppleWon) {
    let knocked = 0;
    for (const b of world.bodies) {
      if (!b.toppleBlock) continue;
      const offLedge =
        b.y > TOPPLE_LEDGE.y + 80 || b.x < TOPPLE_LEDGE.x - TOPPLE_LEDGE.w / 2 - 40 || b.x > TOPPLE_LEDGE.x + TOPPLE_LEDGE.w / 2 + 40;
      if (offLedge) knocked++;
    }
    if (knocked !== world.toppleKnocked) {
      world.toppleKnocked = knocked;
      if (knocked > 0) showMessage(world, `${knocked} of ${world.toppleTotal} crates knocked off!`, 2);
    }
    if (world.toppleTotal > 0 && knocked >= world.toppleTotal) {
      world.toppleWon = true;
      showMessage(
        world,
        `LEDGE CLEARED in ${world.bouldersLaunched} boulder${world.bouldersLaunched === 1 ? '' : 's'}!`,
        6,
      );
      spawnBurst(world, TOPPLE_LEDGE.x, TOPPLE_LEDGE.y, '#ffd94a', 40);
    }
  }
}

export function findBodyAt(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy);
    const reach = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
    if (d < reach + 14 && d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best;
}

export function deleteBodyAt(world, x, y) {
  const body = findBodyAt(world, x, y);
  if (!body) return false;
  spawnBurst(world, body.x, body.y, '#c9a06a', 12);
  world.bodies = world.bodies.filter((b) => b !== body);
  return true;
}

export function wakeAll(world) {
  for (const b of world.bodies) wakeBody(b);
}

export function modeInfo(world) {
  return MODES[world.mode];
}

export { CANVAS_WIDTH, GROUND_Y };
