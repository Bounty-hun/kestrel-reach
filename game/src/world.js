// KESTREL REACH: The Last Survey — the world: the ship, the planets, the asteroids, the fuel and
// hull that make a route a decision, and the log of what was found. Pure
// simulation, no drawing and no input: the renderer paints `state`, the input
// module feeds `step` its controls, and `step` returns event bits.

import {
  ASTEROID, BELTS, FIELD, FUEL, HULL, LOG_LINES, PLANETS, PRICE, SCAN,
  SHIP, STAR, STATION,
} from './config.js';

export const EVENT_DISCOVERY = 1;
export const EVENT_DAMAGE = 2;
export const EVENT_WARNING = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_SCAN = 32;
export const EVENT_REFUEL = 64;

/** Steer toward a point: desired velocity scales down as we close in, so the ship arrives instead of orbiting it. Returns a thrust vector and whether we have arrived. */
export function steerTo(state, x, y) {
  const dx = x - state.ship.x;
  const dy = y - state.ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 26) {
    // Close in: brake to a stop.
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    if (speed < 12) return { tx: 0, ty: 0, arrived: true };
    return { tx: -state.ship.vx / speed, ty: -state.ship.vy / speed, arrived: false };
  }
  const want = Math.min(SHIP.maxSpeed * 0.72, dist * 1.4);
  const dvx = (dx / dist) * want - state.ship.vx;
  const dvy = (dy / dist) * want - state.ship.vy;
  const mag = Math.hypot(dvx, dvy);
  if (mag < 1) return { tx: 0, ty: 0, arrived: false };
  return { tx: dvx / mag, ty: dvy / mag, arrived: false };
}

export function createWorld(random) {
  /** Build the asteroid belts once, from the seed: each rock drifts and turns. */
  function buildAsteroids() {
    const rocks = [];
    for (const belt of BELTS) {
      for (let i = 0; i < belt.count; i += 1) {
        const angle = random.next() * Math.PI * 2;
        const dist = random.range(0, belt.radius);
        const speed = random.range(4, ASTEROID.maxSpeed);
        const drift = random.next() * Math.PI * 2;
        const points = [];
        const n = random.int(7, 9);
        for (let k = 0; k < n; k += 1) {
          points.push(random.range(0.72, 1.15));
        }
        rocks.push({
          x: belt.x + Math.cos(angle) * dist,
          y: belt.y + Math.sin(angle) * dist,
          vx: Math.cos(drift) * speed,
          vy: Math.sin(drift) * speed,
          radius: random.range(ASTEROID.minRadius, ASTEROID.maxRadius),
          rot: random.next() * Math.PI * 2,
          rotSpeed: random.range(-0.6, 0.6),
          points,
        });
      }
    }
    return rocks;
  }

  const state = {
    ship: { x: STATION.x + 70, y: STATION.y - 40, vx: 0, vy: 0, angle: -Math.PI / 2 },
    fuel: FUEL.max,
    hull: HULL.max,
    ore: 0,
    data: 0,
    planets: [],
    asteroids: [],
    log: [],
    time: 0,
    status: 'playing',
    loseReason: '',
    waypoint: null,
    thrustLevel: 0,
    invuln: 0,
    scanTarget: null,
    scanBeep: 0,
    refuelling: false,
    inFlare: false,
    warnedLowFuel: false,
    toast: null,
    lastDiscovery: null,
  };

  /** Log lines carry a kind so the renderer can colour-code them: resource, discovery, damage, warning or info. */
  function addLog(text, kind = 'info') {
    state.log.unshift({ text, kind });
    if (state.log.length > LOG_LINES) state.log.length = LOG_LINES;
  }

  function credits() {
    return state.ore * PRICE.ore + state.data * PRICE.data;
  }

  function surveyed() {
    let n = 0;
    for (const p of state.planets) if (p.scanned) n += 1;
    return n;
  }

  function reset() {
    state.ship.x = STATION.x + 70;
    state.ship.y = STATION.y - 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = -Math.PI / 2;
    state.fuel = FUEL.max;
    state.hull = HULL.max;
    state.ore = 0;
    state.data = 0;
    state.planets = PLANETS.map((p) => ({ ...p, scanned: false, scan: 0 }));
    state.asteroids = buildAsteroids();
    state.log = [
      { text: 'Launched from Solace. Chart all 8 worlds.', kind: 'info' },
      { text: 'Slow down near a planet to scan it.', kind: 'info' },
    ];
    state.time = 0;
    state.status = 'playing';
    state.loseReason = '';
    state.waypoint = null;
    state.thrustLevel = 0;
    state.invuln = 0;
    state.scanTarget = null;
    state.scanBeep = 0;
    state.refuelling = false;
    state.inFlare = false;
    state.warnedLowFuel = false;
    state.toast = null;
    state.lastDiscovery = null;
  }

  /**
   * Advance the world one fixed step. `controls` is { tx, ty, scan, waypoint }:
   * tx/ty the thrust direction from the keys (-1..1, 0 for none), scan whether
   * the focus-scan key is held, waypoint the clicked chart point (or null).
   * Returns event bits for sounds and announcements.
   */
  function step(dt, controls) {
    if (state.status !== 'playing') return 0;
    let events = 0;
    state.time += dt;
    if (state.invuln > 0) state.invuln -= dt;

    const ship = state.ship;
    // Manual thrust cancels the waypoint; otherwise the ship steers to it.
    let tx = controls.tx || 0;
    let ty = controls.ty || 0;
    if ((tx !== 0 || ty !== 0) && state.waypoint) state.waypoint = null;
    if (tx === 0 && ty === 0 && state.waypoint) {
      const steer = steerTo(state, state.waypoint.x, state.waypoint.y);
      tx = steer.tx;
      ty = steer.ty;
      if (steer.arrived) state.waypoint = null;
    }
    if (controls.waypoint) state.waypoint = controls.waypoint;

    // Thrust: accelerate, burn fuel, face the burn.
    const thrusting = (tx !== 0 || ty !== 0) && state.fuel > 0;
    state.thrustLevel = thrusting ? Math.min(1, Math.hypot(tx, ty)) : 0;
    if (thrusting) {
      const mag = Math.hypot(tx, ty) || 1;
      ship.vx += (tx / mag) * SHIP.accel * dt;
      ship.vy += (ty / mag) * SHIP.accel * dt;
      state.fuel -= FUEL.thrustDrain * dt;
      ship.angle = Math.atan2(ty, tx);
    } else if (Math.hypot(ship.vx, ship.vy) > 4) {
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    // Drag and the speed cap, then drift.
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The chart's edge is a soft wall: bounce back in.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Fuel: the slow passive burn, the low-fuel warning, and running dry.
    state.fuel -= FUEL.passiveDrain * dt;
    if (state.fuel < FUEL.lowWarning && !state.warnedLowFuel) {
      state.warnedLowFuel = true;
      addLog('Warning: fuel low — refuel at Karga/Solace.', 'warning');
      events |= EVENT_WARNING;
    }
    if (state.fuel <= 0) {
      state.fuel = 0;
      state.status = 'lost';
      state.loseReason = 'Out of fuel — the Halcyon drifts, dark, between the worlds.';
      addLog('Out of fuel. The survey ends here.', 'damage');
      return events | EVENT_LOSE;
    }

    // Asteroids drift, turn, and wrap around the chart.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.rotSpeed * dt;
      if (rock.x < -30) rock.x = FIELD.width + 30;
      if (rock.x > FIELD.width + 30) rock.x = -30;
      if (rock.y < -30) rock.y = FIELD.height + 30;
      if (rock.y > FIELD.height + 30) rock.y = -30;
    }

    // An asteroid hit: hull damage, a knockback, and a short grace period.
    if (state.invuln <= 0) {
      for (const rock of state.asteroids) {
        const dx = ship.x - rock.x;
        const dy = ship.y - rock.y;
        const dist = Math.hypot(dx, dy);
        if (dist < SHIP.radius + rock.radius * 0.85) {
          state.hull -= HULL.asteroidHit;
          state.invuln = 1.2;
          const push = dist > 1 ? 190 / dist : 0;
          ship.vx += dx * push;
          ship.vy += dy * push;
          addLog(`Hull breach! Asteroid impact −${HULL.asteroidHit} hull.`, 'damage');
          events |= EVENT_DAMAGE;
          if (state.hull <= 0) {
            state.hull = 0;
            state.status = 'lost';
            state.loseReason = 'Hull destroyed by an asteroid strike.';
            addLog('Hull destroyed. The Halcyon breaks apart.', 'damage');
            return events | EVENT_LOSE;
          }
          break;
        }
      }
    }

    // The star's flare: inside its reach the hull slowly burns.
    const starDist = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
    state.inFlare = starDist < STAR.flareRadius;
    if (state.inFlare) {
      state.hull -= HULL.flarePerSecond * dt;
      if (state.hull <= 0) {
        state.hull = 0;
        state.status = 'lost';
        state.loseReason = 'Lost in the flare of Kestrel Prime.';
        addLog('Lost in the flare of Kestrel Prime.', 'damage');
        return events | EVENT_LOSE;
      }
    }

    // Refuel at the gas giant Karga or at home station Solace; Solace also patches the hull.
    state.refuelling = false;
    const karga = state.planets.find((p) => p.refuel);
    const nearKarga = karga && Math.hypot(ship.x - karga.x, ship.y - karga.y) < karga.radius + 64;
    const nearStation = Math.hypot(ship.x - STATION.x, ship.y - STATION.y) < STATION.refuelRadius;
    if (nearKarga || nearStation) {
      if (state.fuel < FUEL.max) {
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refuelRate * dt);
        state.refuelling = true;
        if (!state.refuelLogged) {
          state.refuelLogged = true;
          events |= EVENT_REFUEL;
          addLog(nearStation ? 'Docked at Solace — refuelled, hull patched.' : 'Skimming Karga — tanks refuelling.', 'resource');
        }
      }
      if (nearStation && state.hull < HULL.max) state.hull = Math.min(HULL.max, state.hull + 4 * dt);
    } else {
      state.refuelLogged = false;
    }
    if (state.fuel >= FUEL.max) state.warnedLowFuel = false;

    // Scanning: inside a world's scan ring and slow enough, the ring fills.
    // Holding the focus key doubles the rate. A finished scan pays its reward.
    state.scanTarget = null;
    const shipSpeed = Math.hypot(ship.vx, ship.vy);
    for (const planet of state.planets) {
      if (planet.scanned) continue;
      const dist = Math.hypot(ship.x - planet.x, ship.y - planet.y);
      if (dist < planet.radius + SCAN.range && shipSpeed < SCAN.maxSpeed) {
        state.scanTarget = planet;
        planet.scan += dt * (controls.scan ? 2 : 1);
        state.scanBeep += dt;
        if (state.scanBeep > 0.3) {
          state.scanBeep = 0;
          events |= EVENT_SCAN;
        }
        if (planet.scan >= SCAN.seconds) {
          planet.scanned = true;
          planet.scan = SCAN.seconds;
          state.ore += planet.ore;
          state.data += planet.data;
          const parts = [];
          if (planet.ore) parts.push(`ore +${planet.ore}`);
          if (planet.data) parts.push(`data +${planet.data}`);
          addLog(`Surveyed ${planet.name} — ${parts.join(' · ')}${planet.name === 'Nyx' ? ' (rare!)' : ''}.`, 'discovery');
          state.lastDiscovery = { name: planet.name, text: planet.discovery };
          state.toast = {
            title: `DISCOVERED — ${planet.name.toUpperCase()}`,
            sub: planet.discovery,
            until: state.time + 4.5,
          };
          events |= EVENT_DISCOVERY;
          if (surveyed() === state.planets.length) {
            state.status = 'won';
            addLog('Survey complete — the Reach is charted!', 'discovery');
            return events | EVENT_WIN;
          }
        }
      } else if (planet.scan > 0) {
        planet.scan = Math.max(0, planet.scan - dt * 0.4);
      }
    }

    return events;
  }

  reset();
  return { state, reset, step, credits, surveyed };
}
