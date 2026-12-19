// game.js: the flight model and the mail mission — state, physics, rings,
// fuel, wind, turbulence and landing judgement. Rendering lives elsewhere.

import { PLANE, ROUTES, RUNWAY, LANDING, KT_TO_MS } from './config.js';
import {
  terrainHeight, islandAt, onRunway, CLOUDS,
  wrapDeg, angleDiffDeg, bearingDeg,
} from './world.js';
import { chimeRing, chimeWin, thud } from './audio.js';

export function createGame() {
  return {
    mode: 'title',            // title | howto | flying | paused | win | loss
    routeIndex: 0,
    unlocked: loadUnlocked(),
    time: 0,                  // clock for animation, always runs
    message: null,            // { text, until } centre-screen banner
    plane: null,
    mission: null,
    result: null,
    shake: 0,
    frozen: false,            // screenshot scenes hold still
  };
}

function loadUnlocked() {
  try {
    const saved = Number(localStorage.getItem('archipelago-post-unlocked'));
    if (saved >= 1 && saved <= ROUTES.length) return saved;
  } catch { /* private mode: session-only unlocks */ }
  return 1;
}

function saveUnlocked(count) {
  try { localStorage.setItem('archipelago-post-unlocked', String(count)); } catch { /* ignore */ }
}

export function startRoute(game, routeIndex) {
  const route = ROUTES[routeIndex];
  game.routeIndex = routeIndex;
  game.mode = 'flying';
  game.result = null;
  game.message = { text: `${route.name} — follow the orange rings!`, until: game.time + 3.2 };
  game.plane = {
    x: route.start.x, z: route.start.z, y: route.start.alt,
    heading: route.start.headingDeg,
    speedKt: route.start.speedKt,
    throttle: route.start.throttle,
    bank: 0, pitch: 0, vy: 0,
    propAngle: 0, boost: false, stalled: false, inCloud: false,
  };
  game.mission = {
    route,
    ringIndex: 0,
    score: 0,
    fuel: route.fuel,
    hull: 100,
    elapsed: 0,
    par: route.parSeconds,
    engineOut: false,
    bounced: false,
  };
}

// The current objective: the next ring, or the runway once rings are done.
export function currentTarget(game) {
  const { mission } = game;
  if (!mission) return null;
  if (mission.ringIndex < mission.route.rings.length) {
    const [x, z, y] = mission.route.rings[mission.ringIndex];
    return { kind: 'ring', x, z, y, index: mission.ringIndex };
  }
  return { kind: 'runway', x: RUNWAY.x, z: RUNWAY.z, y: RUNWAY.elevation };
}

export function targetInfo(game) {
  const target = currentTarget(game);
  const p = game.plane;
  if (!target || !p) return null;
  const dist = Math.hypot(target.x - p.x, target.z - p.z);
  const bearing = bearingDeg(p.x, p.z, target.x, target.z);
  return { target, dist, bearing, relative: angleDiffDeg(bearing, p.heading) };
}

export function updateGame(game, controls, dt) {
  game.time += dt;
  if (game.mode !== 'flying' || game.frozen) return;
  const p = game.plane, m = game.mission, route = m.route;
  m.elapsed += dt;

  // --- throttle, boost, fuel -------------------------------------------
  p.throttle = clamp(p.throttle + controls.throttleDelta * 0.55 * dt, 0, 1);
  p.boost = controls.boost && m.fuel > 0 && !m.engineOut;
  if (!m.engineOut) {
    const burn = 0.34 + p.throttle * 0.55 + (p.boost ? 1.25 : 0);
    m.fuel = Math.max(0, m.fuel - burn * dt);
    if (m.fuel <= 0) {
      m.engineOut = true;
      game.message = { text: 'ENGINE OUT — glide her in!', until: game.time + 3.5 };
    }
  }

  // --- speed: chases the throttle setting, boost shoves it higher -------
  let targetSpeed = PLANE.minSpeedKt + p.throttle * (PLANE.maxSpeedKt - PLANE.minSpeedKt);
  if (p.boost) targetSpeed += PLANE.boostKt;
  if (m.engineOut) targetSpeed = 58;                 // best glide
  p.speedKt += clamp(targetSpeed - p.speedKt, -22 * dt, 16 * dt);
  p.stalled = p.speedKt < PLANE.stallKt;

  // --- bank and turn: turn rate grows with bank, eases with speed -------
  const targetBank = controls.bank * PLANE.maxBankDeg;
  p.bank += clamp(targetBank - p.bank, -95 * dt, 95 * dt);
  const speedMs = p.speedKt * KT_TO_MS;
  const turnRate = (Math.tan((p.bank * Math.PI) / 180) * 9.81) / Math.max(24, speedMs);
  p.heading = wrapDeg(p.heading + (turnRate * 180 / Math.PI) * dt);

  // --- pitch and climb ---------------------------------------------------
  p.pitch += clamp(controls.pitch - p.pitch, -2.6 * dt, 2.6 * dt);
  let vy = p.pitch * PLANE.climbRate * clamp(p.speedKt / 95, 0.45, 1.25);
  if (p.stalled) vy -= 9;
  if (m.engineOut) vy -= 3.4;                        // gliding always sinks
  if (Math.abs(p.bank) > 42) vy -= 2.2;              // steep turns bleed height
  p.vy = vy;
  p.y += vy * dt;
  p.y = Math.min(p.y, 900);

  // --- move over the ground, wind included -------------------------------
  const headingRad = (p.heading * Math.PI) / 180;
  const gust = route.id === 3 ? 1 + Math.sin(game.time * 0.9) * 0.35 : 1;
  const windEast = route.wind.eastKt * KT_TO_MS * gust;
  const windNorth = route.wind.northKt * KT_TO_MS * gust;
  p.x += (Math.sin(headingRad) * speedMs + windEast) * dt;
  p.z += (Math.cos(headingRad) * speedMs + windNorth) * dt;
  p.propAngle += dt * (m.engineOut ? 6 : 28 + p.throttle * 55);

  // --- cloud turbulence ---------------------------------------------------
  p.inCloud = CLOUDS.some((c) =>
    Math.hypot(c.x - p.x, c.z - p.z) < c.r * 0.8 && Math.abs(c.y - p.y) < 46);
  if (p.inCloud) {
    game.shake = Math.min(1, game.shake + dt * 3);
    m.hull = Math.max(0, m.hull - 1.1 * dt);
    p.y += Math.sin(game.time * 13) * 2.4 * dt;
  } else {
    game.shake = Math.max(0, game.shake - dt * 2.2);
  }
  if (p.stalled) game.shake = Math.max(game.shake, 0.45);

  // --- rings ---------------------------------------------------------------
  const target = currentTarget(game);
  if (target && target.kind === 'ring') {
    const d = Math.hypot(target.x - p.x, target.z - p.z, target.y - p.y);
    if (d < PLANE.ringRadius + 8) {
      m.ringIndex += 1;
      m.score += PLANE.ringScore;
      m.par += PLANE.ringTimeBonus;
      chimeRing();
      const left = route.rings.length - m.ringIndex;
      game.message = {
        text: left > 0
          ? `RING ${m.ringIndex}/${route.rings.length}  +${PLANE.ringScore}  ·  +${PLANE.ringTimeBonus}s`
          : 'ALL RINGS DONE — LAND ON POST ISLAND!',
        until: game.time + 2.4,
      };
    }
  }

  // --- ground contact: landing, bounce or crash ---------------------------
  const ground = terrainHeight(p.x, p.z);
  if (p.y <= ground + 1.6 && p.vy <= 1.5) {
    touchDown(game, ground);
  }
}

function touchDown(game, ground) {
  const p = game.plane, m = game.mission;
  const ringsDone = m.ringIndex >= m.route.rings.length;
  const headingOff = Math.abs(angleDiffDeg(p.heading, RUNWAY.headingDeg));
  const gentle = p.speedKt <= LANDING.maxSpeedKt
    && Math.abs(p.bank) <= LANDING.maxBankDeg
    && p.vy >= -LANDING.maxSink;

  if (onRunway(p.x, p.z, 6) && headingOff <= LANDING.maxHeadingOffDeg) {
    if (gentle && ringsDone) return winRoute(game);
    if (gentle && !ringsDone) {
      return loseRoute(game, 'You landed with mail still aboard — thread every ring first!');
    }
    const survivable = p.speedKt <= LANDING.bounceSpeedKt
      && p.vy >= -LANDING.bounceSink && Math.abs(p.bank) <= 32;
    if (survivable && m.hull > 30) {
      // A hard bounce: back into the air, hull dented, pride dented more.
      m.hull -= 28;
      m.bounced = true;
      p.y = ground + 14;
      p.vy = 7;
      p.speedKt = Math.max(p.speedKt, 86);
      game.shake = 1;
      thud();
      game.message = { text: 'HARD BOUNCE! Go around and land slower.', until: game.time + 3 };
      return;
    }
    return loseRoute(game, p.speedKt > LANDING.bounceSpeedKt
      ? `Came in at ${Math.round(p.speedKt)} kt — the runway ran out.`
      : 'Touched down too steep and too crooked.');
  }

  if (onRunway(p.x, p.z, 6)) {
    return loseRoute(game, 'Touched down across the strip instead of along it.');
  }
  if (ground <= 0.5) {
    return loseRoute(game, gentle
      ? 'A gentle ditching in the lagoon. The mail is soggy.'
      : 'Hit the sea hard. The fish have your mail now.');
  }
  const island = islandAt(p.x, p.z);
  return loseRoute(game, island && island.volcano
    ? 'Mount Kora claims another mail plane.'
    : `Flew into ${island ? island.name : 'the island'}.`);
}

function winRoute(game) {
  const m = game.mission;
  const timeBonus = Math.max(0, Math.round(m.par - m.elapsed)) * 10;
  const fuelBonus = Math.round(m.fuel) * 5;
  const hullBonus = Math.round(m.hull) * 2;
  const landingBonus = m.bounced ? 100 : 300;
  const total = m.score + timeBonus + fuelBonus + hullBonus + landingBonus;
  const stars = total >= 1500 ? 3 : total >= 1050 ? 2 : 1;
  game.mode = 'win';
  game.result = {
    total, stars, timeBonus, fuelBonus, hullBonus, landingBonus,
    ringScore: m.score, elapsed: m.elapsed,
    rings: m.ringIndex, ringsTotal: m.route.rings.length,
    fuelLeft: Math.round(m.fuel), hullLeft: Math.round(m.hull),
  };
  if (game.routeIndex + 2 > game.unlocked && game.routeIndex + 1 < ROUTES.length) {
    game.unlocked = game.routeIndex + 2;
    saveUnlocked(game.unlocked);
  }
  chimeWin();
}

function loseRoute(game, reason) {
  const m = game.mission;
  game.mode = 'loss';
  game.result = {
    reason,
    total: m.score,
    elapsed: m.elapsed,
    rings: m.ringIndex, ringsTotal: m.route.rings.length,
    fuelLeft: Math.round(m.fuel),
  };
  game.shake = 1;
  thud();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
