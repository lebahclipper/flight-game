// hud.js: everything bolted to the glass — the lit instrument panel with
// moving needles, compass strip, score/fuel/wind readouts, target arrow,
// landing indicator, and the title / how-to / win / loss / pause screens.

import { VIEW, ROUTES, RUNWAY, LANDING, COLOURS, M_TO_FT } from './config.js';
import { compassPoint, wrapDeg, angleDiffDeg } from './world.js';
import { targetInfo } from './game.js';
import { roundRect } from './render.js';

const PANEL_TOP = VIEW.height - 124;

// Buttons are computed in one place so drawing and clicking never disagree.
export function buttonsFor(game) {
  const buttons = [];
  if (game.mode === 'title' || game.mode === 'howto') {
    ROUTES.forEach((route, i) => {
      buttons.push({
        id: `route-${i}`, x: 190 + i * 310, y: 470, w: 290, h: 118,
        locked: i + 1 > game.unlocked,
      });
    });
    buttons.push({ id: 'start', x: 490, y: 606, w: 300, h: 62 });
    buttons.push({ id: 'howto', x: 1010, y: 24, w: 226, h: 46 });
  } else if (game.mode === 'win') {
    if (game.routeIndex + 1 < ROUTES.length) {
      buttons.push({ id: 'next', x: 330, y: 512, w: 290, h: 58 });
    }
    buttons.push({ id: 'again', x: 660, y: 512, w: 290, h: 58 });
    buttons.push({ id: 'title', x: 970, y: 512, w: 226, h: 58 });
  } else if (game.mode === 'loss') {
    buttons.push({ id: 'again', x: 330, y: 512, w: 290, h: 58 });
    buttons.push({ id: 'title', x: 660, y: 512, w: 290, h: 58 });
  } else if (game.mode === 'paused') {
    buttons.push({ id: 'resume', x: 490, y: 380, w: 300, h: 58 });
    buttons.push({ id: 'again', x: 490, y: 452, w: 300, h: 58 });
    buttons.push({ id: 'title', x: 490, y: 524, w: 300, h: 58 });
  }
  return buttons;
}

export function drawHud(ctx, game) {
  if (game.mode === 'title' || game.mode === 'howto') {
    drawTitle(ctx, game);
    return;
  }
  drawCompass(ctx, game);
  drawMissionBox(ctx, game);
  drawShipBox(ctx, game);
  drawTargetArrow(ctx, game);
  drawLandingIndicator(ctx, game);
  drawMessage(ctx, game);
  drawWarnings(ctx, game);
  drawControlsHint(ctx);
  drawInstrumentPanel(ctx, game);
  if (game.mode === 'win') drawWin(ctx, game);
  if (game.mode === 'loss') drawLoss(ctx, game);
  if (game.mode === 'paused') drawPaused(ctx, game);
}

// ------------------------------------------------------------- top-of-glass

function drawCompass(ctx, game) {
  const p = game.plane;
  const x0 = 400, x1 = 880, y = 16, h = 40;
  ctx.fillStyle = 'rgba(16,34,46,0.72)';
  roundRect(ctx, x0, y, x1 - x0, h, 10); ctx.fill();
  ctx.save();
  roundRect(ctx, x0, y, x1 - x0, h, 10); ctx.clip();
  const pxPerDeg = 4.4;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 10) {
    const rel = angleDiffDeg(deg, p.heading);
    if (Math.abs(rel) > 56) continue;
    const x = CX() + rel * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#ffd27a' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y + h - 4);
    ctx.lineTo(x, y + h - (major ? 15 : 10));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = deg % 90 === 0 ? '#ffb43a' : '#eaf4fa';
      ctx.font = `800 ${deg % 90 === 0 ? 19 : 14}px system-ui, sans-serif`;
      const label = deg % 90 === 0 ? compassPoint(deg) : String(deg / 10).padStart(2, '0');
      ctx.fillText(label, x, y + 13);
    }
  }
  // Target diamond rides the strip.
  const info = targetInfo(game);
  if (info && Math.abs(info.relative) <= 56) {
    const x = CX() + info.relative * pxPerDeg;
    ctx.fillStyle = '#ff8c1e';
    ctx.beginPath();
    ctx.moveTo(x, y + 3); ctx.lineTo(x + 7, y + 11); ctx.lineTo(x, y + 19); ctx.lineTo(x - 7, y + 11);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Fixed lubber line: your heading, dead centre.
  ctx.fillStyle = '#ff5147';
  ctx.beginPath();
  ctx.moveTo(CX() - 8, y - 2); ctx.lineTo(CX() + 8, y - 2); ctx.lineTo(CX(), y + 9);
  ctx.closePath(); ctx.fill();
}

function drawMissionBox(ctx, game) {
  const m = game.mission;
  if (!m) return;
  ctx.fillStyle = 'rgba(16,34,46,0.72)';
  roundRect(ctx, 18, 16, 300, 104, 12); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd27a';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(m.route.name.toUpperCase(), 36, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`SCORE ${m.score}`, 36, 80);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillStyle = '#bfe6ef';
  const rings = m.ringIndex >= m.route.rings.length
    ? 'RINGS ✓ — LAND!'
    : `RINGS ${m.ringIndex}/${m.route.rings.length}`;
  ctx.fillText(`${rings}   ·   ${formatTime(m.elapsed)}`, 36, 106);
}

function drawShipBox(ctx, game) {
  const m = game.mission;
  if (!m) return;
  const x = VIEW.width - 332;
  ctx.fillStyle = 'rgba(16,34,46,0.72)';
  roundRect(ctx, x, 16, 314, 104, 12); ctx.fill();
  ctx.textAlign = 'left';
  bar(ctx, x + 18, 34, 182, 15, m.fuel / 100, m.fuel < 22 ? COLOURS.bad : COLOURS.amber);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`FUEL ${Math.round(m.fuel)}%`, x + 208, 47);
  bar(ctx, x + 18, 60, 182, 15, m.hull / 100, m.hull < 35 ? COLOURS.bad : COLOURS.good);
  ctx.fillText(`HULL ${Math.round(m.hull)}%`, x + 208, 73);
  // Wind: arrow shows where the air pushes you, label says where it is from.
  const wind = m.route.wind;
  const driftDeg = wrapDeg((Math.atan2(wind.eastKt, wind.northKt) * 180) / Math.PI);
  const rel = angleDiffDeg(driftDeg, game.plane.heading);
  ctx.save();
  ctx.translate(x + 34, 98);
  ctx.rotate((rel * Math.PI) / 180);
  ctx.fillStyle = '#7fd4d9';
  ctx.beginPath();
  ctx.moveTo(0, -13); ctx.lineTo(7, 4); ctx.lineTo(0, 0); ctx.lineTo(-7, 4);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#bfe6ef';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`WIND ${wind.label}`, x + 54, 104);
}

function bar(ctx, x, y, w, h, fraction, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = colour;
  const filled = Math.max(h, w * clamp(fraction, 0, 1));
  if (fraction > 0.01) { roundRect(ctx, x, y, filled, h, h / 2); ctx.fill(); }
}

function drawTargetArrow(ctx, game) {
  const info = targetInfo(game);
  if (!info || game.mode !== 'flying') return;
  const cx = CX(), cy = 96;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((info.relative * Math.PI) / 180);
  ctx.fillStyle = info.target.kind === 'ring' ? '#ff8c1e' : COLOURS.good;
  ctx.strokeStyle = 'rgba(16,34,46,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -24); ctx.lineTo(14, 12); ctx.lineTo(0, 4); ctx.lineTo(-14, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  const distText = info.dist >= 1000
    ? `${(info.dist / 1000).toFixed(1)} km`
    : `${Math.round(info.dist)} m`;
  const label = info.target.kind === 'ring'
    ? `RING ${info.target.index + 1} · ${distText}`
    : `RUNWAY 36 · ${distText}`;
  ctx.font = '800 18px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 26;
  ctx.fillStyle = 'rgba(16,34,46,0.72)';
  roundRect(ctx, cx - w / 2, cy + 22, w, 30, 15); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 38);
}

// On final, a plain-English landing check: speed, sink, alignment, height.
function drawLandingIndicator(ctx, game) {
  const info = targetInfo(game);
  if (!info || info.target.kind !== 'runway' || info.dist > 1700 || game.mode !== 'flying') return;
  const p = game.plane;
  const headingOff = Math.abs(angleDiffDeg(p.heading, RUNWAY.headingDeg));
  const heightAbove = Math.max(0, Math.round((p.y - RUNWAY.elevation) * M_TO_FT));
  const checks = [
    ['SPEED', `${Math.round(p.speedKt)} kt`, p.speedKt <= LANDING.maxSpeedKt],
    ['SINK', `${Math.abs(Math.round(p.vy * 196.85))} fpm`, p.vy >= -LANDING.maxSink],
    ['ALIGN', `${Math.round(headingOff)}° off`, headingOff <= LANDING.maxHeadingOffDeg],
    ['HEIGHT', `${heightAbove} ft`, true],
  ];
  const allGood = checks.every((c) => c[2]);
  const x = VIEW.width - 308, y = 196, w = 290, h = 168;
  ctx.fillStyle = 'rgba(16,34,46,0.8)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = allGood ? COLOURS.good : COLOURS.amber;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = allGood ? COLOURS.good : COLOURS.amberSoft;
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(allGood ? '✓ LANDING: GOOD' : 'LANDING CHECK', x + 20, y + 28);
  ctx.font = '700 19px system-ui, sans-serif';
  checks.forEach(([name, value, ok], i) => {
    const rowY = y + 62 + i * 27;
    ctx.fillStyle = ok ? COLOURS.good : COLOURS.bad;
    ctx.fillText(ok ? '✓' : '✗', x + 20, rowY);
    ctx.fillStyle = '#bfe6ef';
    ctx.fillText(name, x + 48, rowY);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 20, rowY);
    ctx.textAlign = 'left';
  });
}

function drawMessage(ctx, game) {
  if (!game.message || game.time > game.message.until) return;
  ctx.font = '900 30px system-ui, sans-serif';
  const w = ctx.measureText(game.message.text).width + 48;
  ctx.fillStyle = 'rgba(16,34,46,0.78)';
  roundRect(ctx, CX() - w / 2, 158, w, 50, 16); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(game.message.text, CX(), 184);
}

function drawWarnings(ctx, game) {
  const p = game.plane, m = game.mission;
  if (!m || game.mode !== 'flying') return;
  const warnings = [];
  if (p.stalled) warnings.push(['⚠ STALL — NOSE DOWN, ADD POWER', COLOURS.bad]);
  if (m.engineOut) warnings.push(['⚠ ENGINE OUT — GLIDE TO THE RUNWAY', COLOURS.bad]);
  else if (m.fuel < 18) warnings.push(['⚠ LOW FUEL', COLOURS.amber]);
  if (p.inCloud) warnings.push(['TURBULENCE!', '#7fd4d9']);
  warnings.forEach(([text, colour], i) => {
    if (Math.floor(game.time * 2.4) % 2 === 0 && colour === COLOURS.bad) return;
    ctx.font = '900 24px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 40;
    const y = 222 + i * 44;
    ctx.fillStyle = 'rgba(40,10,10,0.72)';
    roundRect(ctx, CX() - w / 2, y, w, 38, 12); ctx.fill();
    ctx.fillStyle = colour;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, CX(), y + 20);
  });
}

function drawControlsHint(ctx) {
  const text = '←→ bank · ↑↓ climb/descend · W/S throttle · SPACE boost · P pause · R restart';
  ctx.font = '600 15px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(16,34,46,0.55)';
  roundRect(ctx, 18, PANEL_TOP - 40, w, 28, 14); ctx.fill();
  ctx.fillStyle = 'rgba(234,244,250,0.92)';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, PANEL_TOP - 25);
}

// ---------------------------------------------------------- instrument panel

function drawInstrumentPanel(ctx, game) {
  const p = game.plane, m = game.mission;
  const grad = ctx.createLinearGradient(0, PANEL_TOP, 0, VIEW.height);
  grad.addColorStop(0, '#22384a');
  grad.addColorStop(0.12, COLOURS.panel);
  grad.addColorStop(1, '#0d1822');
  ctx.fillStyle = grad;
  ctx.fillRect(0, PANEL_TOP, VIEW.width, VIEW.height - PANEL_TOP);
  ctx.fillStyle = COLOURS.amber;
  ctx.fillRect(0, PANEL_TOP, VIEW.width, 3);
  // Rivets along the panel edge.
  ctx.fillStyle = '#43596b';
  for (let x = 24; x < VIEW.width; x += 64) {
    ctx.beginPath(); ctx.arc(x, PANEL_TOP + 14, 3, 0, Math.PI * 2); ctx.fill();
  }

  const altFt = Math.max(0, Math.round(p.y * M_TO_FT));
  const gauges = [
    { label: 'ALT', unit: 'ft', value: altFt, min: 0, max: 3000, text: String(altFt) },
    { label: 'SPD', unit: 'kt', value: p.speedKt, min: 0, max: 180, text: String(Math.round(p.speedKt)) },
    { label: 'HDG', unit: compassPoint(p.heading), value: p.heading, min: 0, max: 360, text: `${String(Math.round(p.heading)).padStart(3, '0')}°` },
    { label: 'FUEL', unit: '%', value: m ? m.fuel : 0, min: 0, max: 100, text: String(Math.round(m ? m.fuel : 0)) },
  ];
  gauges.forEach((gauge, i) => drawGauge(ctx, 118 + i * 148, PANEL_TOP + 66, 52, gauge));

  // Big digital readouts: ALT / SPD / HDG, readable at a glance.
  const digitals = [
    ['ALT', `${altFt}`, 'ft'],
    ['SPD', `${Math.round(p.speedKt)}`, 'kt'],
    ['HDG', `${String(Math.round(p.heading)).padStart(3, '0')}°`, compassPoint(p.heading)],
  ];
  digitals.forEach(([label, value, unit], i) => {
    const x = 716 + i * 150, y = PANEL_TOP + 26, w = 138, h = 74;
    ctx.fillStyle = '#05090d';
    roundRect(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = '#35506a'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 10); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7fa8c4';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(label, x + w / 2, y + 20);
    ctx.fillStyle = COLOURS.amber;
    ctx.font = '900 37px ui-monospace, Menlo, monospace';
    ctx.fillText(value, x + w / 2 - 8, y + 58);
    ctx.fillStyle = '#ffd27a';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(unit, x + w - 34, y + 58);
  });

  drawThrottleQuadrant(ctx, game);
}

function drawGauge(ctx, cx, cy, r, { label, unit, value, min, max, text }) {
  // Bezel and lit face.
  ctx.fillStyle = '#0a1219';
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.fill();
  const face = ctx.createRadialGradient(cx, cy - 8, 6, cx, cy, r);
  face.addColorStop(0, '#fff3d6');
  face.addColorStop(0.75, '#ffe3ae');
  face.addColorStop(1, '#f2c879');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLOURS.amber;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

  const startAng = Math.PI * 0.75, sweep = Math.PI * 1.5;
  ctx.strokeStyle = '#5a4326';
  for (let i = 0; i <= 10; i++) {
    const ang = startAng + (i / 10) * sweep;
    const inner = i % 5 === 0 ? r - 13 : r - 8;
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * (r - 3), cy + Math.sin(ang) * (r - 3));
    ctx.stroke();
  }
  // Needle.
  const fraction = clamp((value - min) / (max - min), 0, 1);
  const needleAng = startAng + fraction * sweep;
  ctx.strokeStyle = '#c22e22';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleAng) * 9, cy - Math.sin(needleAng) * 9);
  ctx.lineTo(cx + Math.cos(needleAng) * (r - 12), cy + Math.sin(needleAng) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = '#26313b';
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a4326';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(label, cx, cy - r + 22);
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(unit, cx, cy - r + 37);
  ctx.fillStyle = '#26313b';
  ctx.font = '900 19px ui-monospace, Menlo, monospace';
  ctx.fillText(text, cx, cy + r - 9);
}

function drawThrottleQuadrant(ctx, game) {
  const p = game.plane, m = game.mission;
  const x = 1186, top = PANEL_TOP + 24, h = 76;
  ctx.fillStyle = '#05090d';
  roundRect(ctx, x - 26, top - 6, 66, h + 26, 10); ctx.fill();
  ctx.strokeStyle = '#35506a'; ctx.lineWidth = 2;
  roundRect(ctx, x - 26, top - 6, 66, h + 26, 10); ctx.stroke();
  ctx.strokeStyle = '#43596b';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, top + h); ctx.lineTo(x, top); ctx.stroke();
  const leverY = top + h - p.throttle * h;
  ctx.strokeStyle = '#c8d2da';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x, top + h); ctx.lineTo(x, leverY); ctx.stroke();
  ctx.fillStyle = COLOURS.postRed;
  ctx.beginPath(); ctx.arc(x, leverY, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7fa8c4';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', x, top + h + 17);

  // Warning lamps.
  const lamps = [
    ['STALL', p.stalled, COLOURS.bad],
    ['FUEL', m && m.fuel < 18, COLOURS.amber],
    ['BOOST', p.boost, '#4dc3ff'],
  ];
  lamps.forEach(([label, lit, colour], i) => {
    const lx = 640, ly = PANEL_TOP + 36 + i * 32;
    ctx.fillStyle = lit ? colour : '#26313b';
    if (lit) { ctx.shadowColor = colour; ctx.shadowBlur = 12; }
    ctx.beginPath(); ctx.arc(lx, ly, 8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lit ? '#ffffff' : '#5d7488';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, lx + 14, ly + 4);
  });
}

// -------------------------------------------------------------------- screens

function drawTitle(ctx, game) {
  // Soft vignette so the title reads over the bright sea.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(10,35,55,0.42)');
  grad.addColorStop(0.4, 'rgba(10,35,55,0.05)');
  grad.addColorStop(1, 'rgba(10,35,55,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(6,30,48,0.65)';
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('ARCHIPELAGO POST', CX(), 118);
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#ffd27a';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('✉  I S L A N D   H O P P E R  ✉', CX(), 164);
  ctx.fillStyle = '#eaf4fa';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('Fly the mail through every glowing ring, then land on Post Island.', CX(), 202);

  for (const button of buttonsFor(game)) {
    if (button.id.startsWith('route-')) drawRouteCard(ctx, game, button);
  }
  drawButton(ctx, { x: 490, y: 606, w: 300, h: 62 }, '▶  START FLIGHT', true);
  drawButton(ctx, { x: 1010, y: 24, w: 226, h: 46 }, game.mode === 'howto' ? '✕ CLOSE' : 'HOW TO PLAY', false);

  if (game.mode === 'howto') drawHowTo(ctx);
}

function drawRouteCard(ctx, game, button) {
  const index = Number(button.id.split('-')[1]);
  const route = ROUTES[index];
  const selected = game.routeIndex === index;
  ctx.fillStyle = selected ? 'rgba(255,140,30,0.92)' : 'rgba(16,34,46,0.82)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 16); ctx.fill();
  ctx.strokeStyle = selected ? '#ffd27a' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = selected ? 3.4 : 1.8;
  roundRect(ctx, button.x, button.y, button.w, button.h, 16); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = selected ? '#2a1602' : '#ffd27a';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(button.locked ? `🔒 ${route.name}` : route.name, button.x + 20, button.y + 36);
  ctx.fillStyle = selected ? '#4a2c08' : '#d7ecf5';
  ctx.font = '600 15.5px system-ui, sans-serif';
  wrapText(ctx, button.locked ? 'Deliver the previous route to unlock this one.' : route.blurb,
    button.x + 20, button.y + 62, button.w - 40, 20);
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(`${route.rings.length} rings · wind ${route.wind.label} · fuel ${route.fuel}%`,
    button.x + 20, button.y + button.h - 16);
}

function drawHowTo(ctx) {
  const x = 300, y = 216, w = 680, h = 238;
  ctx.fillStyle = 'rgba(13,28,40,0.94)';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = COLOURS.amber; ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd27a';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('HOW TO FLY THE MAIL', x + 32, y + 42);
  const lines = [
    ['← →  or  A / D', 'bank and turn'],
    ['↑ / ↓', 'climb and descend'],
    ['W / S', 'throttle up / down'],
    ['Mouse', 'gentle steering (move to steer)'],
    ['SPACE or hold click', 'boost — fast, but thirsty'],
    ['P pause · R restart · Enter start', ''],
  ];
  ctx.font = '700 19px system-ui, sans-serif';
  lines.forEach(([keys, what], i) => {
    const rowY = y + 80 + i * 27;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(keys, x + 32, rowY);
    ctx.fillStyle = '#bfe6ef';
    ctx.fillText(what, x + 330, rowY);
  });
}

function drawWin(ctx, game) {
  const r = game.result;
  dim(ctx);
  const x = 290, y = 92, w = 700, h = 452;
  card(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.good;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('✉ MAIL DELIVERED!', CX(), y + 62);
  // Stars.
  for (let i = 0; i < 3; i++) {
    drawStar(ctx, CX() + (i - 1) * 92, y + 122, 36, i < r.stars);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`${r.total} POINTS`, CX(), y + 196);
  const rows = [
    [`Rings ${r.rings}/${r.ringsTotal}`, r.ringScore],
    ['Smooth landing', r.landingBonus],
    ['Time bonus', r.timeBonus],
    [`Fuel left ${r.fuelLeft}%`, r.fuelBonus],
    [`Hull ${r.hullLeft}%`, r.hullBonus],
  ];
  ctx.font = '700 21px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const rowY = y + 238 + i * 32;
    ctx.fillStyle = '#bfe6ef';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 150, rowY);
    ctx.fillStyle = '#ffd27a';
    ctx.textAlign = 'right';
    ctx.fillText(`+${value}`, x + w - 150, rowY);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d7ecf5';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(`Flight time ${formatTime(r.elapsed)}`, CX(), y + 238 + rows.length * 32 + 6);
  if (game.routeIndex + 1 < ROUTES.length) {
    drawButton(ctx, { x: 330, y: 512, w: 290, h: 58 }, 'NEXT ROUTE ▶', true);
    drawButton(ctx, { x: 660, y: 512, w: 290, h: 58 }, 'FLY AGAIN', false);
  } else {
    drawButton(ctx, { x: 660, y: 512, w: 290, h: 58 }, 'FLY AGAIN', true);
  }
  drawButton(ctx, { x: 970, y: 512, w: 226, h: 58 }, 'TITLE', false);
}

function drawLoss(ctx, game) {
  const r = game.result;
  dim(ctx);
  const x = 290, y = 118, w = 700, h = 372;
  card(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.bad;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('MAIL LOST', CX(), y + 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 23px system-ui, sans-serif';
  wrapText(ctx, r.reason, CX(), y + 116, w - 120, 32, true);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#bfe6ef';
  ctx.fillText(`Rings ${r.rings}/${r.ringsTotal}   ·   Score ${r.total}   ·   Time ${formatTime(r.elapsed)}`,
    CX(), y + 226);
  ctx.fillStyle = '#ffd27a';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('The islanders are patient. The mail must go through!', CX(), y + 272);
  drawButton(ctx, { x: 330, y: 512, w: 290, h: 58 }, '↻ RETRY ROUTE', true);
  drawButton(ctx, { x: 660, y: 512, w: 290, h: 58 }, 'TITLE', false);
}

function drawPaused(ctx) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', CX(), 330);
  drawButton(ctx, { x: 490, y: 380, w: 300, h: 58 }, '▶ RESUME', true);
  drawButton(ctx, { x: 490, y: 452, w: 300, h: 58 }, '↻ RESTART ROUTE', false);
  drawButton(ctx, { x: 490, y: 524, w: 300, h: 58 }, 'TITLE', false);
}

function drawButton(ctx, { x, y, w, h }, label, primary) {
  ctx.fillStyle = primary ? '#ff8c1e' : 'rgba(16,34,46,0.85)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = primary ? '#ffd27a' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.fillStyle = primary ? '#2a1602' : '#ffffff';
  ctx.font = `900 ${h > 52 ? 25 : 19}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(8,24,38,0.45)';
  ctx.fillRect(0, 0, VIEW.width, PANEL_TOP);
}

function card(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,28,40,0.93)';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = COLOURS.amber;
  ctx.lineWidth = 2.6;
  roundRect(ctx, x, y, w, h, 20); ctx.stroke();
}

function drawStar(ctx, cx, cy, r, lit) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  if (lit) {
    ctx.save();
    ctx.shadowColor = '#ffb43a';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#ffb43a';
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, centred = false) {
  const words = text.split(' ');
  let line = '', row = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, centred ? x : x, y + row * lineHeight);
      line = word; row += 1;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, y + row * lineHeight);
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function CX() { return VIEW.width / 2; }

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
