// input.js: keyboard and mouse, turned into one small controls object the
// flight model reads each tick. Menus get clicks through `onPress`.

const held = new Set();
const virtual = new Set();       // set by the automated flight check
let mouse = { x: 0.5, y: 0.5, active: false, down: false };
let pressHandler = null;
let keyHandler = null;

export function initInput(canvas, { onPress, onKey }) {
  pressHandler = onPress;
  keyHandler = onKey;

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      held.add(code);
      if (keyHandler) keyHandler(code);
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => { held.clear(); mouse.down = false; });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) / rect.width;
    mouse.y = (event.clientY - rect.top) / rect.height;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    mouse.down = true;
    mouse.x = nx; mouse.y = ny; mouse.active = true;
    if (pressHandler) pressHandler(nx, ny);
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
}

function down(...codes) {
  return codes.some((code) => held.has(code) || virtual.has(code));
}

// bank: -1 full left .. 1 full right. pitch: -1 descend .. 1 climb.
// throttleDelta: -1/0/1 while W/S held. boost: held or mouse button.
export function readControls() {
  let bank = 0, pitch = 0;
  if (down('ArrowLeft', 'KeyA')) bank -= 1;
  if (down('ArrowRight', 'KeyD')) bank += 1;
  if (down('ArrowUp')) pitch += 1;
  if (down('ArrowDown')) pitch -= 1;

  // Mouse is the gentle yoke: it only steers while no arrow key is held, so
  // keyboard pilots are never fought by a resting mouse.
  if (bank === 0 && pitch === 0 && mouse.active) {
    bank = clamp((mouse.x - 0.5) * 2.4, -1, 1);
    pitch = clamp((0.52 - mouse.y) * 2.4, -1, 1);
    if (Math.abs(bank) < 0.08) bank = 0;
    if (Math.abs(pitch) < 0.08) pitch = 0;
  }

  let throttleDelta = 0;
  if (down('KeyW', 'ShiftLeft', 'ShiftRight')) throttleDelta += 1;
  if (down('KeyS', 'ControlLeft', 'ControlRight')) throttleDelta -= 1;

  return {
    bank,
    pitch,
    throttleDelta,
    boost: down('Space') || mouse.down,
  };
}

// The automated flight check drives the same controls a player would.
export function setVirtualKeys(codes) {
  virtual.clear();
  for (const code of codes) virtual.add(code);
}

export function clearInput() {
  held.clear();
  virtual.clear();
  mouse.down = false;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
