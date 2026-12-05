// KESTREL REACH: The Last Survey — keyboard and mouse. WASD or arrows thrust the ship, Space
// focuses a scan, P pauses, M mutes, and a click sets a nav waypoint the ship
// flies to on its own. Enter or Space confirms on the title and end screens.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

/** Read input for one frame. `canvas` is the game canvas (for mouse position). */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let waypoint = null;
  let scanHeld = false;

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyOf(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ' || key === 'enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === 'm') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyOf(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    // The canvas is scaled to the window; map the click back to chart coordinates.
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    waypoint = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The thrust vector from the keys, each component -1, 0 or 1. */
    direction() {
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      const up = keys.has('w') || keys.has('arrowup');
      const down = keys.has('s') || keys.has('arrowdown');
      return {
        tx: (right ? 1 : 0) - (left ? 1 : 0),
        ty: (down ? 1 : 0) - (up ? 1 : 0),
      };
    },
    /** Whether the focus-scan key (Space) is held. */
    scan() {
      scanHeld = keys.has(' ');
      return scanHeld;
    },
    /** The clicked waypoint, once: reading it clears it. */
    takeWaypoint() {
      const point = waypoint;
      waypoint = null;
      return point;
    },
    /** Action bits set since the last read; reading them clears them. */
    takeActions() {
      const found = actions;
      actions = 0;
      return found;
    },
  };
}
