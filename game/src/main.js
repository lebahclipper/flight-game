// main.js: boots ARCHIPELAGO POST — canvas sizing, the frame loop, menu
// actions, engine sound follow-up and the automated flight-check handle.

import { VIEW, ROUTES } from './config.js';
import { createGame, startRoute, updateGame, targetInfo } from './game.js';
import { drawScene } from './render.js';
import { drawHud, buttonsFor } from './hud.js';
import { initInput, readControls, setVirtualKeys, clearInput } from './input.js';
import { initAudio, setEngine, toggleMute } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const game = createGame();
startRoute(game, 0);            // a posed mail plane for the title backdrop
game.mode = 'title';
game.message = null;

const params = new URLSearchParams(location.search);
if (params.has('shot')) applyShot(game, params.get('shot'));

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function pressButton(id) {
  initAudio();
  if (id.startsWith('route-')) {
    const index = Number(id.split('-')[1]);
    if (index + 1 <= game.unlocked) {
      game.routeIndex = index;
      startRoute(game, index);   // re-pose the backdrop plane on that route
      game.mode = game.mode === 'howto' ? 'howto' : 'title';
      game.message = null;
    }
  } else if (id === 'start') {
    clearInput();
    startRoute(game, game.routeIndex);
  } else if (id === 'howto') {
    game.mode = game.mode === 'howto' ? 'title' : 'howto';
  } else if (id === 'next') {
    clearInput();
    startRoute(game, Math.min(game.routeIndex + 1, ROUTES.length - 1));
  } else if (id === 'again') {
    clearInput();
    startRoute(game, game.routeIndex);
  } else if (id === 'resume') {
    game.mode = 'flying';
  } else if (id === 'title') {
    startRoute(game, game.routeIndex);
    game.mode = 'title';
    game.message = null;
  }
}

initInput(canvas, {
  onPress(nx, ny) {
    initAudio();
    const x = nx * VIEW.width, y = ny * VIEW.height;
    for (const button of buttonsFor(game)) {
      if (x >= button.x && x <= button.x + button.w
        && y >= button.y && y <= button.y + button.h) {
        pressButton(button.id);
        return;
      }
    }
  },
  onKey(code) {
    initAudio();
    if (code === 'KeyM') toggleMute();
    if (game.mode === 'title' || game.mode === 'howto') {
      if (code === 'Enter' || code === 'Space') pressButton('start');
      if (code === 'Digit1') pressButton('route-0');
      if (code === 'Digit2') pressButton('route-1');
      if (code === 'Digit3') pressButton('route-2');
    } else if (game.mode === 'flying') {
      if (code === 'KeyP' || code === 'Escape') game.mode = 'paused';
      if (code === 'KeyR') pressButton('again');
    } else if (game.mode === 'paused') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') game.mode = 'flying';
      if (code === 'KeyR') pressButton('again');
    } else if (game.mode === 'win' || game.mode === 'loss') {
      if (code === 'Enter' || code === 'KeyR') {
        pressButton(game.mode === 'win' && game.routeIndex + 1 < ROUTES.length ? 'next' : 'again');
      }
    }
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!game.frozen) {
    if (game.mode === 'title' || game.mode === 'howto') {
      // Gentle idle: prop turning, plane bobbing over the home island.
      game.time += dt;
      game.plane.propAngle += dt * 24;
      game.plane.bank = Math.sin(game.time * 0.5) * 7;
    } else if (game.mode !== 'paused') {
      updateGame(game, readControls(), dt);
    }
  }
  setEngine(game.plane.throttle, game.plane.speedKt, game.mode === 'flying');

  drawScene(ctx, game);
  drawHud(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handle for the automated flight check: it reads the same state a player
// sees and presses the same virtual keys a player would.
window.__archipelago = {
  game,
  startRoute: (index) => { clearInput(); startRoute(game, index); },
  press: pressButton,
  setVirtualKeys,
  snapshot() {
    const p = game.plane, m = game.mission;
    const info = targetInfo(game);
    return {
      mode: game.mode,
      x: p.x, z: p.z, y: p.y, heading: p.heading, bank: p.bank,
      speedKt: p.speedKt, throttle: p.throttle, vy: p.vy,
      ringIndex: m ? m.ringIndex : 0,
      ringsTotal: m ? m.route.rings.length : 0,
      score: m ? m.score : 0,
      fuel: m ? m.fuel : 0,
      target: info ? {
        kind: info.target.kind, x: info.target.x, z: info.target.z,
        y: info.target.y, dist: info.dist, relative: info.relative,
      } : null,
      result: game.result,
    };
  },
};
