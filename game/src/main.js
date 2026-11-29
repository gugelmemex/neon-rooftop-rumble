// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Screens are the title and the match; the
// world's own phases (intro, fight, round end, match end) run the match.
//
// ?seed=N fixes the world's randomness. ?shot=start|round|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { CHAMPION_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EV_BELL, EV_BLOCK, EV_FIGHT, EV_HIT_HEAVY, EV_HIT_LIGHT, EV_JUMP, EV_KO, EV_MATCH_END, EV_WHIFF } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_MATCH, SCREEN_TITLE } from './render.js';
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
const renderer = createRenderer(canvas);
const audio = createAudio();

function readChampion() {
  try {
    return window.localStorage.getItem(CHAMPION_KEY);
  } catch {
    return null;
  }
}

function saveChampion(name) {
  try {
    window.localStorage.setItem(CHAMPION_KEY, name);
  } catch {
    // Storage can be off (private windows): the champion then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const ui = { screen: scene.screen, selectedMode: 1, paused: false, champion: null };
  let painted = 0;
  function paint() {
    renderer.draw(world, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const ui = { screen: SCREEN_TITLE, selectedMode: 1, paused: false, champion: readChampion() };
  let accumulator = 0;
  let last = performance.now();
  let announcedPhase = '';

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    const modes = ui.selectedMode === 0 ? ['human', 'cpu'] : ['human', 'human'];
    world.startMatch(modes);
    ui.screen = SCREEN_MATCH;
    ui.paused = false;
    audio.play('bell');
    announce(ui.selectedMode === 0 ? 'One player against the CPU. Round 1.' : 'Two players, one keyboard. Round 1.');
  }

  function backToTitle() {
    world.setTitleScene();
    ui.screen = SCREEN_TITLE;
    ui.paused = false;
    announce('Neon Rooftop Rumble. Choose a mode.');
  }

  function playEvents(events) {
    if (events & EV_HIT_HEAVY) audio.play('hitHeavy');
    else if (events & EV_HIT_LIGHT) audio.play('hitLight');
    if (events & EV_BLOCK) audio.play('block');
    if (events & EV_WHIFF) audio.play('whiff');
    if (events & EV_JUMP) audio.play('jump');
    if (events & EV_KO) audio.play('ko');
    if (events & EV_BELL) audio.play('bell');
    if (events & EV_FIGHT) audio.play('select');
  }

  function watchMatch() {
    const phase = world.state.phase;
    if (phase !== announcedPhase) {
      announcedPhase = phase;
      if (phase === 'matchEnd') {
        const winner = world.state.fighters[world.state.winner];
        saveChampion(winner.def.name);
        ui.champion = winner.def.name;
        announce(`${winner.def.name} wins the match. Press Enter for a rematch or Escape for the title.`);
      }
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (click === null || ui.screen !== SCREEN_TITLE) return;
    const point = renderer.toFieldPoint(click.x, click.y);
    for (const button of renderer.modeButtons) {
      if (point.x >= button.x && point.x <= button.x + button.width && point.y >= button.y && point.y <= button.y + button.height) {
        ui.selectedMode = button.mode;
        startMatch();
        return;
      }
    }
  }

  function handleActions() {
    handleClick();
    const actions = input.takeActions();
    if (ui.screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startMatch();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (world.state.phase === 'matchEnd') backToTitle();
      else ui.paused = !ui.paused;
      return;
    }
    if (actions & ACTION_CONFIRM && world.state.phase === 'matchEnd') startMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (!ui.paused) {
      while (accumulator >= STEP) {
        const events = world.step(STEP, input.controls());
        playEvents(events);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (ui.screen === SCREEN_MATCH) watchMatch();
    renderer.draw(world, ui);
  }

  // Leaving the tab pauses a running match rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ui.screen === SCREEN_MATCH && world.state.phase !== 'matchEnd') ui.paused = true;
  });
  window.addEventListener('keydown', () => audio.unlock());
  window.addEventListener('pointerdown', () => audio.unlock());

  // Mode keys on the title: 1 for versus CPU, 2 for two players.
  window.addEventListener('keydown', (event) => {
    if (ui.screen !== SCREEN_TITLE) return;
    if (event.code === 'Digit1') ui.selectedMode = 0;
    else if (event.code === 'Digit2') ui.selectedMode = 1;
    else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') ui.selectedMode = ui.selectedMode === 0 ? 1 : 0;
  });

  announce('Neon Rooftop Rumble. Press 1 or 2 to choose a mode, then Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
