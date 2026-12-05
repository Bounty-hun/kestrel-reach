// KESTREL REACH: The Last Survey — every tuning number, colour and place name in one place.
// The playfield is a fixed 1280x720 logical chart; the renderer scales it to the
// window, so no rule below depends on the screen size. All names are invented.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The ship the player pilots: the survey vessel SS Halcyon. */
export const SHIP = {
  radius: 13,
  accel: 260,
  maxSpeed: 200,
  drag: 0.4,
  turnRate: 5.2,
};

/** Fuel: the number that makes a route a decision. */
export const FUEL = {
  max: 100,
  thrustDrain: 3.0,
  passiveDrain: 0.25,
  refuelRate: 14,
  lowWarning: 25,
};

/** Hull: what asteroids and the star's flare eat away. */
export const HULL = { max: 100, asteroidHit: 12, flarePerSecond: 5 };

/** How a scan works: hold within range, slow enough, until the ring fills. */
export const SCAN = { range: 78, seconds: 6, maxSpeed: 90 };

/** The star at the chart's heart and the reach of its flare. */
export const STAR = { x: 640, y: 360, radius: 46, flareRadius: 118 };

/** Home station Solace: launch point, refuel and repair. */
export const STATION = { name: 'Solace', x: 140, y: 600, radius: 30, refuelRadius: 96 };

/**
 * The eight worlds of the Kestrel Reach. Each one holds a survey reward: ore
 * (Helion ore, sold by the tonne) and data (survey readings the archive pays
 * for). Karga is a gas giant: scanning it reads its storms, and flying close
 * refuels the ship. Nyx is the rare one: a little of both.
 */
export const PLANETS = [
  { name: 'Vireo', kind: 'terran', terrain: 'continents', x: 300, y: 200, radius: 34, ore: 14, data: 0, colour: '#5fbf6a', dark: '#2c6b34', accent: '#9be28a', atmos: '#7fd4a0', discovery: 'River deltas braid green across a temperate coast.' },
  { name: 'Cindral', kind: 'volcanic', terrain: 'lava', x: 520, y: 150, radius: 28, ore: 18, data: 0, colour: '#e2603a', dark: '#7e2a16', accent: '#ffb347', atmos: '#ff9a5c', discovery: 'Fresh lava cuts the basalt; heat the archive has never seen.' },
  { name: 'Thessaly', kind: 'ocean', terrain: 'ocean', x: 760, y: 180, radius: 36, ore: 0, data: 12, colour: '#3f8fd2', dark: '#1c4e7d', accent: '#8fd0ff', atmos: '#8fd0ff', discovery: 'A world ocean under thin polar ice; the deep returns sing back.' },
  { name: 'Karga', kind: 'gas giant', terrain: 'bands', x: 1010, y: 350, radius: 48, ore: 0, data: 6, colour: '#d9a45b', dark: '#8a5f22', accent: '#f2d492', ring: true, refuel: true, atmos: '#f2d492', discovery: 'Storms wider than worlds turn below; its clouds refill the tanks.' },
  { name: 'Myrrh', kind: 'ice', terrain: 'ice', x: 1080, y: 520, radius: 30, ore: 0, data: 14, colour: '#a8d8e8', dark: '#5d8ba0', accent: '#e8f6ff', atmos: '#cfeeff', discovery: 'Frozen methane seas crack blue in the starlight.' },
  { name: 'Ostrum', kind: 'desert', terrain: 'dunes', x: 820, y: 540, radius: 32, ore: 12, data: 0, colour: '#c9a25e', dark: '#7d5f2c', accent: '#ecd9a0', atmos: '#e8c98a', discovery: 'Dune seas march under two pale moons; ruins glint in the sand.' },
  { name: 'Pell', kind: 'jungle', terrain: 'canopy', x: 480, y: 520, radius: 30, ore: 0, data: 16, colour: '#3fae8c', dark: '#1d6b52', accent: '#8fe8c8', atmos: '#8fe8c8', discovery: 'A canopy world, green to the horizon; the jungle hums on every band.' },
  { name: 'Nyx', kind: 'dark', terrain: 'wisps', x: 250, y: 430, radius: 26, ore: 10, data: 10, colour: '#8a6fc0', dark: '#3d2c66', accent: '#c9aef2', ring: true, atmos: '#c9aef2', discovery: 'The rare dark world, wreathed in violet wisps; ore and data in one quiet find.' },
];

/** What a tonne of ore and a survey reading are worth, in credits. */
export const PRICE = { ore: 10, data: 15 };

/** Asteroid belts: three clusters of drifting rock between the worlds. */
export const BELTS = [
  { x: 420, y: 340, radius: 90, count: 8 },
  { x: 870, y: 430, radius: 70, count: 7 },
  { x: 640, y: 580, radius: 70, count: 6 },
];
export const ASTEROID = { minRadius: 9, maxRadius: 20, maxSpeed: 26 };

/** How many log lines the panel keeps. */
export const LOG_LINES = 8;

/** Seconds a scan, a refuel or a warning stays announced. */
export const PALETTE = {
  space: '#070b18',
  spaceDeep: '#04060f',
  nebulaViolet: 'rgba(124, 92, 220, 0.20)',
  nebulaTeal: 'rgba(46, 180, 170, 0.16)',
  nebulaAmber: 'rgba(220, 150, 70, 0.13)',
  starCore: '#fff7d6',
  starGlow: '#ffb347',
  ship: '#f4f6f8',
  shipTrim: '#ff8c42',
  thrust: '#7fd4ff',
  hudPanel: 'rgba(10, 16, 32, 0.78)',
  hudBorder: 'rgba(140, 180, 230, 0.35)',
  text: '#eef2f8',
  muted: '#9fb0c8',
  gold: '#f2c94c',
  cyan: '#6fd3e8',
  green: '#7ed491',
  red: '#ff6b5e',
  fuel: '#ffb347',
  hull: '#6fd3e8',
  scanRing: '#8fe8c8',
  waypoint: '#ffd166',
  logResource: '#f2c94c',
  logDiscovery: '#7ed491',
  logDamage: '#ff6b5e',
  logWarning: '#ffb347',
  logInfo: '#9fb0c8',
  toastPanel: 'rgba(12, 22, 44, 0.88)',
  toastGold: '#f2c94c',
  objective: '#8fd0ff',
  beam: '#9fe8ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", ui-monospace, Menlo, Consolas, monospace';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'kestrel-reach.best-credits';
