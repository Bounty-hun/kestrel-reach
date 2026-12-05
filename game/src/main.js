// KESTREL REACH: The Last Survey — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between five
// screens: title, play, paused, mission failed and survey complete.
//
// ?seed=N fixes the chart. ?shot=start|play|scan|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, SCAN, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAMAGE, EVENT_DISCOVERY, EVENT_LOSE, EVENT_REFUEL, EVENT_SCAN, EVENT_WARNING, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, seed);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let scanBeepAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each discovery.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Chart all 8 worlds of the Kestrel Reach.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    const credits = world.credits();
    if (credits > best) {
      best = credits;
      saveBest(best);
    }
    if (won) {
      audio.win();
      announce(`Survey complete. ${credits} credits. Best ${best}.`);
    } else {
      audio.lose();
      announce(`Mission failed. ${credits} credits. Best ${best}.`);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_DISCOVERY) {
      audio.discovery();
      const done = world.surveyed();
      announce(`World charted. ${done} of 8. ${world.credits()} credits.`);
    }
    if (events & EVENT_DAMAGE) audio.damage();
    if (events & EVENT_WARNING) audio.warning();
    if (events & EVENT_SCAN) {
      const target = world.state.scanTarget;
      if (target && world.state.time - scanBeepAt > 0.28) {
        scanBeepAt = world.state.time;
        audio.scanTick(target.scan / SCAN.seconds);
      }
    }
    if (events & EVENT_REFUEL) audio.click();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_LOSE) endGame(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        audio.setThrust(0);
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { tx: 0, ty: 0, scan: false });
      return;
    }
    const dir = input.direction();
    const waypoint = input.takeWaypoint();
    const events = world.step(STEP, {
      tx: dir.tx,
      ty: dir.ty,
      scan: input.scan(),
      waypoint,
    });
    audio.setThrust(screen === SCREEN_PLAY ? world.state.thrustLevel : 0);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.setThrust(0);
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(0);
      announce('Paused.');
    }
  });

  announce('Kestrel Reach. Press Space or click to launch the survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
