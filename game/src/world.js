// world.js: the archipelago itself — terrain heights, clouds and the
// deterministic scatter (trees, sea sparkle) the renderer draws.

import { ISLANDS, RUNWAY } from './config.js';

// Small seeded hash so the scatter is the same every flight and screenshot.
export function hash2(a, b) {
  let n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// Height of one island at a normalised distance d (0 centre, 1 shoreline).
function profile(island, d) {
  if (d >= 1) return 0;
  if (island.volcano) return island.h * Math.pow(1 - d, 1.35);
  const dome = 0.5 + 0.5 * Math.cos(Math.PI * d);
  return island.h * Math.pow(dome, 1.15);
}

// Terrain height in metres at a world point. 0 is open sea. The runway sits
// on a flattened plateau so the strip is level end to end.
export function terrainHeight(x, z) {
  let h = 0;
  for (const island of ISLANDS) {
    const dx = x - island.x, dz = z - island.z;
    const d = Math.hypot(dx, dz) / island.r;
    if (d < 1) h = Math.max(h, profile(island, d));
  }
  const local = runwayLocal(x, z);
  if (Math.abs(local.along) < RUNWAY.length / 2 + 90 && Math.abs(local.across) < 130) {
    const blend = Math.min(
      1,
      (RUNWAY.length / 2 + 90 - Math.abs(local.along)) / 90,
      (130 - Math.abs(local.across)) / 70,
    );
    h = h * (1 - Math.max(0, blend)) + RUNWAY.elevation * Math.max(0, blend);
  }
  return h;
}

export function islandAt(x, z) {
  let best = null, bestD = 1;
  for (const island of ISLANDS) {
    const d = Math.hypot(x - island.x, z - island.z) / island.r;
    if (d < bestD) { bestD = d; best = island; }
  }
  return best;
}

// Position relative to the runway: `along` metres from its centre toward the
// far (north) end, `across` metres right of the centreline.
export function runwayLocal(x, z) {
  const rad = (RUNWAY.headingDeg * Math.PI) / 180;
  const fx = Math.sin(rad), fz = Math.cos(rad);       // along-runway unit
  const rx = Math.cos(rad), rz = -Math.sin(rad);      // right-of-runway unit
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  return { along: dx * fx + dz * fz, across: dx * rx + dz * rz };
}

export function onRunway(x, z, pad = 0) {
  const local = runwayLocal(x, z);
  return Math.abs(local.along) <= RUNWAY.length / 2 + pad
    && Math.abs(local.across) <= RUNWAY.width / 2 + pad;
}

// Low morning clouds. Fixed positions; the game adds turbulence inside them.
export const CLOUDS = (() => {
  const clouds = [];
  for (let i = 0; i < 40; i++) {
    clouds.push({
      x: -1900 + hash2(i, 3) * 3800,
      z: -900 + hash2(i, 7) * 6200,
      y: 305 + hash2(i, 11) * 185,
      r: 68 + hash2(i, 13) * 102,
      seed: i,
    });
  }
  return clouds;
})();

// Tree positions per island, precomputed once so rendering stays cheap.
export const TREES = (() => {
  const trees = [];
  for (const island of ISLANDS) {
    if (island.volcano) continue;
    const count = Math.round(island.r / 9);
    for (let i = 0; i < count; i++) {
      const ang = hash2(i, island.x) * Math.PI * 2;
      const d = 0.18 + hash2(i, island.z) * 0.62;
      const x = island.x + Math.cos(ang) * d * island.r;
      const z = island.z + Math.sin(ang) * d * island.r;
      if (onRunway(x, z, 55)) continue;
      trees.push({ x, z, y: terrainHeight(x, z), s: 0.7 + hash2(i, 29) * 0.7 });
    }
  }
  return trees;
})();

// Compass helpers.
export function wrapDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

export function angleDiffDeg(a, b) {
  let d = wrapDeg(a - b);
  if (d > 180) d -= 360;
  return d;
}

export function compassPoint(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(wrapDeg(deg) / 45) % 8];
}

// Bearing from one world point to another, compass degrees.
export function bearingDeg(fromX, fromZ, toX, toZ) {
  return wrapDeg((Math.atan2(toX - fromX, toZ - fromZ) * 180) / Math.PI);
}
