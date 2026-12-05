// KESTREL REACH: The Last Survey — the screenshot scenes behind ?shot=start|play|scan|end. Each
// one plays the real rules forward from a fresh world for a fixed number of
// steps, steered by an autopilot that flies to the nearest uncharted world,
// slows down and focuses its scan, and detours to refuel when the tanks run
// low — so the frame is what a real game looks like, and the same seed always
// gives the same frame.

import { SCAN, STATION } from './config.js';
import { steerTo } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 22;
const SCAN_SECONDS = 60;
const END_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 60;

/** The nearest world not yet charted, or null when the survey is done. */
function nearestWorld(state) {
  let target = null;
  let best = Infinity;
  for (const planet of state.planets) {
    if (planet.scanned) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < best) {
      best = d;
      target = planet;
    }
  }
  return target;
}

/** The nearest place that refuels: Karga, or home station Solace. */
function nearestRefuel(state) {
  const karga = state.planets.find((p) => p.refuel);
  const dKarga = karga ? Math.hypot(karga.x - state.ship.x, karga.y - state.ship.y) : Infinity;
  const dStation = Math.hypot(STATION.x - state.ship.x, STATION.y - state.ship.y);
  return dKarga < dStation ? karga : null;
}

/**
 * The autopilot's controls for one step: where to thrust and whether to focus
 * the scan. It flees the star's flare, repairs at Solace when the hull is
 * hurt, refuels when the tanks run low, and otherwise charts the nearest
 * uncharted world.
 */
function autopilot(state) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);

  // Flee the flare: thrust straight away from the star.
  if (state.inFlare) {
    const dx = ship.x - 640;
    const dy = ship.y - 360;
    const d = Math.hypot(dx, dy) || 1;
    return { tx: dx / d, ty: dy / d, scan: false };
  }

  // A hurt hull goes home to Solace for a patch.
  if (state.hull < 35) {
    const d = Math.hypot(STATION.x - ship.x, STATION.y - ship.y);
    if (d > 60) {
      const steer = steerTo(state, STATION.x, STATION.y);
      return { tx: steer.tx, ty: steer.ty, scan: false };
    }
    return { tx: 0, ty: 0, scan: false };
  }

  // Low tanks go to the nearest refuel point and wait there.
  if (state.fuel < 35) {
    const point = nearestRefuel(state);
    const tx = point ? point.x : STATION.x;
    const ty = point ? point.y : STATION.y;
    const d = Math.hypot(tx - ship.x, ty - ship.y);
    if (d > 70) {
      const steer = steerTo(state, tx, ty);
      return { tx: steer.tx, ty: steer.ty, scan: false };
    }
    return { tx: 0, ty: 0, scan: false };
  }

  const target = nearestWorld(state);
  if (!target) return { tx: 0, ty: 0, scan: false };

  // In range and slow: hold still and focus the scan.
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  if (dist < target.radius + SCAN.range && speed < SCAN.maxSpeed) {
    return { tx: 0, ty: 0, scan: true };
  }

  // Approach: aim for a point just inside the scan ring, not the centre.
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  const ax = target.x - (dx / d) * (target.radius + 42);
  const ay = target.y - (dy / d) * (target.radius + 42);
  const steer = steerTo(state, ax, ay);
  return { tx: steer.tx, ty: steer.ty, scan: false };
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, { tx: 0, ty: 0, scan: false });
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'scan') {
    // Fly until a scan is well under way, then freeze the frame mid-ring.
    for (let i = 0; i < SCAN_SECONDS / SAMPLE; i += 1) {
      world.step(SAMPLE, autopilot(state));
      if (state.scanTarget && state.scanTarget.scan > SCAN.seconds * 0.55) break;
      if (state.status !== 'playing') break;
    }
    return { screen: state.status === 'won' ? SCREEN_WIN : SCREEN_PLAY, best: world.credits() };
  }

  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / SAMPLE; i += 1) {
      world.step(SAMPLE, autopilot(state));
      if (state.status !== 'playing') break;
    }
    const over = state.status === 'lost';
    return { screen: over ? SCREEN_OVER : SCREEN_WIN, best: world.credits() };
  }

  // play: a good stretch of real play — a few worlds charted, the log filling.
  for (let i = 0; i < PLAY_SECONDS / SAMPLE; i += 1) {
    world.step(SAMPLE, autopilot(state));
    if (state.status !== 'playing') break;
  }
  return { screen: state.status === 'won' ? SCREEN_WIN : state.status === 'lost' ? SCREEN_OVER : SCREEN_PLAY, best: world.credits() };
}
