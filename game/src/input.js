// Keyboard and mouse input for two players on one keyboard, plus the shared
// one-shot actions (confirm, pause). Held keys are read as per-player control
// sets every step; one-shot presses are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted
// twice. The world works out press edges itself from the held sets.
//
// Player one: A/D move, W jump, S crouch, F light attack, G heavy attack.
// Player two: arrow keys move/jump/crouch, K light attack, L heavy attack.
// Blocking is holding away from your opponent, or crouching.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  crouch: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
};
const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  crouch: 'ArrowDown',
  light: 'KeyK',
  heavy: 'KeyL',
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

const GAME_CODES = new Set([
  ...Object.values(P1_KEYS),
  ...Object.values(P2_KEYS),
  ...CONFIRM,
  ...PAUSE,
]);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (!GAME_CODES.has(event.code)) return;
    held.add(event.code);
    if (!event.repeat) {
      if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    click = { x: event.clientX, y: event.clientY };
  });

  function controlsFor(keys) {
    return {
      left: held.has(keys.left),
      right: held.has(keys.right),
      jump: held.has(keys.jump),
      crouch: held.has(keys.crouch),
      light: held.has(keys.light),
      heavy: held.has(keys.heavy),
    };
  }

  return {
    /** The two human control sets, [player one, player two]. */
    controls() {
      return [controlsFor(P1_KEYS), controlsFor(P2_KEYS)];
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last pointer press in client pixels, or null; taking it clears it. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}

/** An empty control set, for a fighter nobody is driving this step. */
export const NO_CONTROLS = Object.freeze({
  left: false,
  right: false,
  jump: false,
  crouch: false,
  light: false,
  heavy: false,
});
