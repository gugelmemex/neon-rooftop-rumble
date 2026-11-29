// Neon Rooftop Rumble — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = {
  width: 1280,
  height: 720,
  /** The rooftop surface the fighters stand on (their feet rest here). */
  groundY: 636,
  /** How close a fighter's centre may get to either edge of the roof. */
  minX: 64,
  maxX: 1216,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const ROUND = {
  /** Seconds on the round clock. */
  time: 60,
  /** Round wins that take the match. */
  winsNeeded: 2,
  /** "ROUND n" card, then "FIGHT!", before the clock starts. */
  introSeconds: 1.7,
  /** How long the K.O. / time-up moment is held before the next round or the match card. */
  endSeconds: 2.6,
  /** Distance between the two fighters' starting positions, centred on the roof. */
  startGap: 360,
  health: 100,
};

export const PHYSICS = {
  gravity: 2500,
  /** How hard a landed hit shoves the loser; the shove decays at this rate per second. */
  pushDecay: 6.5,
  /** Fighters may not stand closer than this, centre to centre. */
  bodyDistance: 74,
};

export const PALETTE = {
  backdrop: '#07060f',
  skyTop: '#0a0e2a',
  skyMid: '#1c1145',
  skyHorizon: '#4a1e5e',
  moon: '#f6f1cf',
  skylineFar: '#191238',
  skylineNear: '#0d0a21',
  windowWarm: '#ffd97a',
  windowCool: '#7ae7ff',
  roof: '#1d1a30',
  roofEdge: '#ff2e88',
  signPink: '#ff5da2',
  signCyan: '#39e6ff',
  text: '#f4f2ff',
  muted: '#a7a3c9',
  panel: 'rgba(13, 11, 32, 0.88)',
  ghost: '#f8f7ff',
  lowHealth: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const DISPLAY_FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';

/** Where the last match's winner is kept between visits (this browser only). */
export const CHAMPION_KEY = 'neon-rooftop-rumble.champion';
