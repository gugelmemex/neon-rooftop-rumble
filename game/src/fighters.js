// The two fighters of Neon Rooftop Rumble, and nothing else: who they are, how
// their bodies are built, and the move table each one fights from. A move's
// times are seconds; `reach` is the centre-to-centre distance at which it can
// connect; `hitstop` is how long the whole fight freezes when it lands, which
// is what makes a heavy hit feel heavy.
//
// Kira Volt is the striker: quick hands, a snapping arc kick, light on her
// feet. Boro is the wall: slower, longer, and every hit he lands arrives like
// furniture. Their silhouettes, colours and rhythms are deliberately nothing
// alike, so the match-up is readable at a glance: speed and volume against
// reach and weight.

export const FIGHTERS = [
  {
    id: 'volt',
    name: 'KIRA VOLT',
    epithet: 'The Crimson Circuit',
    walkSpeed: 348,
    jumpVelocity: 985,
    body: {
      halfWidth: 29,
      legLength: 55,
      torsoLength: 52,
      headRadius: 13,
      limbWidth: 11,
      torsoHalfWidth: 15,
    },
    colors: {
      main: '#e5383b',
      dark: '#8f1d22',
      trim: '#ffd23f',
      pants: '#26232e',
      skin: '#f2b28a',
      hair: '#2b2b3a',
      glow: '#ff5d47',
    },
    moves: {
      light: {
        name: 'Snap Jab',
        startup: 0.09,
        active: 0.07,
        recovery: 0.16,
        reach: 124,
        damage: 5,
        hitstun: 0.21,
        blockstun: 0.13,
        pushback: 130,
        hitstop: 0.045,
        chip: 0,
        shake: 2,
      },
      heavy: {
        name: 'Arc Kick',
        startup: 0.21,
        active: 0.09,
        recovery: 0.3,
        reach: 148,
        damage: 11,
        hitstun: 0.31,
        blockstun: 0.19,
        pushback: 250,
        hitstop: 0.09,
        chip: 1,
        shake: 5,
      },
    },
  },
  {
    id: 'boro',
    name: 'BORO',
    epithet: 'The Harbor Wall',
    walkSpeed: 296,
    jumpVelocity: 905,
    body: {
      halfWidth: 34,
      legLength: 50,
      torsoLength: 56,
      headRadius: 15,
      limbWidth: 15,
      torsoHalfWidth: 23,
    },
    colors: {
      main: '#0fa3a3',
      dark: '#075e63',
      trim: '#ffb703',
      pants: '#2e2a26',
      skin: '#a06a42',
      hair: '#17130f',
      glow: '#3ae0c8',
    },
    moves: {
      light: {
        name: 'Club Fist',
        startup: 0.14,
        active: 0.07,
        recovery: 0.22,
        reach: 134,
        damage: 7,
        hitstun: 0.25,
        blockstun: 0.16,
        pushback: 175,
        hitstop: 0.06,
        chip: 0,
        shake: 3,
      },
      heavy: {
        name: 'Harbor Slam',
        startup: 0.28,
        active: 0.1,
        recovery: 0.4,
        reach: 160,
        damage: 15,
        hitstun: 0.37,
        blockstun: 0.23,
        pushback: 330,
        hitstop: 0.12,
        chip: 2,
        shake: 8,
      },
    },
  },
];

/** A fresh fighter standing at `x`, facing `facing` (1 for right, -1 for left). */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0, // height of the feet above the rooftop; 0 means standing on it
    vy: 0,
    facing,
    health: 100,
    ghostHealth: 100, // the white bar that drains behind the real one
    state: 'idle', // idle | walk | jump | crouch | attack | hitstun | blockstun | ko | win
    stateTime: 0,
    stunFor: 0, // how long the current hitstun or blockstun lasts
    airVel: 0, // horizontal drift while airborne, set at jump-off and steered a little
    move: null, // { key, data, hasHit, whiffed } while state is 'attack'
    pushVel: 0, // leftover shove from the last hit, px/s, decays away
    walkPhase: 0, // advances with distance walked; the renderer swings the legs from it
    crouchAmt: 0, // 0 standing, 1 fully crouched; eased toward the state's target
    roundsWon: 0,
    prevControls: { left: false, right: false, jump: false, crouch: false, light: false, heavy: false },
    ai: null, // { thinkIn, held, pulse } while a CPU drives this fighter
  };
}
