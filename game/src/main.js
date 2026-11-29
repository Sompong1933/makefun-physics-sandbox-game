// Timberfall Yard — the main loop: fixed-step physics, HUD wiring, and the
// boot sequence. Reads ?shot= for screenshot scenes, ?seed= for determinism.
import { CANVAS_WIDTH, CANVAS_HEIGHT, FIXED_DT, SUBSTEPS_PER_FRAME, PARTS, MODES, GRAVITY_MIN, GRAVITY_MAX } from './config.js';
import { createWorld, setMode, clearDynamicBodies, updateGoals, updateParticles, spawnBurst, launchBoulder, showMessage } from './world.js';
import { stepPhysics } from './physics.js';
import { createInput, selectPart, setErasing, togglePause, setGravity } from './input.js';
import { createAudio } from './audio.js';
import { renderWorld } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const world = createWorld();
const audio = createAudio();

const ui = {
  partButtons: [...document.querySelectorAll('[data-part]')],
  selectedLabel: document.getElementById('selected-part'),
  pauseButton: document.getElementById('pause-btn'),
  clearButton: document.getElementById('clear-btn'),
  eraseButton: document.getElementById('erase-btn'),
  launchButton: document.getElementById('launch-btn'),
  muteButton: document.getElementById('mute-btn'),
  gravitySlider: document.getElementById('gravity-slider'),
  gravityLabel: document.getElementById('gravity-label'),
  modeButtons: [...document.querySelectorAll('[data-mode]')],
  partsCount: document.getElementById('parts-count'),
  bodiesCount: document.getElementById('bodies-count'),
  heightValue: document.getElementById('height-value'),
  modeHint: document.getElementById('mode-hint'),
  scoreLine: document.getElementById('score-line'),
};

const input = createInput(world, canvas, ui);

function refreshModeButtons() {
  for (const button of ui.modeButtons) {
    button.classList.toggle('active', button.dataset.mode === world.mode);
  }
  if (ui.modeHint) ui.modeHint.textContent = MODES[world.mode].hint;
  if (ui.launchButton) ui.launchButton.style.display = world.mode === 'topple' ? '' : 'none';
}

function refreshHud() {
  if (ui.partsCount) ui.partsCount.textContent = String(world.partsPlaced);
  if (ui.bodiesCount) ui.bodiesCount.textContent = String(world.bodies.filter((b) => !b.isStatic).length);
  if (ui.heightValue) ui.heightValue.textContent = `${world.bestHeight.toFixed(1)} m`;
  let score = '';
  if (world.mode === 'flag') {
    score = world.flagReached
      ? `🏁 Flag reached with ${world.flagPartsUsed} parts`
      : 'Reach the glowing flag zone';
  } else if (world.mode === 'topple') {
    score = world.toppleWon
      ? `💥 Ledge cleared in ${world.bouldersLaunched} boulder${world.bouldersLaunched === 1 ? '' : 's'}`
      : `${world.toppleKnocked} / ${world.toppleTotal} crates knocked off`;
  } else {
    score = `Tallest stack: ${world.bestHeight.toFixed(1)} m`;
  }
  if (ui.scoreLine) ui.scoreLine.textContent = score;
  const status = `Timberfall Yard — ${MODES[world.mode].label}. ${score}. Parts placed: ${world.partsPlaced}.`;
  if (statusEl) statusEl.textContent = status;
}

// --- Toolbar wiring ---------------------------------------------------------
for (const button of ui.partButtons) {
  button.addEventListener('click', () => {
    const part = PARTS.find((p) => p.id === button.dataset.part);
    if (part) selectPart(world, part, ui);
    audio.unlock();
    audio.pop();
  });
}
for (const button of ui.modeButtons) {
  button.addEventListener('click', () => {
    setMode(world, button.dataset.mode);
    refreshModeButtons();
    refreshHud();
    audio.unlock();
    audio.pop();
  });
}
ui.pauseButton?.addEventListener('click', () => {
  togglePause(world, ui);
  audio.unlock();
});
ui.clearButton?.addEventListener('click', () => {
  clearDynamicBodies(world);
  if (world.mode !== 'sandbox') setMode(world, world.mode);
  refreshHud();
  audio.unlock();
  audio.pop();
});
ui.eraseButton?.addEventListener('click', () => {
  setErasing(input, !input.erasing, ui);
  audio.unlock();
});
ui.launchButton?.addEventListener('click', () => {
  launchBoulder(world);
  audio.unlock();
  audio.thud(500);
});
ui.muteButton?.addEventListener('click', () => {
  audio.muted = !audio.muted;
  world.muted = audio.muted;
  ui.muteButton.textContent = audio.muted ? '🔇 Muted' : '🔊 Sound';
});
ui.gravitySlider?.addEventListener('input', () => {
  setGravity(world, Number(ui.gravitySlider.value), ui);
});
canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });

// Impact sounds + dust, throttled so a collapse does not become noise.
let lastThudAt = 0;
function onImpact(x, y, strength) {
  const now = performance.now();
  if (strength > 260) {
    spawnBurst(world, x, y, '#d8c49a', Math.min(10, Math.round(strength / 120)));
  }
  if (now - lastThudAt > 90) {
    lastThudAt = now;
    audio.thud(strength);
  }
}

let lastWinSoundFor = '';
function maybeWinSound() {
  const key = world.flagReached ? 'flag' : world.toppleWon ? 'topple' : '';
  if (key && key !== lastWinSoundFor) {
    lastWinSoundFor = key;
    audio.win();
  } else if (!key) {
    lastWinSoundFor = '';
  }
}

// --- Boot -------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
selectPart(world, PARTS[0], ui);
setGravity(world, 980, ui);
if (shot) {
  applyShot(world, input, shot);
} else {
  setMode(world, 'sandbox');
}
refreshModeButtons();
refreshHud();

// --- Fixed-step loop --------------------------------------------------------
let lastTime = performance.now();
let accumulator = 0;
function frame(now) {
  const frameDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!world.paused) {
    accumulator += frameDt;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < SUBSTEPS_PER_FRAME * 4) {
      stepPhysics(world.bodies, FIXED_DT, world.gravity, input.grab, onImpact);
      accumulator -= FIXED_DT;
      steps++;
    }
    if (steps >= SUBSTEPS_PER_FRAME * 4) accumulator = 0;
    updateParticles(world, frameDt);
    updateGoals(world, frameDt);
    maybeWinSound();
  }
  renderWorld(ctx, world, input);
  refreshHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Keep the canvas crisp on any display size.
function fitCanvas() {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CANVAS_WIDTH * scale;
  canvas.height = CANVAS_HEIGHT * scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

export { world };
