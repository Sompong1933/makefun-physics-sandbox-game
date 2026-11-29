// Timberfall Yard — rendering: everything is drawn on one canvas with plain
// 2D shapes, so the game needs no image files. Materials get wood grain, stone
// speckle and metal shine; hard impacts leave dust; the flag zone glows.
import { CANVAS_WIDTH, CANVAS_HEIGHT, GROUND_Y, MATERIALS, FLAG, TOPPLE_LEDGE } from './config.js';

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#7ec3e8');
  sky.addColorStop(0.6, '#bfe3f2');
  sky.addColorStop(1, '#eef6d8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y);
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 260 + time * (6 + i * 2)) % (CANVAS_WIDTH + 240)) - 120;
    const cy = 60 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 38, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 36, cy + 7, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8fbf7f';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, GROUND_Y - 110, 480, GROUND_Y);
  ctx.quadraticCurveTo(760, GROUND_Y - 150, 1040, GROUND_Y);
  ctx.quadraticCurveTo(1180, GROUND_Y - 70, CANVAS_WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7aa96d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(320, GROUND_Y - 70, 640, GROUND_Y);
  ctx.quadraticCurveTo(980, GROUND_Y - 90, CANVAS_WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx) {
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
  ctx.fillStyle = '#7fae5a';
  ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, 16);
  ctx.fillStyle = '#6b9a4c';
  for (let x = 0; x < CANVAS_WIDTH; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 16);
    ctx.lineTo(x + 8, GROUND_Y + 4);
    ctx.lineTo(x + 16, GROUND_Y + 16);
    ctx.closePath();
    ctx.fill();
  }
  // Yard fence posts along the back.
  ctx.fillStyle = '#8a5c28';
  for (let x = 40; x < CANVAS_WIDTH; x += 120) {
    ctx.fillRect(x, GROUND_Y - 26, 10, 26);
  }
  ctx.fillStyle = '#a4713a';
  ctx.fillRect(0, GROUND_Y - 22, CANVAS_WIDTH, 6);
}

function drawFlag(ctx, world, time) {
  const poleX = FLAG.x;
  ctx.strokeStyle = '#5b4636';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(poleX, GROUND_Y - 14);
  ctx.lineTo(poleX, FLAG.poleTopY);
  ctx.stroke();
  // Glowing target zone.
  const pulse = 0.25 + 0.12 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 217, 74, ${world.flagReached ? 0.45 : pulse})`;
  ctx.fillRect(poleX - FLAG.zoneHalfWidth, FLAG.zoneTop, FLAG.zoneHalfWidth * 2, FLAG.zoneBottom - FLAG.zoneTop);
  ctx.strokeStyle = 'rgba(180, 130, 20, 0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(poleX - FLAG.zoneHalfWidth, FLAG.zoneTop, FLAG.zoneHalfWidth * 2, FLAG.zoneBottom - FLAG.zoneTop);
  ctx.setLineDash([]);
  // The flag itself, waving.
  const wave = Math.sin(time * 5) * 6;
  ctx.fillStyle = world.flagReached ? '#37b24d' : '#e03131';
  ctx.beginPath();
  ctx.moveTo(poleX, FLAG.poleTopY);
  ctx.lineTo(poleX + 72, FLAG.poleTopY + 10 + wave);
  ctx.lineTo(poleX, FLAG.poleTopY + 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', poleX, FLAG.zoneTop - 12);
}

function drawLedge(ctx, world) {
  if (world.mode !== 'topple') return;
  ctx.fillStyle = MATERIALS.stone.fill;
  ctx.fillRect(
    TOPPLE_LEDGE.x - TOPPLE_LEDGE.w / 2,
    TOPPLE_LEDGE.y,
    TOPPLE_LEDGE.w,
    TOPPLE_LEDGE.h,
  );
  ctx.fillStyle = MATERIALS.stone.fillDark;
  ctx.fillRect(
    TOPPLE_LEDGE.x - TOPPLE_LEDGE.w / 2,
    TOPPLE_LEDGE.y + TOPPLE_LEDGE.h - 6,
    TOPPLE_LEDGE.w,
    6,
  );
  ctx.fillStyle = '#3d2f1d';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KNOCK THEM OFF', TOPPLE_LEDGE.x, TOPPLE_LEDGE.y + 44);
}

function drawWoodGrain(ctx, body, mat) {
  ctx.strokeStyle = mat.grain;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.55;
  const seed = body.seed * 100;
  for (let i = -1; i <= 1; i++) {
    const y = (i * body.h) / 4;
    ctx.beginPath();
    ctx.moveTo(-body.w / 2 + 6, y + Math.sin(seed + i) * 2);
    ctx.bezierCurveTo(
      -body.w / 6, y + 4 + Math.sin(seed + i * 2) * 2,
      body.w / 6, y - 4,
      body.w / 2 - 6, y + Math.sin(seed - i) * 2,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSpeckles(ctx, body, mat) {
  ctx.fillStyle = mat.grain;
  const seed = body.seed * 1000;
  const n = body.shape === 'circle' ? 7 : 9;
  for (let i = 0; i < n; i++) {
    const a = seed + i * 2.399;
    const rx = Math.cos(a) * (body.shape === 'circle' ? body.r * 0.6 : body.w * 0.36);
    const ry = Math.sin(a * 1.3) * (body.shape === 'circle' ? body.r * 0.6 : body.h * 0.32);
    ctx.beginPath();
    ctx.arc(rx, ry, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBody(ctx, body) {
  const mat = MATERIALS[body.material] ?? MATERIALS.wood;
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    const grad = ctx.createRadialGradient(-body.r * 0.35, -body.r * 0.35, body.r * 0.1, 0, 0, body.r);
    grad.addColorStop(0, mat.fill);
    grad.addColorStop(1, mat.fillDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = mat.edge;
    ctx.stroke();
    if (body.material === 'boulder' || body.material === 'stone') {
      drawSpeckles(ctx, body, mat);
    } else {
      // Spokes / shine mark so rolling reads as motion.
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(body.r * 0.8, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-body.r * 0.5, body.r * 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-body.r * 0.5, -body.r * 0.6);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(-body.r * 0.35, -body.r * 0.4, body.r * 0.3, body.r * 0.18, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = mat.fill;
    roundedRectPath(ctx, -body.w / 2, -body.h / 2, body.w, body.h, 5);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = mat.edge;
    ctx.stroke();
    if (body.material === 'wood') drawWoodGrain(ctx, body, mat);
    else if (body.material === 'stone' || body.material === 'boulder') drawSpeckles(ctx, body, mat);
    else {
      // Metal: a rivet at each corner and a centre shine line.
      ctx.fillStyle = mat.grain;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.arc(sx * (body.w / 2 - 8), sy * (body.h / 2 - 8), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(-body.w / 2 + 3, -body.h / 2 + 3, body.w - 6, 6);
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, input, world) {
  if (!input.ghost || world.paused) return;
  const part = input.ghost.part;
  const mat = MATERIALS[part.material];
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(input.ghost.x, input.ghost.y);
  ctx.fillStyle = mat.fill;
  ctx.strokeStyle = mat.edge;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (part.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, part.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    roundedRectPath(ctx, -part.w / 2, -part.h / 2, part.w, part.h, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawBanner(ctx, world) {
  const active = world.time < world.messageUntil && world.message;
  const result =
    (world.mode === 'flag' && world.flagReached) ||
    (world.mode === 'topple' && world.toppleWon);
  if (!active && !result) return;
  let text = world.message;
  let sub = '';
  if (world.mode === 'flag' && world.flagReached) {
    text = '🏁 FLAG REACHED!';
    sub = `Tower touched the flag with ${world.flagPartsUsed} parts — build taller with fewer!`;
  } else if (world.mode === 'topple' && world.toppleWon) {
    text = '💥 LEDGE CLEARED!';
    sub = `All ${world.toppleTotal} crates knocked off in ${world.bouldersLaunched} boulder${world.bouldersLaunched === 1 ? '' : 's'}.`;
  }
  ctx.save();
  ctx.textAlign = 'center';
  const width = Math.min(760, CANVAS_WIDTH - 120);
  const x = (CANVAS_WIDTH - width) / 2;
  const y = 76;
  const height = sub ? 74 : 52;
  ctx.fillStyle = result ? 'rgba(20, 60, 30, 0.92)' : 'rgba(30, 30, 30, 0.85)';
  roundedRectPath(ctx, x, y, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = result ? '#ffd94a' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(text, CANVAS_WIDTH / 2, y + 30);
  if (sub) {
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(sub, CANVAS_WIDTH / 2, y + 56);
  }
  ctx.restore();
}

function drawHeightMeter(ctx, world) {
  const x = 24;
  const y = 150;
  const height = 300;
  ctx.save();
  ctx.fillStyle = 'rgba(20, 30, 20, 0.75)';
  roundedRectPath(ctx, x, y, 64, height + 46, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HEIGHT', x + 32, y + 18);
  // Scale ticks every metre.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  for (let m = 0; m <= 5; m++) {
    const ty = y + 30 + height - (m / 5) * height;
    ctx.beginPath();
    ctx.moveTo(x + 10, ty);
    ctx.lineTo(x + 54, ty);
    ctx.stroke();
    ctx.fillStyle = '#cfe8c0';
    ctx.fillText(`${m}m`, x + 32, ty - 4);
  }
  const fillH = Math.min(1, world.bestHeight / 5) * height;
  const grad = ctx.createLinearGradient(0, y + 30 + height, 0, y + 30);
  grad.addColorStop(0, '#37b24d');
  grad.addColorStop(1, '#ffd94a');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 14, y + 30 + height - fillH, 36, fillH);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`${world.bestHeight.toFixed(1)}m`, x + 32, y + height + 38);
  ctx.restore();
}

export function renderWorld(ctx, world, input) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawSky(ctx, world.time);
  drawGround(ctx);
  drawLedge(ctx, world);
  if (world.mode === 'flag') drawFlag(ctx, world, world.time);
  for (const body of world.bodies) drawBody(ctx, body);
  drawParticles(ctx, world);
  drawGhost(ctx, input, world);
  drawHeightMeter(ctx, world);
  drawBanner(ctx, world);
  if (world.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⏸ PAUSED', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 10);
    ctx.font = '18px sans-serif';
    ctx.fillText('Press Space to resume', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 28);
  }
}
