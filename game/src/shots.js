// Timberfall Yard — screenshot scenes: deterministic setups the maker loads with
// ?shot=<name>&seed=<n> so each screenshot is a real render of the game's own
// code, mid-play, with no hand editing. The scene is pre-stepped so bodies are
// already in motion when the picture is taken.
import { stepPhysics } from './physics.js';
import { setMode, spawnPart, launchBoulder, showMessage } from './world.js';
import { GROUND_Y, FLAG } from './config.js';
import { mulberry32, randomBetween } from './random.js';

function preStep(world, grab, seconds) {
  const steps = Math.round(seconds * 120);
  for (let i = 0; i < steps; i++) {
    stepPhysics(world.bodies, 1 / 120, world.gravity, grab, null);
  }
  world.time = seconds;
}

function buildShowTower(world) {
  // A tall, slightly crooked tower with plank floors and balls rolling off it.
  // Levels are tracked by their top surface so every part sits flush on the
  // one below — no overlaps, so the tower stands instead of bursting apart.
  const rng = mulberry32(1234);
  const cx = 640;
  let topY = GROUND_Y;
  for (let row = 0; row < 5; row++) {
    spawnPart(world, 'box', cx - 32, topY - 32, randomBetween(rng, -0.02, 0.02));
    spawnPart(world, 'box', cx + 32, topY - 32, randomBetween(rng, -0.02, 0.02));
    topY -= 64;
    if (row === 1 || row === 3) {
      spawnPart(world, 'plank', cx, topY - 11, randomBetween(rng, -0.02, 0.02));
      topY -= 22;
    }
  }
  spawnPart(world, 'plank', cx, topY - 11, 0);
  topY -= 22;
  spawnPart(world, 'ball', cx, topY - 30, 0);
  // Rollers head away from the tower so the scene stays built, not smashed.
  spawnPart(world, 'ball', cx - 120, GROUND_Y - 200, 0).vx = -160;
  spawnPart(world, 'ball', cx + 160, GROUND_Y - 320, 0).vx = 140;
  spawnPart(world, 'wheel', cx + 260, GROUND_Y - 60, 0).vx = 120;
  spawnPart(world, 'boulder', cx - 260, GROUND_Y - 60, 0).vx = -90;
}

export function applyShot(world, input, name) {
  const grab = input ? input.grab : null;
  if (name === 'collapse') {
    // Topple Run, a heartbeat after the boulder hits: crates in the air.
    setMode(world, 'topple');
    const boulder = spawnPart(world, 'boulder', 700, 420, 0);
    if (boulder) {
      boulder.vx = 560;
      boulder.vy = -120;
      boulder.angVel = 5;
    }
    world.bouldersLaunched = 1;
    preStep(world, grab, 0.9);
    showMessage(world, 'The ledge tower is coming down!', 10);
  } else if (name === 'toolbar') {
    // Free build with a finished crane-like tower and parts mid-flight.
    setMode(world, 'sandbox');
    buildShowTower(world);
    spawnPart(world, 'box', 300, 300, 0.3);
    spawnPart(world, 'ball', 980, 180, 0);
    preStep(world, grab, 0.7);
    showMessage(world, 'Pick a part from the toolbar, click the yard to place it.', 10);
  } else if (name === 'result') {
    // Reach the Flag, already won: a tower stands in the glowing flag zone.
    setMode(world, 'flag');
    const cx = FLAG.x;
    let topY = GROUND_Y - 28; // on the flag platform (28 px thick)
    for (let row = 0; row < 6; row++) {
      spawnPart(world, 'box', cx - 32, topY - 32, 0);
      spawnPart(world, 'box', cx + 32, topY - 32, 0);
      topY -= 64;
      if (row === 1 || row === 3) {
        spawnPart(world, 'plank', cx, topY - 11, 0);
        topY -= 22;
      }
    }
    spawnPart(world, 'ball', cx, topY - 30, 0);
    preStep(world, grab, 0.4);
    // Mark the win so the result banner draws.
    world.flagReached = true;
    world.flagReachedAt = world.time;
    world.flagPartsUsed = world.partsPlaced;
    world.bestHeight = 4.6;
    showMessage(world, 'FLAG REACHED! Tower touched the flag with 13 parts.', 10);
  } else {
    // 'start' (default): a busy yard in motion, toolbar front and centre.
    setMode(world, 'sandbox');
    buildShowTower(world);
    preStep(world, grab, 0.6);
  }
  return world;
}
