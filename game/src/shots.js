// shots.js: deterministic screenshot scenes (?shot=cover|bank|runway|win).
// Each scene puts the real game into a real flying state — same renderer,
// same HUD, same instruments — and holds it still for the camera.

import { startRoute } from './game.js';

export function applyShot(game, name) {
  startRoute(game, 0);
  const p = game.plane, m = game.mission;
  game.frozen = true;
  game.message = null;
  game.time = 12.35;             // fixed clock: prop, pulse and smoke agree

  if (name === 'cover') {
    // Straight at ring 3 with Mount Kora smoking off the left wing.
    Object.assign(p, {
      x: -160, z: 1780, y: 245, heading: 14, speedKt: 96,
      throttle: 0.66, bank: 6, pitch: 0.1, vy: 1.4, propAngle: 0.7,
    });
    m.ringIndex = 2; m.score = 200; m.fuel = 84; m.hull = 100; m.elapsed = 47;
  } else if (name === 'bank') {
    // Banked hard left onto ring 4, volcano filling the left of frame.
    Object.assign(p, {
      x: 460, z: 2480, y: 252, heading: 304, speedKt: 101,
      throttle: 0.7, bank: -40, pitch: 0.05, vy: 0.6, propAngle: 2.1,
    });
    m.ringIndex = 3; m.score = 300; m.fuel = 71; m.hull = 96; m.elapsed = 74;
  } else if (name === 'runway') {
    // On final for runway 36: edge lights, PAPI and the landing check green.
    Object.assign(p, {
      x: 138, z: 3680, y: 142, heading: 1, speedKt: 84,
      throttle: 0.44, bank: -7, pitch: -0.24, vy: -3.4, propAngle: 4.0,
    });
    m.ringIndex = m.route.rings.length;
    m.score = 500; m.fuel = 58; m.hull = 100; m.elapsed = 121;
  } else if (name === 'win') {
    // The delivered-mail screen over the island, panel still lit below.
    Object.assign(p, {
      x: 0, z: 4520, y: 24, heading: 0, speedKt: 38,
      throttle: 0.08, bank: 0, pitch: 0, vy: 0, propAngle: 1.2,
    });
    m.ringIndex = m.route.rings.length;
    m.score = 500; m.fuel = 54; m.hull = 100; m.elapsed = 118;
    game.mode = 'win';
    game.result = {
      total: 1690, stars: 3, timeBonus: 520, fuelBonus: 270,
      hullBonus: 200, landingBonus: 300, ringScore: 500,
      elapsed: 118, rings: 5, ringsTotal: 5, fuelLeft: 54, hullLeft: 100,
    };
  } else {
    game.frozen = false;
    game.mode = 'title';
  }
}
