// Timberfall Yard — input: mouse grab and spawn, toolbar buttons, keyboard
// shortcuts, and the gravity slider. The canvas listens; this file translates
// a pointer into a game action and keeps the toolbar in sync with the world.
import { PARTS, GRAVITY_MIN, GRAVITY_MAX } from './config.js';
import { spawnPart, findBodyAt, deleteBodyAt, wakeAll } from './world.js';
import { wakeBody } from './physics.js';

export function createInput(world, canvas, ui) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    grab: null, // { body, x, y } spring constraint for physics.js
    erasing: false,
    ghost: null, // preview of the part about to be placed
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const p = canvasPoint(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    if (world.paused) return;
    if (input.erasing) {
      deleteBodyAt(world, p.x, p.y);
      return;
    }
    const body = findBodyAt(world, p.x, p.y);
    if (body) {
      // Grab and drag an existing part.
      wakeBody(body);
      input.grab = { body, x: p.x, y: p.y };
    } else {
      // Empty yard: place the selected part here.
      const placed = spawnPart(world, world.selectedPart.id, p.x, p.y, 0);
      if (placed) {
        wakeAll(world);
        input.grab = { body: placed, x: p.x, y: p.y };
      }
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (input.grab) {
      input.grab.x = p.x;
      input.grab.y = p.y;
    }
    input.ghost = input.grab ? null : { x: p.x, y: p.y, part: world.selectedPart };
  });

  function releasePointer() {
    input.mouse.down = false;
    input.grab = null;
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('pointerleave', () => {
    input.ghost = null;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const part = PARTS.find((p) => p.key === event.key);
    if (part) {
      selectPart(world, part, ui);
      return;
    }
    switch (event.key.toLowerCase()) {
      case ' ':
        event.preventDefault();
        togglePause(world, ui);
        break;
      case 'c':
        ui.clearButton?.click();
        break;
      case 'x':
        setErasing(input, !input.erasing, ui);
        break;
      case 'b':
        if (world.mode === 'topple') ui.launchButton?.click();
        break;
      case 'g':
        cycleGravity(world, ui);
        break;
    }
  });

  return input;
}

export function selectPart(world, part, ui) {
  world.selectedPart = part;
  if (ui.partButtons) {
    for (const button of ui.partButtons) {
      button.classList.toggle('active', button.dataset.part === part.id);
    }
  }
  if (ui.selectedLabel) ui.selectedLabel.textContent = part.label;
}

export function setErasing(input, erasing, ui) {
  input.erasing = erasing;
  if (ui.eraseButton) ui.eraseButton.classList.toggle('active', erasing);
  if (ui.eraseButton) ui.eraseButton.textContent = erasing ? 'Erasing… (X)' : 'Erase (X)';
}

export function togglePause(world, ui) {
  world.paused = !world.paused;
  if (ui.pauseButton) ui.pauseButton.textContent = world.paused ? '▶ Resume (Space)' : '⏸ Pause (Space)';
}

export function cycleGravity(world, ui) {
  const steps = [320, 980, 1600];
  const current = steps.reduce((best, s) => (Math.abs(s - world.gravity) < Math.abs(best - world.gravity) ? s : best), steps[1]);
  const next = steps[(steps.indexOf(current) + 1) % steps.length];
  setGravity(world, next, ui);
}

export function setGravity(world, value, ui) {
  world.gravity = Math.max(GRAVITY_MIN, Math.min(GRAVITY_MAX, value));
  if (ui.gravitySlider) ui.gravitySlider.value = String(world.gravity);
  if (ui.gravityLabel) ui.gravityLabel.textContent = `${Math.round(world.gravity)} px/s²`;
  wakeAll(world);
}
