// KESTREL REACH: The Last Survey — the renderer: paints the chart on a 2D canvas. The logical
// chart is always 1280x720; the canvas scales it to the window (letterboxed).
// Starfield, nebulae and planet surfaces all come from the seed, so a shot
// with the same seed always paints the same frame.

import { FIELD, FONT, FONT_MONO, PALETTE, SCAN, STAR, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** A tiny string hash, for per-planet surface seeds. */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const rand = mulberry(seed);

  // The starfield: three layers, the far ones dimmer and smaller.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [150, 90, 50][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rand() * FIELD.width,
        y: rand() * FIELD.height,
        r: [0.7, 1.2, 1.9][layer] * (0.6 + rand() * 0.8),
        a: [0.45, 0.7, 1][layer],
        tw: rand() * Math.PI * 2,
        warm: rand() < 0.18,
      });
    }
  }
  // Three soft nebulae, fixed by the seed.
  const nebulae = [];
  for (let i = 0; i < 3; i += 1) {
    nebulae.push({
      x: rand() * FIELD.width,
      y: rand() * FIELD.height,
      r: 180 + rand() * 160,
      colour: [PALETTE.nebulaViolet, PALETTE.nebulaTeal, PALETTE.nebulaAmber][i],
    });
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function frame() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return { scale, ox, oy };
  }

  function text(str, x, y, size, colour, align = 'left', font = FONT, weight = '') {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, alpha = 0.78) {
    ctx.fillStyle = `rgba(10, 16, 32, ${alpha})`;
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, colour, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = colour;
    if (frac > 0) {
      ctx.beginPath();
      ctx.roundRect(x, y, w * Math.max(0, Math.min(1, frac)), h, 4);
      ctx.fill();
    }
    text(label, x + 6, y + h / 2 + 0.5, 10, '#0b1020', 'left', FONT, '700');
  }

  function drawStarfield(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.space);
    g.addColorStop(1, PALETTE.spaceDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, n.colour);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of stars) {
      const twinkle = 0.75 + 0.25 * Math.sin(time * 1.4 + s.tw);
      ctx.globalAlpha = s.a * twinkle;
      ctx.fillStyle = s.warm ? '#ffe9c4' : '#dfe9ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(time) {
    // The flare's reach, a faint warning ring.
    ctx.strokeStyle = 'rgba(255, 120, 60, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + 0.05 * Math.sin(time * 2.2);
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 200, 110, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(STAR.x - 8, STAR.y - 8, 0, STAR.x, STAR.y, STAR.radius * pulse);
    core.addColorStop(0, '#fffbe8');
    core.addColorStop(0.6, PALETTE.starCore);
    core.addColorStop(1, PALETTE.starGlow);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    text('KESTREL PRIME', STAR.x, STAR.y + STAR.radius + 16, 11, PALETTE.muted, 'center', FONT, '600');
  }

  function drawPlanet(planet, time) {
    const prand = mulberry(hash(planet.name) + seed);
    // A ring, if it has one: the back half first, the front half after the disc.
    if (planet.ring) {
      ctx.save();
      ctx.translate(planet.x, planet.y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const grad = ctx.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.4, planet.radius * 0.1,
      planet.x, planet.y, planet.radius,
    );
    grad.addColorStop(0, planet.accent);
    grad.addColorStop(0.45, planet.colour);
    grad.addColorStop(1, planet.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface: bands on the giants, craters on the rocky worlds.
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    if (planet.kind === 'gas giant') {
      for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
        const y = planet.y - planet.radius + (i + 0.5) * (planet.radius * 2) / 4;
        ctx.fillRect(planet.x - planet.radius, y - 4, planet.radius * 2, 8);
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let i = 0; i < 5; i += 1) {
        const a = prand() * Math.PI * 2;
        const d = prand() * planet.radius * 0.62;
        ctx.beginPath();
        ctx.arc(planet.x + Math.cos(a) * d, planet.y + Math.sin(a) * d, 2.5 + prand() * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    if (planet.ring) {
      ctx.save();
      ctx.translate(planet.x, planet.y);
      ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(220, 200, 160, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }
    // Scan ring: a dashed circle while it is a target, a green seal once charted.
    if (planet.scanned) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(160, 200, 240, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, planet.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Label: name, what it holds, and a surveyed tick.
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    text(planet.name.toUpperCase(), planet.x, planet.y - planet.radius - 22, 12, PALETTE.text, 'center', FONT, '700');
    const reward = planet.ore && planet.data
      ? `ORE ${planet.ore} · DATA ${planet.data}`
      : planet.ore ? `ORE ${planet.ore}` : `DATA ${planet.data}`;
    text(planet.scanned ? '✓ SURVEYED' : reward, planet.x, planet.y - planet.radius - 8, 10, planet.scanned ? PALETTE.green : PALETTE.muted, 'center', FONT_MONO);
    ctx.shadowBlur = 0;
  }

  function drawStation() {
    ctx.save();
    ctx.translate(STATION.x, STATION.y);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * STATION.radius * 0.55, Math.sin(a) * STATION.radius * 0.55);
      ctx.lineTo(Math.cos(a) * STATION.radius, Math.sin(a) * STATION.radius);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    text('SOLACE STATION', STATION.x, STATION.y - STATION.radius - 22, 12, PALETTE.text, 'center', FONT, '700');
    text('HOME · REFUEL · REPAIR', STATION.x, STATION.y - STATION.radius - 8, 10, PALETTE.muted, 'center', FONT_MONO);
    ctx.shadowBlur = 0;
  }

  function drawAsteroid(rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#8a7a68';
    ctx.strokeStyle = '#5d5044';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < rock.points.length; i += 1) {
      const a = (i / rock.points.length) * Math.PI * 2;
      const r = rock.radius * rock.points[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(state, time) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // Engine glow and trail while burning.
    if (state.thrustLevel > 0) {
      const len = 26 + state.thrustLevel * 18 + Math.sin(time * 40) * 4;
      const grad = ctx.createLinearGradient(0, 0, -Math.cos(ship.angle) * len, -Math.sin(ship.angle) * len);
      grad.addColorStop(0, 'rgba(127, 212, 255, 0.9)');
      grad.addColorStop(1, 'rgba(127, 212, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(ship.angle) * 10 - Math.sin(ship.angle) * 4, -Math.sin(ship.angle) * 10 + Math.cos(ship.angle) * 4);
      ctx.lineTo(-Math.cos(ship.angle) * len, -Math.sin(ship.angle) * len);
      ctx.lineTo(-Math.cos(ship.angle) * 10 + Math.sin(ship.angle) * 4, -Math.sin(ship.angle) * 10 - Math.cos(ship.angle) * 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.rotate(ship.angle + Math.PI / 2);
    // Invulnerability blink after a hit.
    if (state.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    // The Halcyon: a sleek survey hull, white with an orange spine.
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = '#b8c4d4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(9, 6);
    ctx.lineTo(5, 12);
    ctx.lineTo(-5, 12);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(4, 4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(0, -2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawWaypoint(state, time) {
    const wp = state.waypoint;
    if (!wp) return;
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(wp.x, wp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 6 + 2 * Math.sin(time * 5);
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wp.x - pulse, wp.y);
    ctx.lineTo(wp.x + pulse, wp.y);
    ctx.moveTo(wp.x, wp.y - pulse);
    ctx.lineTo(wp.x, wp.y + pulse);
    ctx.stroke();
  }

  function drawScan(state) {
    const target = state.scanTarget;
    if (!target || state.status !== 'playing') return;
    const frac = target.scan / SCAN.seconds;
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 18, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    text(`SCANNING ${target.name.toUpperCase()} — ${Math.floor(frac * 100)}%`, target.x, target.y + target.radius + 34, 12, PALETTE.scanRing, 'center', FONT, '700');
    ctx.shadowBlur = 0;
  }

  function drawHud(state, screen) {
    // Top bar: mission, fuel and hull, and the resource figures.
    panel(12, 10, FIELD.width - 24, 52, 0.78);
    text('KESTREL REACH', 26, 28, 15, PALETTE.text, 'left', FONT, '800');
    text('THE LAST SURVEY', 26, 46, 10, PALETTE.muted, 'left', FONT_MONO);
    const fuelLow = state.fuel < 25;
    const fuelColour = fuelLow && Math.floor(state.time * 3) % 2 === 0 ? PALETTE.red : PALETTE.fuel;
    bar(300, 20, 170, 16, state.fuel / 100, fuelColour, `FUEL ${Math.ceil(state.fuel)}`);
    bar(300, 42, 170, 16, state.hull / 100, PALETTE.hull, `HULL ${Math.ceil(state.hull)}`);
    const ore = state.ore;
    const data = state.data;
    const credits = ore * 10 + data * 15;
    text(`ORE ${ore}`, 500, 30, 13, PALETTE.gold, 'left', FONT_MONO, '700');
    text(`DATA ${data}`, 580, 30, 13, PALETTE.cyan, 'left', FONT_MONO, '700');
    text(`CREDITS ${credits}`, 670, 30, 13, PALETTE.text, 'left', FONT_MONO, '700');
    const done = state.planets.filter((p) => p.scanned).length;
    text(`SURVEY ${done}/8`, 820, 30, 13, done === 8 ? PALETTE.green : PALETTE.text, 'left', FONT_MONO, '700');
    text('M mute', FIELD.width - 34, 30, 11, PALETTE.muted, 'right', FONT_MONO);

    // Discovery log, right side.
    const logX = FIELD.width - 312;
    const logY = 74;
    const logH = 34 + state.log.length * 18;
    panel(logX, logY, 300, logH, 0.72);
    text('DISCOVERY LOG', logX + 12, logY + 16, 11, PALETTE.gold, 'left', FONT, '700');
    state.log.forEach((line, i) => {
      text(line, logX + 12, logY + 36 + i * 18, 11, i === 0 ? PALETTE.text : PALETTE.muted, 'left', FONT_MONO);
    });

    // Hints along the bottom.
    if (screen === SCREEN_PLAY) {
      text('WASD / arrows — thrust    ·    Click — set course    ·    Space — focus scan    ·    P — pause', FIELD.width / 2, FIELD.height - 16, 11, PALETTE.muted, 'center', FONT_MONO);
    }
    // Refuel and flare callouts, right by the ship.
    if (state.refuelling) {
      text('⛽ REFUELLING…', state.ship.x, state.ship.y - 30, 12, PALETTE.fuel, 'center', FONT, '700');
    }
    if (state.inFlare) {
      text('⚠ SOLAR FLARE — GET CLEAR', state.ship.x, state.ship.y - 30, 12, PALETTE.red, 'center', FONT, '700');
    }
  }

  function overlay(alpha) {
    ctx.fillStyle = `rgba(4, 7, 16, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function centrePanel(w, h) {
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h, 0.88);
    return { x, y, w, h };
  }

  function drawTitle(state, best) {
    overlay(0.42);
    const p = centrePanel(640, 380);
    text('KESTREL REACH', FIELD.width / 2, p.y + 62, 52, PALETTE.gold, 'center', FONT, '800');
    text('THE LAST SURVEY', FIELD.width / 2, p.y + 102, 15, PALETTE.cyan, 'center', FONT_MONO, '600');
    text('Pilot the survey vessel SS Halcyon. Chart all 8 worlds,', FIELD.width / 2, p.y + 152, 14, PALETTE.text, 'center');
    text('mind your fuel, and mind the rocks between them.', FIELD.width / 2, p.y + 174, 14, PALETTE.text, 'center');
    text('WASD / arrows — thrust      Click — set a course', FIELD.width / 2, p.y + 222, 13, PALETTE.muted, 'center', FONT_MONO);
    text('Slow down near a planet to scan it      Space — focus scan', FIELD.width / 2, p.y + 244, 13, PALETTE.muted, 'center', FONT_MONO);
    text('Refuel at Karga or Solace      P — pause      M — mute', FIELD.width / 2, p.y + 266, 13, PALETTE.muted, 'center', FONT_MONO);
    text('— PRESS SPACE OR CLICK TO LAUNCH —', FIELD.width / 2, p.y + 316, 14, PALETTE.text, 'center', FONT, '700');
    if (best > 0) text(`Best survey: ${best} credits`, FIELD.width / 2, p.y + 348, 12, PALETTE.muted, 'center', FONT_MONO);
  }

  function drawPaused() {
    overlay(0.55);
    text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, 40, PALETTE.text, 'center', FONT, '800');
    text('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 32, 14, PALETTE.muted, 'center', FONT_MONO);
  }

  function statsLines(state) {
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60).toString().padStart(2, '0');
    return [
      `Time ${mins}:${secs}`,
      `Helion ore ${state.ore}   ·   Survey data ${state.data}`,
      `Credits ${state.ore * 10 + state.data * 15}`,
      `Hull ${Math.ceil(state.hull)}%   ·   Fuel ${Math.ceil(state.fuel)}%`,
    ];
  }

  function drawOver(state, best) {
    overlay(0.55);
    const p = centrePanel(560, 330);
    text('MISSION FAILED', FIELD.width / 2, p.y + 56, 40, PALETTE.red, 'center', FONT, '800');
    text(state.loseReason, FIELD.width / 2, p.y + 100, 13, PALETTE.text, 'center');
    statsLines(state).forEach((line, i) => {
      text(line, FIELD.width / 2, p.y + 148 + i * 24, 13, PALETTE.muted, 'center', FONT_MONO);
    });
    const done = state.planets.filter((x) => x.scanned).length;
    text(`Worlds charted: ${done} of 8`, FIELD.width / 2, p.y + 256, 13, PALETTE.text, 'center', FONT_MONO);
    text('— PRESS SPACE OR CLICK TO FLY AGAIN —', FIELD.width / 2, p.y + 298, 13, PALETTE.text, 'center', FONT, '700');
    if (best > 0) text(`Best survey: ${best} credits`, FIELD.width / 2, p.y + 322, 11, PALETTE.muted, 'center', FONT_MONO);
  }

  function drawWin(state, best) {
    overlay(0.45);
    const p = centrePanel(600, 360);
    text('SURVEY COMPLETE', FIELD.width / 2, p.y + 56, 40, PALETTE.green, 'center', FONT, '800');
    text('The Kestrel Reach is charted. Every world answers.', FIELD.width / 2, p.y + 100, 14, PALETTE.text, 'center');
    statsLines(state).forEach((line, i) => {
      text(line, FIELD.width / 2, p.y + 150 + i * 24, 14, PALETTE.text, 'center', FONT_MONO);
    });
    text('All 8 worlds surveyed ✓', FIELD.width / 2, p.y + 262, 14, PALETTE.gold, 'center', FONT_MONO, '700');
    text('— PRESS SPACE OR CLICK TO FLY AGAIN —', FIELD.width / 2, p.y + 308, 13, PALETTE.text, 'center', FONT, '700');
    if (best > 0) text(`Best survey: ${best} credits`, FIELD.width / 2, p.y + 338, 11, PALETTE.muted, 'center', FONT_MONO);
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants. */
  function draw(state, screen, best) {
    frame();
    const time = state.time;
    drawStarfield(time);
    drawStar(time);
    for (const planet of state.planets) drawPlanet(planet, time);
    drawStation();
    for (const rock of state.asteroids) drawAsteroid(rock);
    drawWaypoint(state, time);
    drawShip(state, time);
    drawScan(state);
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_WIN) drawWin(state, best);
    // A red edge when the hull is critical.
    if (state.hull < 25 && state.status === 'playing') {
      const pulse = 0.12 + 0.08 * Math.sin(time * 4);
      ctx.strokeStyle = `rgba(255, 80, 60, ${pulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  return { draw };
}
