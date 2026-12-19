// render.js: the chase camera and everything it sees — dawn sky, turquoise
// sea, green islands, Mount Kora smoking, glowing mail rings, the Post
// Island runway and the little red-and-cream mail plane herself.
// Pseudo-3D: world points are rotated into camera space and perspective
// divided onto the 1280x720 canvas. All art is drawn with shapes.

import { VIEW, ISLANDS, RUNWAY, COLOURS } from './config.js';
import { terrainHeight, hash2, TREES, CLOUDS, angleDiffDeg } from './world.js';
import { currentTarget } from './game.js';

const FOCAL = 660;
const CX = VIEW.width / 2;

// Build the camera for this frame and return a project(x, y, z) function.
// Returns null for points behind the camera.
export function makeCamera(game) {
  const p = game.plane;
  const headingRad = (p.heading * Math.PI) / 180;
  const fx = Math.sin(headingRad), fz = Math.cos(headingRad);
  const rx = Math.cos(headingRad), rz = -Math.sin(headingRad);
  const camX = p.x - fx * 30;
  const camZ = p.z - fz * 30;
  const camY = p.y + 11;
  const horizonY = 292 + p.pitch * 26 + clamp(p.vy, -12, 12) * 1.6;
  const shakeX = game.shake > 0 ? Math.sin(game.time * 47) * game.shake * 5 : 0;
  const shakeY = game.shake > 0 ? Math.cos(game.time * 39) * game.shake * 4 : 0;

  return function project(x, y, z) {
    const dx = x - camX, dz = z - camZ;
    const depth = dx * fx + dz * fz;
    if (depth < 6) return null;
    const side = dx * rx + dz * rz;
    return {
      x: CX + (side / depth) * FOCAL + shakeX,
      y: horizonY - ((y - camY) / depth) * FOCAL + shakeY,
      depth,
      scale: FOCAL / depth,
    };
  };
}

export function drawScene(ctx, game) {
  const p = game.plane;
  const project = makeCamera(game);

  drawSky(ctx, game);

  // The world rolls a little against the bank so turns feel like turns;
  // the plane and HUD stay upright in screen space.
  ctx.save();
  ctx.translate(CX, 360);
  ctx.rotate((-p.bank * 0.32 * Math.PI) / 180);
  ctx.translate(-CX, -360);

  drawSea(ctx, game, project);
  drawIslands(ctx, game, project);
  drawRunway(ctx, game, project);
  drawClouds(ctx, game, project);
  drawRings(ctx, game, project);
  drawShadow(ctx, game, project);

  ctx.restore();
  drawPlane(ctx, game);
  return project;
}

// ---------------------------------------------------------------- sky & sea

function drawSky(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, 430);
  grad.addColorStop(0, '#2a6cb4');
  grad.addColorStop(0.45, '#6db9e2');
  grad.addColorStop(0.8, '#bfe6ef');
  grad.addColorStop(1, '#ffe7bd');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Morning sun in the north-east; it slides across the sky as you turn.
  const rel = angleDiffDeg(52, game.plane.heading);
  if (Math.abs(rel) < 70) {
    const sx = CX + Math.tan((rel * Math.PI) / 180) * FOCAL;
    const sy = 118;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 230);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.18, 'rgba(255,224,150,0.55)');
    glow.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 240, sy - 240, 480, 480);
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath(); ctx.arc(sx, sy, 30, 0, Math.PI * 2); ctx.fill();
  }

  // Far haze band where sea meets sky.
  const haze = ctx.createLinearGradient(0, 250, 0, 345);
  haze.addColorStop(0, 'rgba(255,240,210,0)');
  haze.addColorStop(1, 'rgba(255,240,210,0.5)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 250, VIEW.width, 95);
}

function drawSea(ctx, game, project) {
  const grad = ctx.createLinearGradient(0, 285, 0, VIEW.height);
  grad.addColorStop(0, '#7fd4d9');
  grad.addColorStop(0.25, '#2fb3c4');
  grad.addColorStop(0.65, '#1288a8');
  grad.addColorStop(1, '#0a658c');
  ctx.fillStyle = grad;
  // Oversized so the bank roll never shows a corner.
  ctx.fillRect(-260, 278, VIEW.width + 520, VIEW.height - 278 + 260);

  // Sun glitter: a deterministic scatter of sparkles on the water, which
  // also gives the pilot speed and height cues over open sea.
  const p = game.plane;
  const step = 115;
  const gx = Math.round(p.x / step), gz = Math.round(p.z / step);
  ctx.fillStyle = '#ffffff';
  for (let i = -22; i <= 22; i++) {
    for (let j = -4; j <= 30; j++) {
      const wx = (gx + i) * step + hash2(gx + i, gz + j) * 70;
      const wz = (gz + j) * step + hash2(gz + j, gx + i) * 70;
      if (terrainHeight(wx, wz) > 1) continue;
      const s = project(wx, 0, wz);
      if (!s || s.depth > 2900 || s.x < -40 || s.x > VIEW.width + 40) continue;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(game.time * 1.7 + hash2(i, j) * 9));
      ctx.globalAlpha = clamp(1.15 - s.depth / 2600, 0, 0.75) * twinkle;
      const w = clamp(19 * s.scale, 1.2, 11);
      ctx.fillRect(s.x - w / 2, s.y, w, Math.max(1, w * 0.14));
    }
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------- islands

const ISLAND_RINGS = [
  { d: 1.0, colour: '#f0dcab' },   // sand rim
  { d: 0.87, colour: '#9ccb6b' },  // shore grass
  { d: 0.68, colour: '#5da653' },
  { d: 0.47, colour: '#3f8a44' },
  { d: 0.27, colour: '#2e7040' },
  { d: 0.12, colour: '#245c38' },
  { d: 0.04, colour: '#1e4f30' },
];
const VOLCANO_RINGS = [
  { d: 1.0, colour: '#e8d3a2' },
  { d: 0.86, colour: '#7fae5c' },
  { d: 0.66, colour: '#6d8a52' },
  { d: 0.47, colour: '#7a6a55' },
  { d: 0.29, colour: '#5d5049' },
  { d: 0.14, colour: '#453b38' },
  { d: 0.05, colour: '#332a28' },
];

// Multiply a hex colour by a light factor (morning sun from the north-east).
function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

function islandPolygon(ctx, project, island, d) {
  const points = 42;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= points; i++) {
    const ang = (i / points) * Math.PI * 2;
    const wobble = 1 + (hash2(Math.round(ang * 10), island.x) - 0.5) * 0.07;
    const x = island.x + Math.cos(ang) * d * island.r * wobble;
    const z = island.z + Math.sin(ang) * d * island.r * wobble;
    const y = Math.max(0.4, terrainHeight(x, z));
    const s = project(x, y, z);
    if (!s) { started = false; continue; }
    if (!started) { ctx.moveTo(s.x, s.y); started = true; }
    else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
}

function drawIslands(ctx, game, project) {
  const p = game.plane;
  const sorted = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z));

  for (const island of sorted) {
    const dist = Math.hypot(island.x - p.x, island.z - p.z);
    if (dist > 5200) continue;

    // Foam collar where the island meets the sea.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = clamp(900 / dist, 1, 5);
    islandPolygon(ctx, project, island, 1.045);
    ctx.stroke();

    // Terraced bands, each segment shaded by how it faces the morning sun,
    // so the islands read as solid ground instead of flat cut-outs.
    const rings = island.volcano ? VOLCANO_RINGS : ISLAND_RINGS;
    const segments = 42;
    const ringPoints = rings.map((ring) => {
      const pts = [];
      for (let i = 0; i <= segments; i++) {
        const ang = (i / segments) * Math.PI * 2;
        const wobble = 1 + (hash2(Math.round(ang * 10), island.x) - 0.5) * 0.07;
        const x = island.x + Math.cos(ang) * ring.d * island.r * wobble;
        const z = island.z + Math.sin(ang) * ring.d * island.r * wobble;
        pts.push(project(x, Math.max(0.4, terrainHeight(x, z)), z));
      }
      return pts;
    });
    const sunX = Math.sin((52 * Math.PI) / 180), sunZ = Math.cos((52 * Math.PI) / 180);
    for (let band = 0; band < rings.length; band++) {
      const outer = ringPoints[band];
      const inner = band + 1 < rings.length ? ringPoints[band + 1] : null;
      const centre = inner ? null
        : project(island.x, Math.max(0.4, terrainHeight(island.x, island.z)), island.z);
      for (let i = 0; i < segments; i++) {
        const ang = ((i + 0.5) / segments) * Math.PI * 2;
        const facing = Math.cos(ang) * sunX + Math.sin(ang) * sunZ;
        ctx.fillStyle = shade(rings[band].colour, 0.8 + 0.3 * facing);
        const a = outer[i], b = outer[i + 1];
        const c = inner ? inner[i + 1] : centre;
        const d = inner ? inner[i] : centre;
        if (!a || !b || !c || !d) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
        ctx.closePath(); ctx.fill();
      }
    }

    if (island.volcano) drawVolcanoTop(ctx, game, project, island);
  }

  // Palm-green tree dots, near islands only.
  ctx.fillStyle = '#1f5c33';
  for (const tree of TREES) {
    const dist = Math.hypot(tree.x - p.x, tree.z - p.z);
    if (dist > 2100) continue;
    const s = project(tree.x, tree.y + 7, tree.z);
    if (!s || s.x < -20 || s.x > VIEW.width + 20) continue;
    const r = clamp(9 * s.scale * tree.s, 0.8, 7);
    ctx.globalAlpha = clamp(1.2 - dist / 2100, 0.25, 0.9);
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawVolcanoTop(ctx, game, project, island) {
  const summitY = terrainHeight(island.x, island.z);
  const crater = project(island.x, summitY, island.z);
  if (!crater) return;
  const r = clamp(34 * crater.scale, 2, 32);
  ctx.fillStyle = '#2c2422';
  ctx.beginPath(); ctx.ellipse(crater.x, crater.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff7a26';
  ctx.beginPath(); ctx.ellipse(crater.x, crater.y, r * 0.55, r * 0.18, 0, 0, Math.PI * 2); ctx.fill();

  // Smoke puffs drifting up and away on the wind.
  for (let i = 0; i < 7; i++) {
    const phase = (game.time * 0.07 + i / 7) % 1;
    const puff = project(
      island.x + phase * 190,
      summitY + 16 + phase * 230,
      island.z + phase * 60,
    );
    if (!puff) continue;
    const pr = clamp((26 + phase * 85) * puff.scale, 2, 60);
    ctx.fillStyle = `rgba(238,240,242,${0.5 * (1 - phase)})`;
    ctx.beginPath(); ctx.arc(puff.x, puff.y, pr, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(puff.x + pr * 0.55, puff.y + pr * 0.25, pr * 0.7, 0, Math.PI * 2); ctx.fill();
  }
}

// -------------------------------------------------------------------- runway

function runwayPoint(along, across, lift = 0) {
  const rad = (RUNWAY.headingDeg * Math.PI) / 180;
  return {
    x: RUNWAY.x + Math.sin(rad) * along + Math.cos(rad) * across,
    y: RUNWAY.elevation + lift,
    z: RUNWAY.z + Math.cos(rad) * along - Math.sin(rad) * across,
  };
}

function poly(ctx, project, points) {
  ctx.beginPath();
  let started = false;
  for (const pt of points) {
    const s = project(pt.x, pt.y, pt.z);
    if (!s) return false;
    if (!started) { ctx.moveTo(s.x, s.y); started = true; }
    else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  return true;
}

function drawRunway(ctx, game, project) {
  const p = game.plane;
  const halfL = RUNWAY.length / 2, halfW = RUNWAY.width / 2;
  if (Math.hypot(RUNWAY.x - p.x, RUNWAY.z - p.z) > 4600) return;

  // Asphalt strip.
  ctx.fillStyle = '#39424c';
  if (poly(ctx, project, [
    runwayPoint(-halfL, -halfW), runwayPoint(-halfL, halfW),
    runwayPoint(halfL, halfW), runwayPoint(halfL, -halfW),
  ])) ctx.fill();

  // Edge lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  for (const side of [-halfW + 1.5, halfW - 1.5]) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    const a = project(...Object.values(runwayPoint(-halfL, side, 0.3)));
    const b = project(...Object.values(runwayPoint(halfL, side, 0.3)));
    if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }

  // Threshold piano keys at the near (south) end.
  ctx.fillStyle = '#f4f7f9';
  for (let i = 0; i < 6; i++) {
    const across = -halfW + 5 + i * ((RUNWAY.width - 10) / 5);
    if (poly(ctx, project, [
      runwayPoint(-halfL + 8, across - 1.6, 0.3), runwayPoint(-halfL + 8, across + 1.6, 0.3),
      runwayPoint(-halfL + 52, across + 1.6, 0.3), runwayPoint(-halfL + 52, across - 1.6, 0.3),
    ])) ctx.fill();
  }

  // Centreline dashes.
  for (let along = -halfL + 90; along < halfL - 40; along += 64) {
    if (poly(ctx, project, [
      runwayPoint(along, -1.1, 0.3), runwayPoint(along, 1.1, 0.3),
      runwayPoint(along + 34, 1.1, 0.3), runwayPoint(along + 34, -1.1, 0.3),
    ])) ctx.fill();
  }

  // Runway number, big enough to read on final.
  const numPos = runwayPoint(-halfL + 105, 0, 0.4);
  const num = project(numPos.x, numPos.y, numPos.z);
  if (num && num.depth < 1500) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `900 ${clamp(44 * num.scale, 6, 54)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('36', num.x, num.y);
  }

  // Amber edge lights and the approach-light row reaching over the water.
  ctx.fillStyle = COLOURS.amber;
  for (let along = -halfL; along <= halfL; along += 60) {
    for (const side of [-halfW - 3, halfW + 3]) {
      const pt = runwayPoint(along, side, 1.6);
      const s = project(pt.x, pt.y, pt.z);
      if (!s) continue;
      glowDot(ctx, s.x, s.y, clamp(3.4 * s.scale, 1.2, 5), COLOURS.amber);
    }
  }
  for (let i = 1; i <= 6; i++) {
    const pt = runwayPoint(-halfL - i * 55, 0, 2);
    const s = project(pt.x, pt.y, pt.z);
    if (s) glowDot(ctx, s.x, s.y, clamp(3 * s.scale, 1.2, 4.5), '#fff3c4');
  }

  drawPapi(ctx, game, project);
  drawWindsock(ctx, game, project);
}

// PAPI glide lights: two white + two red means you are on the slope.
function drawPapi(ctx, game, project) {
  const p = game.plane;
  const distToThreshold = Math.hypot(p.x - RUNWAY.x, (RUNWAY.z - RUNWAY.length / 2) - p.z);
  if (distToThreshold > 2600) return;
  const glide = Math.atan2(p.y - RUNWAY.elevation, Math.max(60, distToThreshold)) * 180 / Math.PI;
  const whites = glide > 4.4 ? 4 : glide > 3.6 ? 3 : glide > 2.8 ? 2 : glide > 2.1 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    const pt = runwayPoint(-RUNWAY.length / 2 + 26, -RUNWAY.width / 2 - 14 - i * 7, 2.2);
    const s = project(pt.x, pt.y, pt.z);
    if (!s) continue;
    glowDot(ctx, s.x, s.y, clamp(3.6 * s.scale, 1.6, 6), i < whites ? '#ffffff' : '#ff4030');
  }
}

function drawWindsock(ctx, game, project) {
  const base = runwayPoint(-RUNWAY.length / 2 + 60, RUNWAY.width / 2 + 34, 0);
  const s = project(base.x, base.y, base.z);
  if (!s || s.depth > 1800) return;
  const h = clamp(17 * s.scale, 3, 30);
  ctx.strokeStyle = '#e8eef2';
  ctx.lineWidth = Math.max(1, h * 0.07);
  ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x, s.y - h); ctx.stroke();
  const wind = game.mission ? game.mission.route.wind : { eastKt: 6, northKt: 0 };
  const drift = Math.atan2(wind.eastKt, wind.northKt);
  const rel = drift - (game.plane.heading * Math.PI) / 180;
  const len = h * 1.15;
  ctx.fillStyle = '#ff7a26';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - h);
  ctx.lineTo(s.x + Math.sin(rel) * len, s.y - h + h * 0.16);
  ctx.lineTo(s.x, s.y - h + h * 0.3);
  ctx.closePath(); ctx.fill();
}

function glowDot(ctx, x, y, r, colour) {
  ctx.save();
  ctx.shadowColor = colour;
  ctx.shadowBlur = r * 3.2;
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------- rings

function drawRings(ctx, game, project) {
  if (!game.mission) return;
  const route = game.mission.route;
  const active = game.mission.ringIndex;

  // Far rings first so the active one paints over them.
  const order = route.rings.map((_, i) => i)
    .filter((i) => i >= active)
    .sort((a, b) => ringDist(game, b) - ringDist(game, a));

  for (const i of order) {
    const [x, z, y] = route.rings[i];
    const isActive = i === active;
    const centre = project(x, y, z);
    if (!centre || centre.depth > 4200) continue;

    // Ring faces back along the route so you thread it head-on.
    const prev = i === 0
      ? [route.start.x, route.start.z]
      : [route.rings[i - 1][0], route.rings[i - 1][1]];
    const dir = Math.atan2(x - prev[0], z - prev[1]);
    const rightX = Math.cos(dir), rightZ = -Math.sin(dir);
    const radius = 36;

    if (isActive) {
      // Light pillar to the sea so the next ring is findable from afar.
      const foot = project(x, Math.max(0, terrainHeight(x, z)), z);
      if (foot) {
        const beam = ctx.createLinearGradient(0, centre.y, 0, foot.y);
        beam.addColorStop(0, 'rgba(255,140,30,0.30)');
        beam.addColorStop(1, 'rgba(255,140,30,0)');
        ctx.fillStyle = beam;
        const w = clamp(10 * centre.scale, 2, 26);
        ctx.fillRect(centre.x - w / 2, centre.y, w, foot.y - centre.y);
      }
    }

    const pulse = isActive ? 1 + Math.sin(game.time * 4.2) * 0.045 : 1;
    ctx.beginPath();
    for (let sIdx = 0; sIdx <= 40; sIdx++) {
      const ang = (sIdx / 40) * Math.PI * 2;
      const px = x + Math.cos(ang) * radius * pulse * rightX;
      const pz = z + Math.cos(ang) * radius * pulse * rightZ;
      const py = y + Math.sin(ang) * radius * pulse;
      const s = project(px, py, pz);
      if (!s) continue;
      if (sIdx === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();

    if (isActive) {
      ctx.save();
      ctx.shadowColor = '#ff8c1e';
      ctx.shadowBlur = 26;
      ctx.strokeStyle = '#ff8c1e';
      ctx.lineWidth = clamp(7.5 * centre.scale, 3, 17);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = clamp(2.6 * centre.scale, 1.2, 6);
      ctx.stroke();
      drawRingChevrons(ctx, game, centre, radius * pulse);
      drawRingLabel(ctx, game, centre, i);
    } else {
      ctx.strokeStyle = 'rgba(64,200,215,0.55)';
      ctx.lineWidth = clamp(4 * centre.scale, 1.6, 8);
      ctx.stroke();
    }
  }
}

function ringDist(game, i) {
  const [x, z] = game.mission.route.rings[i];
  return Math.hypot(x - game.plane.x, z - game.plane.z);
}

function drawRingChevrons(ctx, game, centre, radius) {
  const r = radius * centre.scale;
  if (r < 26) return;
  ctx.fillStyle = '#ffb43a';
  for (let i = 0; i < 4; i++) {
    const ang = game.time * 0.9 + (i * Math.PI) / 2;
    const cx = centre.x + Math.cos(ang) * (r + 17);
    const cy = centre.y + Math.sin(ang) * (r + 17);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 9); ctx.lineTo(-7, -6); ctx.lineTo(7, -6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawRingLabel(ctx, game, centre, index) {
  const dist = Math.round(ringDist(game, index));
  const label = `RING ${index + 1} · ${dist} m`;
  ctx.font = '700 17px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 22;
  const x = centre.x - w / 2;
  const y = centre.y + clamp(36 * centre.scale, 14, 92) + 16;
  ctx.fillStyle = 'rgba(16,34,46,0.78)';
  roundRect(ctx, x, y, w, 27, 13);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, centre.x, y + 14);
}

// --------------------------------------------------------------------- clouds

function drawClouds(ctx, game, project) {
  const p = game.plane;
  const sorted = [...CLOUDS].sort((a, b) =>
    Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z));
  for (const cloud of sorted) {
    const dist = Math.hypot(cloud.x - p.x, cloud.z - p.z);
    if (dist > 4300 || dist < 60) continue;
    const s = project(cloud.x, cloud.y, cloud.z);
    if (!s || s.x < -320 || s.x > VIEW.width + 320) continue;
    const r = clamp(cloud.r * s.scale, 4, 240);
    const alpha = clamp(1.25 - dist / 4300, 0.25, 0.94);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    for (let i = 0; i < 5; i++) {
      const ox = (hash2(cloud.seed, i) - 0.5) * r * 1.5;
      const oy = (hash2(i, cloud.seed) - 0.5) * r * 0.34;
      const pr = r * (0.42 + hash2(cloud.seed + i, 5) * 0.3);
      ctx.beginPath();
      ctx.ellipse(s.x + ox, s.y + oy, pr, pr * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(190,214,230,${alpha * 0.55})`;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + r * 0.24, r * 0.82, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShadow(ctx, game, project) {
  const p = game.plane;
  const ground = terrainHeight(p.x, p.z);
  const heightAbove = p.y - ground;
  if (heightAbove > 420) return;
  const s = project(p.x, ground + 0.6, p.z);
  if (!s) return;
  const r = clamp(26 * s.scale, 4, 90);
  ctx.fillStyle = `rgba(8,40,55,${clamp(0.42 - heightAbove / 1100, 0.08, 0.4)})`;
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, r, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------------- plane
// The mail plane in screen space, seen from behind and above: cream fuselage
// with a red cheatline, high wing lettered POST, spinning propeller, twin
// floats for lagoon landings (the runway is still where mail gets delivered).

function drawPlane(ctx, game) {
  const p = game.plane;
  const cx = CX - p.bank * 1.1;
  const cy = 478 - p.pitch * 20 + Math.sin(game.time * 2.1) * 2.5;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((p.bank * Math.PI) / 180);

  // Propeller disc at the nose, far end of the fuselage.
  const propY = -158;
  ctx.fillStyle = 'rgba(30,40,50,0.20)';
  ctx.beginPath(); ctx.ellipse(0, propY, 112, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, propY, 112, 34, 0, 0, Math.PI * 2); ctx.stroke();
  for (let blade = 0; blade < 2; blade++) {
    const ang = p.propAngle + blade * Math.PI;
    const bx = Math.cos(ang) * 108, by = propY + Math.sin(ang) * 32;
    ctx.strokeStyle = '#26313b';
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, propY); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = '#ffc93a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(bx * 0.86, propY + (by - propY) * 0.86);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  // Floats and their struts (drawn first, they hang lowest).
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#8a97a3';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 26, 26); ctx.lineTo(side * 82, 92);
    ctx.moveTo(side * 20, -34); ctx.lineTo(side * 82, 78);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(side * 60, 0, side * 104, 0);
    floatGrad.addColorStop(0, '#c8d2da');
    floatGrad.addColorStop(0.5, '#f4f7f9');
    floatGrad.addColorStop(1, '#aebac4');
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.ellipse(side * 82, 108, 21, 58, side * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLOURS.postRed;
    ctx.beginPath();
    ctx.ellipse(side * 82, 66, 20, 17, side * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main wing, high-mounted, red tips, POST lettering.
  for (const side of [-1, 1]) {
    const wingGrad = ctx.createLinearGradient(0, -84, 0, -34);
    wingGrad.addColorStop(0, '#fffaf0');
    wingGrad.addColorStop(1, '#e8dcc4');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(side * 18, -82);
    ctx.lineTo(side * 292, -66);
    ctx.quadraticCurveTo(side * 306, -58, side * 300, -44);
    ctx.lineTo(side * 24, -34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = COLOURS.postRed;
    ctx.beginPath();
    ctx.moveTo(side * 238, -69);
    ctx.lineTo(side * 292, -66);
    ctx.quadraticCurveTo(side * 306, -58, side * 300, -44);
    ctx.lineTo(side * 240, -41);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,50,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(side * 60, -44); ctx.lineTo(side * 232, -50);
    ctx.stroke();
    // Wing struts down to the floats' crossbar.
    ctx.strokeStyle = '#7c8a96';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 148, -44); ctx.lineTo(side * 34, 34);
    ctx.stroke();
  }
  ctx.fillStyle = COLOURS.postRed;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(150, -56); ctx.rotate(0.035);
  ctx.fillText('P O S T', 0, 0);
  ctx.restore();
  // Mail-stamp roundel on the left wing.
  ctx.strokeStyle = COLOURS.postRed;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-152, -56, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COLOURS.postRed;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('✉', -152, -55);

  // Fuselage: nose far away at the top, tail close at the bottom.
  ctx.beginPath();
  ctx.moveTo(0, -164);
  ctx.quadraticCurveTo(30, -150, 36, -96);
  ctx.quadraticCurveTo(40, -30, 30, 52);
  ctx.quadraticCurveTo(24, 112, 10, 138);
  ctx.quadraticCurveTo(0, 148, -10, 138);
  ctx.quadraticCurveTo(-24, 112, -30, 52);
  ctx.quadraticCurveTo(-40, -30, -36, -96);
  ctx.quadraticCurveTo(-30, -150, 0, -164);
  ctx.closePath();
  const bodyShade = ctx.createLinearGradient(-40, 0, 40, 0);
  bodyShade.addColorStop(0, '#d8c6a2');
  bodyShade.addColorStop(0.35, '#fff6e3');
  bodyShade.addColorStop(0.6, '#fffdf6');
  bodyShade.addColorStop(1, '#c9b48c');
  ctx.fillStyle = bodyShade;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Red cheatlines running nose to tail.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = COLOURS.postRed;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(side * 27, -128);
    ctx.quadraticCurveTo(side * 35, -40, side * 24, 70);
    ctx.quadraticCurveTo(side * 19, 112, side * 9, 132);
    ctx.stroke();
  }

  // Cockpit glass with a sky reflection, and cabin windows behind it.
  const glass = ctx.createLinearGradient(0, -132, 0, -92);
  glass.addColorStop(0, '#bfe6f5');
  glass.addColorStop(0.5, '#3d7ea6');
  glass.addColorStop(1, '#1d4a66');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -110, 27, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-9, -120, 10, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c5a78';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(side * 31, -64 + i * 26, 5.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Cargo door outline on the spine.
  ctx.strokeStyle = 'rgba(90,70,50,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, -17, 6, 34, 52, 8);
  ctx.stroke();

  // Tail: stabiliser with red tips and the fin blade above it.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#f3e7cd';
    ctx.beginPath();
    ctx.moveTo(side * 8, 104);
    ctx.lineTo(side * 104, 112);
    ctx.quadraticCurveTo(side * 112, 118, side * 104, 128);
    ctx.lineTo(side * 10, 132);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = COLOURS.postRed;
    ctx.beginPath();
    ctx.moveTo(side * 78, 110);
    ctx.lineTo(side * 104, 112);
    ctx.quadraticCurveTo(side * 112, 118, side * 104, 128);
    ctx.lineTo(side * 78, 127);
    ctx.closePath(); ctx.fill();
  }
  const finGrad = ctx.createLinearGradient(0, 40, 0, 140);
  finGrad.addColorStop(0, COLOURS.postRed);
  finGrad.addColorStop(0.45, COLOURS.postRed);
  finGrad.addColorStop(0.46, '#fff6e3');
  finGrad.addColorStop(1, '#e8dcc4');
  ctx.fillStyle = finGrad;
  ctx.beginPath();
  ctx.moveTo(-6, 138);
  ctx.quadraticCurveTo(-7, 74, -3, 44);
  ctx.quadraticCurveTo(0, 36, 4, 44);
  ctx.quadraticCurveTo(8, 78, 7, 138);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Spinner cap over the propeller hub.
  ctx.fillStyle = COLOURS.postRed;
  ctx.beginPath(); ctx.ellipse(0, propY, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath(); ctx.ellipse(-4, propY - 3, 5, 3, -0.4, 0, Math.PI * 2); ctx.fill();

  ctx.restore();

  // Boost speed streaks at the frame edges.
  if (p.boost) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? 0 : 1;
      const y = 90 + hash2(i, Math.floor(game.time * 9)) * 430;
      const x = side ? VIEW.width - 40 - hash2(i, 3) * 190 : 40 + hash2(i, 3) * 190;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (side ? 64 : -64), y + 10);
      ctx.stroke();
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
