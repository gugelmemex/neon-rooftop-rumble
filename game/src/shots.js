// The screenshot scenes behind ?shot=start|round|play|end. Each one runs the
// real game forward from a fresh world, driven by the CPU players, for as
// long as the scene needs — so the frame is what an actual match looks like,
// and the same seed always gives the same frame. Nothing here is posed by
// hand: health, sparks and the winner are whatever the fight produced.
import { STEP } from './config.js';
import { EV_HIT_HEAVY, EV_HIT_LIGHT } from './world.js';
import { NO_CONTROLS } from './input.js';
import { SCREEN_MATCH, SCREEN_TITLE } from './render.js';

const IDLE = [NO_CONTROLS, NO_CONTROLS];
const MAX_SECONDS = 90;

function stepSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, IDLE);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any name but round/play/end is the title.
 */
export function stageShot(name, world) {
  if (name === 'round') {
    world.startMatch(['cpu', 'cpu']);
    // Run through the ROUND card to the first heartbeat of the fight itself:
    // both fighters fresh, the clock full, "FIGHT!" still on the air.
    for (let i = 0; i < MAX_SECONDS / STEP && world.state.phase !== 'fight'; i += 1) {
      world.step(STEP, IDLE);
    }
    stepSeconds(world, 0.12);
    return { screen: SCREEN_MATCH };
  }

  if (name === 'play') {
    world.startMatch(['cpu', 'cpu']);
    // Fight until the match has real wear on it — both fighters bloodied and
    // at least 22 health gone between them — and a blow is landing right
    // now, hit-stop frozen, sparks out. Or give up after a long match.
    let warmedUp = false;
    for (let i = 0; i < MAX_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, IDLE);
      const [a, b] = world.state.fighters;
      if (a.health < 100 && b.health < 100 && 200 - a.health - b.health >= 22) warmedUp = true;
      if (warmedUp && world.state.phase === 'fight' && (events & (EV_HIT_LIGHT | EV_HIT_HEAVY)) !== 0) break;
      if (world.state.phase === 'matchEnd') break;
    }
    return { screen: SCREEN_MATCH };
  }

  if (name === 'end') {
    // A one-round match with Boro already on the ropes: the CPU fight is
    // real, only the starting health is staged, and it ends quickly.
    world.startMatch(['cpu', 'cpu'], { winsNeeded: 1, health: [100, 14] });
    for (let i = 0; i < MAX_SECONDS / STEP && world.state.phase !== 'matchEnd'; i += 1) {
      world.step(STEP, IDLE);
    }
    // A breath of celebration: confetti out, the winner's arm up.
    stepSeconds(world, 0.9);
    return { screen: SCREEN_MATCH };
  }

  // start: the title, with the fighters idling behind the logo long enough
  // for the stage's embers and one shadow-boxed strike to be in the air.
  world.setTitleScene();
  stepSeconds(world, 3.1);
  return { screen: SCREEN_TITLE };
}
