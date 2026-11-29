// The fight itself: two fighters, one rooftop, rounds and a clock. This file
// holds every rule — movement, jumping, attacks and how they connect,
// blocking, hit-stop, the round flow from "ROUND n" to the winner's card —
// and no drawing and no browser in it. step() advances one fixed step and
// returns what happened as bit flags, so the caller can play sounds without
// the world knowing about speakers. All randomness comes from the seeded
// generator handed in, so a staged scene replays frame for frame.
import { FIELD, PHYSICS, ROUND } from './config.js';
import { FIGHTERS, createFighter } from './fighters.js';
import { createEffects } from './effects.js';
import { NO_CONTROLS } from './input.js';
import { range } from './random.js';

export const EV_HIT_LIGHT = 1;
export const EV_HIT_HEAVY = 2;
export const EV_BLOCK = 4;
export const EV_WHIFF = 8;
export const EV_JUMP = 16;
export const EV_KO = 32;
export const EV_BELL = 64;
export const EV_FIGHT = 128;
export const EV_MATCH_END = 256;
export const EV_TIME_UP = 512;

const CENTRE_X = FIELD.width / 2;

export function createWorld(random) {
  const effects = createEffects(random);
  const fighters = [
    createFighter(FIGHTERS[0], CENTRE_X - ROUND.startGap / 2, 1),
    createFighter(FIGHTERS[1], CENTRE_X + ROUND.startGap / 2, -1),
  ];
  const state = {
    phase: 'title', // title | intro | fight | roundEnd | matchEnd
    phaseTime: 0,
    time: 0,
    round: 1,
    timer: ROUND.time,
    fighters,
    modes: ['cpu', 'cpu'],
    winsNeeded: ROUND.winsNeeded,
    startHealth: [ROUND.health, ROUND.health],
    hitstop: 0,
    shake: 0,
    announce: null, // { text, sub, t, dur }
    roundWinner: -1,
    winner: -1,
  };
  let emberIn = 0.3;
  let confettiIn = 0;
  let titleActIn = 2.2;
  let titleActor = 0;
  let fightCueDone = false;

  function announce(text, sub, dur) {
    state.announce = { text, sub, t: 0, dur };
  }

  function setTitleScene() {
    state.phase = 'title';
    state.phaseTime = 0;
    state.winner = -1;
    state.roundWinner = -1;
    state.announce = null;
    fighters.forEach((fighter, index) => {
      fighter.x = CENTRE_X + (index === 0 ? -1 : 1) * (ROUND.startGap / 2);
      fighter.facing = index === 0 ? 1 : -1;
      fighter.y = 0;
      fighter.vy = 0;
      fighter.health = ROUND.health;
      fighter.ghostHealth = ROUND.health;
      fighter.state = 'idle';
      fighter.stateTime = 0;
      fighter.move = null;
      fighter.pushVel = 0;
      fighter.roundsWon = 0;
    });
  }

  function setupRound(roundNumber) {
    state.round = roundNumber;
    state.phase = 'intro';
    state.phaseTime = 0;
    state.timer = ROUND.time;
    state.hitstop = 0;
    state.roundWinner = -1;
    fightCueDone = false;
    fighters.forEach((fighter, index) => {
      fighter.x = CENTRE_X + (index === 0 ? -1 : 1) * (ROUND.startGap / 2);
      fighter.facing = index === 0 ? 1 : -1;
      fighter.y = 0;
      fighter.vy = 0;
      fighter.health = state.startHealth[index];
      fighter.ghostHealth = fighter.health;
      fighter.state = 'idle';
      fighter.stateTime = 0;
      fighter.move = null;
      fighter.pushVel = 0;
      fighter.ai = { thinkIn: range(random, 0.05, 0.3), held: { ...NO_CONTROLS }, pulse: null };
    });
    announce(`ROUND ${roundNumber}`, '', ROUND.introSeconds - 0.35);
  }

  /** Begin a match: modes are 'human' or 'cpu' per fighter. Returns EV_BELL. */
  function startMatch(modes, options = {}) {
    state.modes = modes;
    state.winsNeeded = options.winsNeeded ?? ROUND.winsNeeded;
    state.startHealth = options.health ?? [ROUND.health, ROUND.health];
    state.winner = -1;
    fighters.forEach((fighter) => {
      fighter.roundsWon = 0;
    });
    setupRound(1);
    return EV_BELL;
  }

  /** Is `defender` guarding against a blow from `attacker`? Holding away, or crouched, feet down, not busy. */
  function isBlocking(defender, attacker, controls) {
    if (defender.y > 0) return false;
    if (defender.state !== 'idle' && defender.state !== 'walk' && defender.state !== 'crouch') return false;
    if (controls.crouch) return true;
    const away = attacker.x < defender.x ? controls.right : controls.left;
    return away === true;
  }

  /** Resolve one attack's active moment: the only place damage is dealt. */
  function tryHit(attacker, defender, defenderControls, events) {
    const move = attacker.move;
    const data = move.data;
    const gap = (defender.x - attacker.x) * attacker.facing;
    if (gap < 0 || gap > data.reach) return events;
    if (Math.abs(attacker.y - defender.y) > 104) return events;
    move.hasHit = true;
    const heavy = move.key === 'heavy';
    const contactX = defender.x - attacker.facing * defender.def.body.halfWidth;
    const contactY = FIELD.groundY - defender.y - 96;
    if (isBlocking(defender, attacker, defenderControls)) {
      defender.health = Math.max(0, defender.health - data.chip);
      defender.state = 'blockstun';
      defender.stunFor = data.blockstun;
      defender.pushVel = attacker.facing * data.pushback * 0.55;
      state.hitstop = Math.max(state.hitstop, data.hitstop * 0.5);
      state.shake += data.shake * 0.4;
      effects.blockSpark(contactX, contactY);
      events |= EV_BLOCK;
    } else {
      defender.health = Math.max(0, defender.health - data.damage);
      defender.state = 'hitstun';
      defender.stunFor = data.hitstun;
      defender.move = null;
      defender.pushVel = attacker.facing * data.pushback;
      state.hitstop = Math.max(state.hitstop, data.hitstop);
      state.shake += data.shake;
      effects.hitSpark(contactX, contactY, attacker.def.colors.glow, heavy ? 1 : 0.55);
      effects.damageNumber(contactX, contactY - 34, data.damage, heavy ? '#ffd23f' : '#ffffff');
      events |= heavy ? EV_HIT_HEAVY : EV_HIT_LIGHT;
    }
    defender.stateTime = 0;
    return events;
  }

  /** Move an attack through startup, active and recovery; land its hit if it connects. */
  function advanceAttack(fighter, opponent, opponentControls, dt, events, canHit) {
    const move = fighter.move;
    const data = move.data;
    const total = data.startup + data.active + data.recovery;
    if (canHit && !move.hasHit && fighter.stateTime >= data.startup && fighter.stateTime <= data.startup + data.active) {
      events = tryHit(fighter, opponent, opponentControls, events);
    }
    if (!move.hasHit && !move.whiffed && fighter.stateTime > data.startup + data.active) {
      move.whiffed = true;
      events |= EV_WHIFF;
    }
    if (fighter.stateTime >= total) {
      fighter.state = 'idle';
      fighter.stateTime = 0;
      fighter.move = null;
    }
    return events;
  }

  function startAttack(fighter, key) {
    fighter.state = 'attack';
    fighter.stateTime = 0;
    fighter.move = { key, data: fighter.def.moves[key], hasHit: false, whiffed: false };
  }

  /** The CPU's hands: re-plans a few times a second, then holds what it chose. */
  function aiControls(fighter, opponent, dt) {
    const ai = fighter.ai;
    ai.thinkIn -= dt;
    if (ai.thinkIn <= 0) {
      ai.thinkIn = range(random, 0.1, 0.24);
      const held = { ...NO_CONTROLS };
      const gap = Math.abs(opponent.x - fighter.x);
      const toward = opponent.x > fighter.x ? 'right' : 'left';
      const away = opponent.x > fighter.x ? 'left' : 'right';
      const opponentThreatens =
        opponent.state === 'attack' && opponent.stateTime < opponent.move.data.startup + 0.05 && gap < 210;
      if (fighter.state !== 'hitstun' && fighter.state !== 'blockstun' && fighter.state !== 'ko') {
        if (opponentThreatens && random() < 0.62) {
          if (random() < 0.3) held.crouch = true;
          else held[away] = true;
        } else if (gap > fighter.def.moves.heavy.reach + 26) {
          held[toward] = true;
          if (gap > 380 && random() < 0.16) held.jump = true;
        } else {
          const roll = random();
          if (roll < 0.4) ai.pulse = 'light';
          else if (roll < 0.66) ai.pulse = 'heavy';
          else if (roll < 0.78) held[away] = true;
          else if (roll < 0.87) held.crouch = true;
          else held[toward] = true;
        }
      }
      ai.held = held;
    }
    const controls = { ...ai.held };
    if (ai.pulse !== null) {
      controls[ai.pulse] = true;
      ai.pulse = null;
    }
    return controls;
  }

  /** One fighter's step in the fight phase: stun, attacks, movement, physics. */
  function stepFighter(fighter, opponent, controls, dt, events) {
    const prev = fighter.prevControls;
    const pressed = {
      jump: controls.jump && !prev.jump,
      light: controls.light && !prev.light,
      heavy: controls.heavy && !prev.heavy,
    };
    fighter.prevControls = { ...controls };
    fighter.stateTime += dt;

    // A landed hit's shove, sliding out and dying away.
    if (fighter.pushVel !== 0) {
      fighter.x += fighter.pushVel * dt;
      fighter.pushVel -= fighter.pushVel * Math.min(1, PHYSICS.pushDecay * dt);
      if (Math.abs(fighter.pushVel) < 4) fighter.pushVel = 0;
    }

    // Gravity and landing.
    if (fighter.y > 0 || fighter.vy > 0) {
      fighter.vy -= PHYSICS.gravity * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y <= 0) {
        fighter.y = 0;
        fighter.vy = 0;
        if (fighter.state === 'jump') {
          fighter.state = 'idle';
          fighter.stateTime = 0;
        }
        effects.dust(fighter.x, FIELD.groundY, 0.7);
      }
    }
    const grounded = fighter.y === 0;

    // The crouch the renderer eases the body into.
    const crouchTarget = fighter.state === 'crouch' ? 1 : 0;
    fighter.crouchAmt += Math.max(-dt * 9, Math.min(dt * 9, crouchTarget - fighter.crouchAmt));

    if (fighter.state === 'hitstun' || fighter.state === 'blockstun') {
      if (fighter.stateTime >= fighter.stunFor) {
        fighter.state = 'idle';
        fighter.stateTime = 0;
      }
      return events;
    }
    if (fighter.state === 'ko' || fighter.state === 'win') return events;
    if (fighter.state === 'attack') {
      return advanceAttack(fighter, opponent, lastControls[fighters.indexOf(opponent)], dt, events, true);
    }

    // Actionable: idle, walk, crouch, or airborne after a jump.
    if (grounded && fighter.state !== 'jump') {
      fighter.facing = opponent.x >= fighter.x ? 1 : -1;
      if (pressed.light) {
        startAttack(fighter, 'light');
        return events;
      }
      if (pressed.heavy) {
        startAttack(fighter, 'heavy');
        return events;
      }
      if (pressed.jump) {
        fighter.vy = fighter.def.jumpVelocity;
        fighter.state = 'jump';
        fighter.stateTime = 0;
        fighter.airVel = ((controls.right ? 1 : 0) - (controls.left ? 1 : 0)) * fighter.def.walkSpeed * 0.92;
        events |= EV_JUMP;
        return events;
      }
      if (controls.crouch) {
        fighter.state = 'crouch';
        return events;
      }
      const dir = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
      if (dir !== 0) {
        const speed = fighter.def.walkSpeed * (dir === fighter.facing ? 1 : 0.92);
        fighter.x += dir * speed * dt;
        fighter.walkPhase += (speed * dt) / 24;
        fighter.state = 'walk';
      } else {
        fighter.state = 'idle';
      }
      return events;
    }

    // Airborne: drift with the jump's momentum, steered a little.
    if (fighter.state === 'jump') {
      const steer = ((controls.right ? 1 : 0) - (controls.left ? 1 : 0)) * fighter.def.walkSpeed;
      fighter.airVel += Math.max(-2400 * dt, Math.min(2400 * dt, steer - fighter.airVel));
      fighter.x += fighter.airVel * dt;
    }
    return events;
  }

  // The controls each fighter was last driven with, kept so a hit can ask
  // whether the defender was guarding at the moment it landed.
  const lastControls = [{ ...NO_CONTROLS }, { ...NO_CONTROLS }];

  function endRound(winnerIndex, byKo, events) {
    state.roundWinner = winnerIndex;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    if (winnerIndex >= 0) fighters[winnerIndex].roundsWon += 1;
    if (byKo) {
      const loser = fighters[1 - winnerIndex];
      loser.state = 'ko';
      loser.stateTime = 0;
      loser.move = null;
      effects.koBurst(loser.x, FIELD.groundY - 90, loser.def.colors.glow);
      effects.dust(loser.x, FIELD.groundY, 1.4);
      state.hitstop = 0.38;
      state.shake += 11;
      announce('K.O.!', '', ROUND.endSeconds);
      events |= EV_KO;
    } else {
      announce('TIME UP', winnerIndex >= 0 ? `${fighters[winnerIndex].def.name} TAKES THE ROUND` : 'EVEN — ROUND REPLAYED', ROUND.endSeconds);
      events |= EV_TIME_UP;
    }
    return events;
  }

  function step(dt, humanControls) {
    let events = 0;
    state.time += dt;
    state.phaseTime += dt;
    if (state.announce) state.announce.t += dt;
    state.shake = Math.max(0, state.shake - dt * 30);
    effects.update(state.hitstop > 0 ? dt * 0.22 : dt);

    // The white ghost bar drains steadily behind the real health.
    for (const fighter of fighters) {
      if (fighter.ghostHealth > fighter.health) {
        fighter.ghostHealth = Math.max(fighter.health, fighter.ghostHealth - 24 * dt);
      }
    }

    emberIn -= dt;
    if (emberIn <= 0) {
      emberIn = range(random, 0.25, 0.7);
      effects.ember(FIELD.width, FIELD.groundY);
    }

    if (state.phase === 'title') {
      // The two fighters idle on the roof behind the logo, and now and then
      // one of them shadow-boxes a single strike at the night air.
      titleActIn -= dt;
      for (const fighter of fighters) {
        fighter.stateTime += dt;
        if (fighter.state === 'attack') {
          events = advanceAttack(fighter, fighters[1 - fighters.indexOf(fighter)], NO_CONTROLS, dt, events, false);
        }
      }
      if (titleActIn <= 0) {
        titleActIn = range(random, 2.6, 4.6);
        const actor = fighters[titleActor % 2];
        titleActor += 1;
        if (actor.state === 'idle') startAttack(actor, random() < 0.6 ? 'light' : 'heavy');
      }
      return events;
    }

    if (state.phase === 'intro') {
      fighters.forEach((fighter, index) => {
        fighter.prevControls = { ...(humanControls[index] ?? NO_CONTROLS) };
      });
      if (!fightCueDone && state.phaseTime >= ROUND.introSeconds - 0.5) {
        fightCueDone = true;
        announce('FIGHT!', '', 0.85);
        events |= EV_FIGHT;
      }
      if (state.phaseTime >= ROUND.introSeconds) {
        state.phase = 'fight';
        state.phaseTime = 0;
        // The FIGHT! card is left to expire on its own duration, so it is
        // still on the air for the first heartbeat of the fight itself.
      }
      return events;
    }

    if (state.phase === 'roundEnd') {
      if (state.phaseTime >= ROUND.endSeconds) {
        const winner = fighters.findIndex((fighter) => fighter.roundsWon >= state.winsNeeded);
        if (winner >= 0) {
          state.phase = 'matchEnd';
          state.phaseTime = 0;
          state.winner = winner;
          fighters[winner].state = 'win';
          fighters[winner].stateTime = 0;
          announce(fighters[winner].def.name, 'WINS THE MATCH', Number.POSITIVE_INFINITY);
          events |= EV_MATCH_END;
        } else {
          setupRound(state.round + 1);
          events |= EV_BELL;
        }
      }
      return events;
    }

    if (state.phase === 'matchEnd') {
      fighters.forEach((fighter) => {
        fighter.stateTime += dt;
      });
      confettiIn -= dt;
      if (confettiIn <= 0 && state.winner >= 0) {
        confettiIn = 0.4;
        const winner = fighters[state.winner];
        effects.confetti(winner.x, FIELD.groundY - 190, [winner.def.colors.main, winner.def.colors.trim, '#ffffff']);
      }
      return events;
    }

    // phase === 'fight'
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return events;
    }

    const controls = fighters.map((fighter, index) =>
      state.modes[index] === 'cpu' ? aiControls(fighter, fighters[1 - index], dt) : (humanControls[index] ?? NO_CONTROLS),
    );
    controls.forEach((controlSet, index) => {
      lastControls[index] = controlSet;
    });
    events = stepFighter(fighters[0], fighters[1], controls[0], dt, events);
    events = stepFighter(fighters[1], fighters[0], controls[1], dt, events);

    // Bodies may not overlap, and nobody leaves the roof.
    const [a, b] = fighters;
    if (a.y < 42 && b.y < 42) {
      const overlap = PHYSICS.bodyDistance - Math.abs(a.x - b.x);
      if (overlap > 0) {
        const push = overlap / 2;
        if (a.x <= b.x) {
          a.x -= push;
          b.x += push;
        } else {
          a.x += push;
          b.x -= push;
        }
      }
    }
    for (const fighter of fighters) {
      fighter.x = Math.max(FIELD.minX, Math.min(FIELD.maxX, fighter.x));
    }

    state.timer -= dt;
    const koIndex = fighters.findIndex((fighter) => fighter.health <= 0);
    if (koIndex >= 0) {
      events = endRound(1 - koIndex, true, events);
    } else if (state.timer <= 0) {
      state.timer = 0;
      const winnerIndex = fighters[0].health === fighters[1].health ? -1 : fighters[0].health > fighters[1].health ? 0 : 1;
      events = endRound(winnerIndex, false, events);
    }
    return events;
  }

  setTitleScene();
  return { state, effects, setTitleScene, startMatch, step };
}
