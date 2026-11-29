// Timberfall Yard — the physics engine: a small, original 2D rigid-body solver.
// Bodies are circles or rotated rectangles. Each fixed step it integrates
// gravity, finds contacts (circle-circle, circle-box, box-box via SAT), and
// resolves them with normal + friction impulses and Baumgarte correction.
// No library: every line below is the game's own.
import { GROUND_Y, CANVAS_WIDTH } from './config.js';

let nextBodyId = 1;

export function createBody(opts) {
  const body = {
    id: nextBodyId++,
    shape: opts.shape, // 'box' | 'circle'
    x: opts.x,
    y: opts.y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angle: opts.angle ?? 0,
    angVel: opts.angVel ?? 0,
    w: opts.w ?? 0,
    h: opts.h ?? 0,
    r: opts.r ?? 0,
    material: opts.material,
    density: opts.density,
    restitution: opts.restitution,
    friction: opts.friction,
    isStatic: !!opts.isStatic,
    label: opts.label ?? '',
    // per-body texture seed so identical parts do not look cloned
    seed: opts.seed ?? Math.random(),
    sleeping: false,
    sleepTimer: 0,
  };
  if (body.shape === 'box') {
    body.mass = body.density * body.w * body.h / 1000;
    body.inertia = (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  } else {
    body.mass = body.density * Math.PI * body.r * body.r / 1000;
    body.inertia = 0.5 * body.mass * body.r * body.r;
  }
  if (body.isStatic) {
    body.mass = Infinity;
    body.inertia = Infinity;
  }
  body.invMass = body.isStatic ? 0 : 1 / body.mass;
  body.invInertia = body.isStatic ? 0 : 1 / body.inertia;
  return body;
}

export function bodyRadius(body) {
  return body.shape === 'circle' ? body.r : Math.hypot(body.w, body.h) / 2;
}

function boxVertices(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return corners.map(([lx, ly]) => ({
    x: body.x + lx * c - ly * s,
    y: body.y + lx * s + ly * c,
  }));
}

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectVertices(vertices, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of vertices) {
    const d = v.x * axis.x + v.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

// One contact: point, normal (from A to B), penetration depth.
function makeContact(px, py, nx, ny, depth) {
  return { px, py, nx, ny, depth };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return null;
  const nx = dx / dist;
  const ny = dy / dist;
  return makeContact(a.x + nx * a.r, a.y + ny * a.r, nx, ny, minDist - dist);
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const inside = lx >= -hw && lx <= hw && ly >= -hh && ly <= hh;
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (inside) {
    // Circle centre inside the box: push out along the shallowest axis.
    const pushX = hw - Math.abs(lx);
    const pushY = hh - Math.abs(ly);
    if (pushX < pushY) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      depth = pushX + circle.r;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
      depth = pushY + circle.r;
    }
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    const rnx = nx * wc - ny * ws;
    const rny = nx * ws + ny * wc;
    nx = rnx;
    ny = rny;
    px = circle.x;
    py = circle.y;
  } else {
    const ddx = lx - cx;
    const ddy = ly - cy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r) return null;
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    nx = (ddx * wc - ddy * ws) / dist;
    ny = (ddx * ws + ddy * wc) / dist;
    depth = circle.r - dist;
    px = box.x + (cx * wc - cy * ws);
    py = box.y + (cx * ws + cy * wc);
  }
  // Normal must point from circle to box.
  const toBoxX = box.x - circle.x;
  const toBoxY = box.y - circle.y;
  if (nx * toBoxX + ny * toBoxY < 0) {
    nx = -nx;
    ny = -ny;
  }
  return makeContact(px, py, nx, ny, depth);
}

function collideBoxBox(a, b) {
  const vertsA = boxVertices(a);
  const vertsB = boxVertices(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let minOverlap = Infinity;
  let bestAxis = null;
  let bestIndex = 0;
  for (let i = 0; i < axes.length; i++) {
    const axis = axes[i];
    const pa = projectVertices(vertsA, axis);
    const pb = projectVertices(vertsB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
      bestIndex = i;
    }
  }
  // Face the normal from A towards B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Two-point manifold: clip the incident face against the reference face so
  // a box resting flat gets two contacts (one per corner) instead of one
  // averaged point — that is what keeps a tall stack standing.
  const refIsA = bestIndex < 2;
  const ref = refIsA ? a : b;
  const inc = refIsA ? b : a;
  const n = { x: nx, y: ny };
  if (!refIsA) {
    n.x = -nx;
    n.y = -ny;
  }
  const refFace = faceTowards(ref, n);
  const incFace = faceTowards(inc, { x: -n.x, y: -n.y });
  const clipped = clipSegment(incFace, refFace, n);
  const contacts = [];
  for (const p of clipped) {
    const separation = (p.x - refFace[0].x) * n.x + (p.y - refFace[0].y) * n.y;
    if (separation <= 0.5) {
      contacts.push(makeContact(p.x, p.y, nx, ny, Math.max(0, -separation)));
    }
  }
  if (contacts.length === 0) {
    contacts.push(makeContact((a.x + b.x) / 2, (a.y + b.y) / 2, nx, ny, minOverlap));
  }
  return contacts;
}

// The face of a box most facing `dir`: two world-space vertices.
function faceTowards(body, dir) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const local = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  let best = null;
  let bestDot = -Infinity;
  for (const d of local) {
    const wx = d.x * c - d.y * s;
    const wy = d.x * s + d.y * c;
    const dot = wx * dir.x + wy * dir.y;
    if (dot > bestDot) {
      bestDot = dot;
      best = d;
    }
  }
  const hw = body.w / 2;
  const hh = body.h / 2;
  const corners = [];
  if (best.x !== 0) {
    const x = best.x * hw;
    corners.push({ x, y: -hh }, { x, y: hh });
  } else {
    const y = best.y * hh;
    corners.push({ x: -hw, y }, { x: hw, y });
  }
  return corners.map(({ x, y }) => ({
    x: body.x + x * c - y * s,
    y: body.y + x * s + y * c,
  }));
}

// Clip a 2-point segment against the reference face's side planes: keep the
// part of the incident face that lies over the reference face. The tangent
// runs from the reference face's first vertex to its second, so the kept
// interval is always [0, face length] — never inverted.
function clipSegment(segment, refFace, normal) {
  const refA = refFace[0];
  const refB = refFace[1];
  const dx = refB.x - refA.x;
  const dy = refB.y - refA.y;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  const along = (p) => (p.x - refA.x) * tx + (p.y - refA.y) * ty;
  let points = [...segment];
  const clip = (pts, keepAbove, edgeValue) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i];
      const prev = pts[(i + pts.length - 1) % pts.length];
      const curD = along(cur) - edgeValue;
      const prevD = along(prev) - edgeValue;
      const curIn = keepAbove ? curD >= 0 : curD <= 0;
      const prevIn = keepAbove ? prevD >= 0 : prevD <= 0;
      if (curIn) {
        if (!prevIn) {
          const t = prevD / (prevD - curD);
          out.push({ x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t });
        }
        out.push(cur);
      } else if (prevIn) {
        const t = prevD / (prevD - curD);
        out.push({ x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t });
      }
    }
    return out;
  };
  points = clip(points, true, 0);
  points = clip(points, false, len);
  return points;
}

export function findContact(a, b) {
  // Returns an array of contacts (usually one; two for a flat box-on-box face).
  if (a.shape === 'circle' && b.shape === 'circle') {
    const c = collideCircleCircle(a, b);
    return c ? [c] : [];
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const c = collideCircleBox(a, b);
    return c ? [c] : [];
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const c = collideCircleBox(b, a);
    if (!c) return [];
    return [makeContact(c.px, c.py, -c.nx, -c.ny, c.depth)];
  }
  return collideBoxBox(a, b) ?? [];
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.isStatic) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    x: body.vx - body.angVel * ry,
    y: body.vy + body.angVel * rx,
  };
}

function resolveContact(a, b, contact, onImpact) {
  const va = velocityAt(a, contact.px, contact.py);
  const vb = velocityAt(b, contact.px, contact.py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * contact.nx + rvy * contact.ny;
  if (vn > 0) return; // separating already
  const impactSpeed = -vn;
  // Restitution only for a real hit: a resting box must not bounce a little
  // on every step, or a tall stack jitters itself apart instead of sleeping.
  const restitution = impactSpeed > 60 ? Math.min(a.restitution, b.restitution) : 0;
  const raX = contact.px - a.x;
  const raY = contact.py - a.y;
  const rbX = contact.px - b.x;
  const rbY = contact.py - b.y;
  const raCrossN = raX * contact.ny - raY * contact.nx;
  const rbCrossN = rbX * contact.ny - rbY * contact.nx;
  const kn =
    a.invMass +
    b.invMass +
    a.invInertia * raCrossN * raCrossN +
    b.invInertia * rbCrossN * rbCrossN;
  if (kn === 0) return;
  const j = (-(1 + restitution) * vn) / kn;
  const ix = j * contact.nx;
  const iy = j * contact.ny;
  applyImpulse(a, -ix, -iy, contact.px, contact.py);
  applyImpulse(b, ix, iy, contact.px, contact.py);
  // Friction (Coulomb): oppose the tangential slip at the contact.
  const tx = -contact.ny;
  const ty = contact.nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const raCrossT = raX * ty - raY * tx;
  const rbCrossT = rbX * ty - rbY * tx;
  const kt =
    a.invMass +
    b.invMass +
    a.invInertia * raCrossT * raCrossT +
    b.invInertia * rbCrossT * rbCrossT;
  // Friction opposes the slip but only takes part of it per step: full
  // cancellation here turns every corner graze into a dead stop.
  let jt = (-vt / kt) * 0.4;
  jt = Math.max(-mu * j, Math.min(mu * j, jt));
  applyImpulse(a, -jt * tx, -jt * ty, contact.px, contact.py);
  applyImpulse(b, jt * tx, jt * ty, contact.px, contact.py);
  // Positional correction so stacks do not sink.
  const percent = 0.6;
  const slop = 0.5;
  const correction = (Math.max(contact.depth - slop, 0) / (a.invMass + b.invMass)) * percent;
  if (correction > 0) {
    a.x -= contact.nx * correction * a.invMass;
    a.y -= contact.ny * correction * a.invMass;
    b.x += contact.nx * correction * b.invMass;
    b.y += contact.ny * correction * b.invMass;
  }
  if (impactSpeed > 220 && onImpact) {
    onImpact(contact.px, contact.py, impactSpeed, a, b);
  }
  a.sleeping = false;
  b.sleeping = false;
  a.sleepTimer = 0;
  b.sleepTimer = 0;
}

function collideWithWalls(body, onImpact) {
  const floorY = GROUND_Y;
  if (body.shape === 'circle') {
    if (body.y + body.r > floorY) {
      const impact = body.vy;
      body.y = floorY - body.r;
      if (body.vy > 0) body.vy = -body.vy * body.restitution;
      if (Math.abs(body.vy) < 12) body.vy = 0;
      body.vx *= 1 - body.friction * 0.02;
      body.angVel *= 0.98;
      if (impact > 220 && onImpact) onImpact(body.x, floorY, impact, body, null);
    }
    if (body.x - body.r < 0) {
      body.x = body.r;
      body.vx = Math.abs(body.vx) * body.restitution;
    }
    if (body.x + body.r > CANVAS_WIDTH) {
      body.x = CANVAS_WIDTH - body.r;
      body.vx = -Math.abs(body.vx) * body.restitution;
    }
    if (body.y - body.r < 0) {
      body.y = body.r;
      body.vy = Math.abs(body.vy) * body.restitution;
    }
  } else {
    // Boxes rest on the floor via their lowest vertex.
    const verts = boxVertices(body);
    let lowest = -Infinity;
    for (const v of verts) lowest = Math.max(lowest, v.y);
    if (lowest > floorY) {
      const impact = body.vy;
      body.y -= lowest - floorY;
      if (body.vy > 0) body.vy = -body.vy * body.restitution;
      if (Math.abs(body.vy) < 12) body.vy = 0;
      body.vx *= 1 - body.friction * 0.02;
      body.angVel *= 0.9;
      if (impact > 220 && onImpact) onImpact(body.x, floorY, impact, body, null);
    }
    if (body.x < -120 || body.x > CANVAS_WIDTH + 120) {
      body.x = Math.max(40, Math.min(CANVAS_WIDTH - 40, body.x));
      body.vx = 0;
    }
  }
}

// One fixed physics step over every body. `grab` is the mouse spring
// constraint ({body, x, y} | null) and `onImpact` fires for hard hits.
export function stepPhysics(bodies, dt, gravity, grab, onImpact) {
  for (const body of bodies) {
    if (body.isStatic || body.sleeping) continue;
    body.vy += gravity * dt;
    // Air drag: light on translation, firm on spin, so a stack's rocking
    // decays instead of walking the boxes sideways forever.
    body.vx *= 0.998;
    body.vy *= 0.999;
    body.angVel *= 0.99;
  }
  // Mouse grab: a stiff spring pulling the grabbed body to the pointer.
  if (grab && grab.body && !grab.body.isStatic) {
    const b = grab.body;
    const k = 900;
    const damp = 18;
    const fx = (grab.x - b.x) * k - b.vx * damp;
    const fy = (grab.y - b.y) * k - b.vy * damp;
    b.vx += fx * b.invMass * dt * 0.12;
    b.vy += fy * b.invMass * dt * 0.12;
    b.angVel *= 1 - 0.2 * dt * 60 * 0.02;
  }
  for (const body of bodies) {
    if (body.isStatic || body.sleeping) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angVel * dt;
  }
  // Broad phase: cheap circle test, then the exact narrow phase. Resolve the
  // contacts several times so a tall stack shares its load instead of wobbling.
  const touched = new Set();
  for (let iteration = 0; iteration < 4; iteration++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        if (a.sleeping && b.sleeping) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reach = bodyRadius(a) + bodyRadius(b);
        if (dx * dx + dy * dy > reach * reach) continue;
        const contacts = findContact(a, b);
        if (contacts.length > 0) {
          touched.add(a);
          touched.add(b);
        }
        for (const contact of contacts) {
          resolveContact(a, b, contact, iteration === 0 ? onImpact : null);
        }
      }
    }
  }
  // Settle: a slow body in contact is resting, not falling — bleed its small
  // velocity away so it can sleep instead of dropping a fraction of a pixel
  // and catching itself on every step, which is what walks a stack apart.
  for (const body of touched) {
    if (body.isStatic || body.sleeping) continue;
    const speed = Math.hypot(body.vx, body.vy) + Math.abs(body.angVel) * 20;
    if (speed < 30) {
      body.vx *= 0.7;
      body.vy *= 0.7;
      body.angVel *= 0.6;
    }
  }
  for (const body of bodies) {
    if (body.isStatic) continue;
    collideWithWalls(body, onImpact);
    // Sleep: a nearly-still body stops integrating so tall stacks stay calm.
    const speed = Math.hypot(body.vx, body.vy) + Math.abs(body.angVel) * 20;
    if (speed < 14) {
      body.sleepTimer += dt;
      if (body.sleepTimer > 0.5) {
        body.sleeping = true;
        body.vx = 0;
        body.vy = 0;
        body.angVel = 0;
      }
    } else {
      body.sleepTimer = 0;
    }
  }
}

export function wakeBody(body) {
  body.sleeping = false;
  body.sleepTimer = 0;
}
