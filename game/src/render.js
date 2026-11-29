// Drawing only: the world and the caller's screen in, pixels out. A neon
// rooftop at night — gradient sky, two skylines, a water tower, signs — and
// two fighters drawn as articulated figures whose poses are worked out from
// their state and move phase, so a jab, a slam, a block and a fall all read
// differently. The 1280x720 playfield is scaled to fit the window and
// centred; every animation runs off the world's own clock, never the wall
// clock, so a staged screenshot scene paints the same frame every time.
import { DISPLAY_FONT, FIELD, FONT, PALETTE } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MATCH = 'match';

const BAR = { x: 38, y: 30, width: 512, height: 25, slant: 13 };
const MODE_BUTTONS = [
  { mode: 0, label: '1P · VS CPU', x: FIELD.width / 2 - 396, y: 396, width: 384, height: 62 },
  { mode: 1, label: '2P · SAME KEYBOARD', x: FIELD.width / 2 + 12, y: 396, width: 384, height: 62 },
];

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

/** Ease for a strike snapping out: fast start, settling end. */
function easeOut(value) {
  return 1 - (1 - value) * (1 - value);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let skyGradient = null;

  // The stage's fixed dressing, laid out once from its own seed: stars, two
  // skylines and their lit windows never move or flicker between frames.
  const decor = (() => {
    const random = createRandom(20261129);
    const stars = [];
    for (let i = 0; i < 110; i += 1) {
      stars.push({ x: random() * FIELD.width, y: random() * 300, r: random() * 1.4 + 0.4, tw: random() * Math.PI * 2 });
    }
    const skyline = (baseY, minH, maxH, minW, maxW, windowChance) => {
      const buildings = [];
      let x = -20;
      while (x < FIELD.width + 20) {
        const width = minW + random() * (maxW - minW);
        const height = minH + random() * (maxH - minH);
        const windows = [];
        for (let wy = baseY - height + 12; wy < baseY - 14; wy += 17) {
          for (let wx = x + 7; wx < x + width - 8; wx += 14) {
            if (random() < windowChance) {
              windows.push({ x: wx, y: wy, warm: random() < 0.72 });
            }
          }
        }
        buildings.push({ x, width, height, windows });
        x += width + 2 + random() * 10;
      }
      return buildings;
    };
    return {
      stars,
      far: skyline(FIELD.groundY - 30, 120, 300, 60, 120, 0.16),
      near: skyline(FIELD.groundY - 6, 60, 190, 90, 170, 0.1),
    };
  })();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = null;
  }

  const fonts = new Map();
  function fontFor(size, display) {
    const key = `${display ? 'd' : 'n'}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${display ? '900' : '700'} ${size}px ${display ? DISPLAY_FONT : FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'center', display = false) {
    context.font = fontFor(size, display);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glowText(value, x, y, size, color, glow, align = 'center') {
    context.save();
    context.shadowColor = glow;
    context.shadowBlur = 26;
    text(value, x, y, size, color, align, true);
    context.restore();
  }

  // ---- the stage -----------------------------------------------------------

  function drawStage(state) {
    if (skyGradient === null) {
      skyGradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
      skyGradient.addColorStop(0, PALETTE.skyTop);
      skyGradient.addColorStop(0.55, PALETTE.skyMid);
      skyGradient.addColorStop(1, PALETTE.skyHorizon);
    }
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    for (const star of decor.stars) {
      context.globalAlpha = 0.35 + 0.3 * Math.sin(state.time * 0.7 + star.tw);
      context.fillStyle = '#dfe6ff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;

    // The moon, high right, with a soft halo.
    context.save();
    context.shadowColor = PALETTE.moon;
    context.shadowBlur = 44;
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(1086, 104, 37, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.fillStyle = 'rgba(190, 180, 140, 0.35)';
    context.beginPath();
    context.arc(1072, 92, 7, 0, Math.PI * 2);
    context.arc(1098, 118, 5, 0, Math.PI * 2);
    context.fill();

    drawSkyline(decor.far, FIELD.groundY - 30, PALETTE.skylineFar);
    // A water tower on the far roofline, right of centre.
    context.fillStyle = PALETTE.skylineFar;
    context.fillRect(856, FIELD.groundY - 218, 10, 88);
    context.fillRect(912, FIELD.groundY - 218, 10, 88);
    context.beginPath();
    context.moveTo(838, FIELD.groundY - 218);
    context.lineTo(940, FIELD.groundY - 218);
    context.lineTo(928, FIELD.groundY - 272);
    context.lineTo(850, FIELD.groundY - 272);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(842, FIELD.groundY - 272);
    context.lineTo(889, FIELD.groundY - 300);
    context.lineTo(936, FIELD.groundY - 272);
    context.closePath();
    context.fill();

    drawSkyline(decor.near, FIELD.groundY - 6, PALETTE.skylineNear);
    drawSigns(state);

    // The rooftop: slab, a glowing front edge, and the vents the fighters
    // scuff around.
    context.fillStyle = PALETTE.roof;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = 'rgba(255, 255, 255, 0.05)';
    context.fillRect(0, FIELD.groundY, FIELD.width, 3);
    context.save();
    context.shadowColor = PALETTE.roofEdge;
    context.shadowBlur = 16;
    context.fillStyle = PALETTE.roofEdge;
    context.fillRect(0, FIELD.height - 12, FIELD.width, 4);
    context.restore();
    drawRoofProp(104, 44, 30);
    drawRoofProp(1108, 58, 38);
  }

  function drawSkyline(buildings, baseY, color) {
    context.fillStyle = color;
    for (const building of buildings) {
      context.fillRect(building.x, baseY - building.height, building.width, building.height);
    }
    for (const building of buildings) {
      for (const win of building.windows) {
        context.fillStyle = win.warm ? PALETTE.windowWarm : PALETTE.windowCool;
        context.globalAlpha = 0.75;
        context.fillRect(win.x, win.y, 5, 7);
      }
    }
    context.globalAlpha = 1;
  }

  /** Neon signs on the near roofline, and the antenna's blinking beacon. */
  function drawSigns(state) {
    context.save();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.shadowColor = PALETTE.signPink;
    context.shadowBlur = 18;
    context.fillStyle = PALETTE.signPink;
    context.font = fontFor(21, true);
    const word = 'RUMBLE';
    for (let i = 0; i < word.length; i += 1) {
      context.fillText(word[i], 66, 396 + i * 25);
    }
    context.shadowColor = PALETTE.signCyan;
    context.shadowBlur = 16;
    context.fillStyle = PALETTE.signCyan;
    context.font = fontFor(24, true);
    context.fillText('NEON', 1196, 452);
    context.restore();

    context.fillStyle = PALETTE.skylineNear;
    context.fillRect(238, FIELD.groundY - 246, 4, 150);
    const beaconOn = Math.sin(state.time * 2.6) > 0.2;
    context.save();
    if (beaconOn) {
      context.shadowColor = '#ff4040';
      context.shadowBlur = 14;
    }
    context.fillStyle = beaconOn ? '#ff5050' : '#5e1f24';
    context.beginPath();
    context.arc(240, FIELD.groundY - 250, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.textBaseline = 'alphabetic';
  }

  function drawRoofProp(x, width, height) {
    const y = FIELD.groundY - height;
    context.fillStyle = '#262240';
    context.fillRect(x, y, width, height);
    context.fillStyle = '#17142a';
    context.beginPath();
    context.arc(x + width / 2, y + height / 2, Math.min(width, height) / 3.2, 0, Math.PI * 2);
    context.fill();
  }

  // ---- the fighters --------------------------------------------------------

  /** A two-segment limb: shoulder/hip to joint to end, stroked thick with round joints. */
  function limb(x1, y1, x2, y2, x3, y3, width, color) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.lineTo(x3, y3);
    context.stroke();
  }

  /** Where a striking limb has got to: -1 wound back, 0 at guard, 1 fully extended. */
  function strikeReach(fighter) {
    const move = fighter.move;
    const t = fighter.stateTime;
    if (t < move.data.startup) return -0.35 * (t / move.data.startup);
    if (t < move.data.startup + move.data.active) return easeOut((t - move.data.startup) / move.data.active);
    const back = (t - move.data.startup - move.data.active) / move.data.recovery;
    return 1 - easeOut(Math.min(1, back));
  }

  function drawFighter(fighter, time) {
    const def = fighter.def;
    const body = def.body;
    const colors = def.colors;
    const s = fighter.facing;
    const feetX = fighter.x;
    const feetY = FIELD.groundY - fighter.y;

    // Ground shadow, shrinking as the fighter leaves the roof.
    const airShrink = Math.max(0.35, 1 - fighter.y / 340);
    context.fillStyle = 'rgba(0, 0, 0, 0.4)';
    context.beginPath();
    context.ellipse(fighter.x, FIELD.groundY + 12, 44 * airShrink, 8 * airShrink, 0, 0, Math.PI * 2);
    context.fill();

    if (fighter.state === 'ko') {
      drawLyingFighter(fighter);
      return;
    }

    const bounce = fighter.state === 'win' ? Math.abs(Math.sin(fighter.stateTime * 6.5)) * 7 : 0;
    const idleBob = fighter.state === 'idle' ? Math.sin(time * 2.2 + (fighter.def.id === 'volt' ? 0 : 1.7)) * 2.4 : 0;
    const crouchDrop = fighter.crouchAmt * 21;
    const hipY = feetY - body.legLength + crouchDrop - bounce - idleBob;
    let lean = s * 3;
    if (fighter.state === 'hitstun') lean = -s * 13;
    if (fighter.state === 'blockstun') lean = -s * 6;
    if (fighter.state === 'attack' && fighter.move.key === 'heavy') lean = s * 7 * Math.max(0, strikeReach(fighter));
    const hipX = feetX + lean * 0.4;
    const chestX = hipX + lean;
    const chestY = hipY - body.torsoLength + crouchDrop * 0.3;
    const headX = chestX + s * 3 + (fighter.state === 'hitstun' ? -s * 5 : 0);
    const headY = chestY - body.headRadius - 5;

    // Feet and hands start at a fighting stance and are overridden by the pose.
    const walking = fighter.state === 'walk';
    const swing = walking ? Math.sin(fighter.walkPhase * Math.PI) * 13 : 0;
    let footF = { x: feetX + s * (17 + swing), y: feetY };
    let footB = { x: feetX - s * (17 - swing), y: feetY };
    let handF = { x: chestX + s * 23, y: chestY + 7 + idleBob * 0.6 };
    let handB = { x: chestX + s * 9, y: chestY + 15 + idleBob * 0.6 };
    if (fighter.state === 'jump') {
      footF = { x: feetX + s * 14, y: feetY - 19 };
      footB = { x: feetX - s * 12, y: feetY - 27 };
    }
    if (fighter.state === 'crouch' || fighter.crouchAmt > 0.4) {
      footF = { x: feetX + s * 25, y: feetY };
      footB = { x: feetX - s * 25, y: feetY };
    }
    if (fighter.state === 'blockstun' || (fighter.state === 'crouch' && fighter.crouchAmt > 0.4)) {
      handF = { x: chestX + s * 21, y: chestY + 1 };
      handB = { x: chestX + s * 19, y: chestY + 16 };
    }
    if (fighter.state === 'hitstun') {
      handF = { x: chestX - s * 4, y: chestY - 21 };
      handB = { x: chestX - s * 19, y: chestY - 5 };
    }
    if (fighter.state === 'win') {
      handF = { x: chestX + s * 9, y: chestY - 46 };
      handB = { x: chestX - s * 13, y: chestY + 13 };
    }
    if (fighter.state === 'attack') applyAttackPose(fighter, chestX, chestY, { handF, handB, footF, footB });
    const pose = { handF, handB, footF, footB };

    // Legs, then torso, then the far arm, head, and the near arm on top.
    const kneeF = { x: (hipX + pose.footF.x) / 2 + s * 8, y: (hipY + pose.footF.y) / 2 - 3 };
    const kneeB = { x: (hipX + pose.footB.x) / 2 + s * 5, y: (hipY + pose.footB.y) / 2 - 3 };
    limb(hipX, hipY, kneeB.x, kneeB.y, pose.footB.x, pose.footB.y, body.limbWidth, colors.pants);
    limb(hipX, hipY, kneeF.x, kneeF.y, pose.footF.x, pose.footF.y, body.limbWidth, colors.pants);
    drawShoes(pose.footF, s, colors.trim);
    drawShoes(pose.footB, s, colors.trim);

    context.fillStyle = colors.main;
    context.beginPath();
    context.moveTo(hipX - body.torsoHalfWidth, hipY + 4);
    context.lineTo(hipX + body.torsoHalfWidth, hipY + 4);
    context.lineTo(chestX + body.torsoHalfWidth * 0.82, chestY);
    context.lineTo(chestX - body.torsoHalfWidth * 0.82, chestY);
    context.closePath();
    context.fill();
    context.fillStyle = colors.trim;
    context.fillRect(hipX - body.torsoHalfWidth, hipY - 3, body.torsoHalfWidth * 2, 5);

    const shoulderX = chestX + s * 2;
    const shoulderY = chestY + 8;
    const elbowB = { x: (shoulderX + pose.handB.x) / 2 - s * 5, y: (shoulderY + pose.handB.y) / 2 + 9 };
    limb(shoulderX, shoulderY, elbowB.x, elbowB.y, pose.handB.x, pose.handB.y, body.limbWidth - 1, colors.dark);
    drawHead(fighter, headX, headY);
    const elbowF = { x: (shoulderX + pose.handF.x) / 2 + s * 6, y: (shoulderY + pose.handF.y) / 2 + 8 };
    limb(shoulderX, shoulderY, elbowF.x, elbowF.y, pose.handF.x, pose.handF.y, body.limbWidth, colors.main);
    // Gloved hands.
    context.fillStyle = colors.trim;
    context.beginPath();
    context.arc(pose.handF.x, pose.handF.y, body.limbWidth * 0.62, 0, Math.PI * 2);
    context.arc(pose.handB.x, pose.handB.y, body.limbWidth * 0.55, 0, Math.PI * 2);
    context.fill();

    // A fresh block throws up a guard arc in front of the forearms.
    if (fighter.state === 'blockstun' && fighter.stateTime < 0.14) {
      context.save();
      context.globalAlpha = 1 - fighter.stateTime / 0.14;
      context.strokeStyle = '#bfe9ff';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(chestX + s * 26, chestY + 16, 34, -1.15, 1.15, s < 0);
      context.stroke();
      context.restore();
    }
  }

  /** Move the striking hand (and, for Volt's heavy, the striking foot) through its arc. */
  function applyAttackPose(fighter, chestX, chestY, pose) {
    const s = fighter.facing;
    const reach = strikeReach(fighter);
    const data = fighter.move.data;
    const key = fighter.move.key;
    if (fighter.def.id === 'volt') {
      if (key === 'light') {
        pose.handF.x = chestX + s * (14 + reach * data.reach * 0.62);
        pose.handF.y = chestY + 5 - reach * 3;
      } else {
        // The arc kick: chambered knee, then the foot whips out at head height.
        pose.footF.x = fighter.x + s * (10 + Math.max(0, reach) * data.reach * 0.74);
        pose.footF.y = FIELD.groundY - fighter.y - (reach > 0 ? 26 + reach * 74 : 8);
        pose.handF.x = chestX - s * 15;
        pose.handF.y = chestY + 1;
        pose.handB.x = chestX - s * 20;
        pose.handB.y = chestY + 17;
      }
    } else if (key === 'light') {
      // Boro's club fist chops down and forward.
      pose.handF.x = chestX + s * (12 + Math.max(0, reach) * data.reach * 0.58);
      pose.handF.y = chestY - 14 + Math.max(0, reach) * 42;
    } else {
      // The harbor slam: both fists rise together, then come down like a door.
      const lift = reach < 0 ? -reach : 0;
      const slam = Math.max(0, reach);
      pose.handF.x = chestX + s * (8 + slam * data.reach * 0.6);
      pose.handF.y = chestY - 30 * (1 - slam) + slam * 58 - lift * 10;
      pose.handB.x = chestX + s * (0 + slam * data.reach * 0.52);
      pose.handB.y = chestY - 34 * (1 - slam) + slam * 50 - lift * 12;
    }
  }

  function drawShoes(foot, s, color) {
    context.fillStyle = color;
    context.fillRect(foot.x - 4 + (s > 0 ? -3 : 0), foot.y - 5, 15, 5);
  }

  function drawHead(fighter, headX, headY) {
    const body = fighter.def.body;
    const colors = fighter.def.colors;
    const s = fighter.facing;
    context.fillStyle = colors.skin;
    context.beginPath();
    context.arc(headX, headY, body.headRadius, 0, Math.PI * 2);
    context.fill();
    if (fighter.def.id === 'volt') {
      // A spiked crest swept back, and a scarf that streams behind her.
      context.fillStyle = colors.hair;
      context.beginPath();
      for (let i = 0; i < 3; i += 1) {
        const baseX = headX - s * (i * 6 - 2);
        context.moveTo(baseX - 4, headY - body.headRadius + 3);
        context.lineTo(baseX - s * 3, headY - body.headRadius - 9 + i * 2);
        context.lineTo(baseX + 5, headY - body.headRadius + 2);
      }
      context.fill();
      const wave = Math.sin(fighter.walkPhase * 2 + headX) * 3;
      context.strokeStyle = colors.trim;
      context.lineWidth = 5;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(headX - s * 6, headY + 9);
      context.quadraticCurveTo(headX - s * 22, headY + 13 + wave, headX - s * 34, headY + 8 + wave * 1.6);
      context.stroke();
    } else {
      // Boro's flat cap, brim toward the fight.
      context.fillStyle = colors.hair;
      context.beginPath();
      context.arc(headX, headY - 2, body.headRadius + 1, Math.PI, Math.PI * 2);
      context.fill();
      context.fillRect(headX + (s > 0 ? 0 : -body.headRadius - 9), headY - 4, body.headRadius + 9, 4);
      // A short beard under the jaw.
      context.beginPath();
      context.arc(headX + s * 3, headY + body.headRadius - 4, 7, 0, Math.PI);
      context.fill();
    }
    // One eye, on the side that faces the opponent.
    context.fillStyle = '#14121f';
    context.fillRect(headX + s * body.headRadius * 0.42 - 1.5, headY - 2, 3.4, 3.4);
  }

  /** A beaten fighter, flat on the roof with limbs sprawled. */
  function drawLyingFighter(fighter) {
    const colors = fighter.def.colors;
    const body = fighter.def.body;
    const s = fighter.facing;
    const ground = FIELD.groundY;
    const hipX = fighter.x - s * 6;
    const hipY = ground - 11;
    const chestX = hipX - s * 44;
    const chestY = ground - 15;
    limb(hipX, hipY, hipX + s * 22, ground - 20, hipX + s * 44, ground - 3, body.limbWidth, colors.pants);
    limb(hipX, hipY, hipX + s * 8, ground - 4, hipX + s * 30, ground - 2, body.limbWidth, colors.pants);
    context.strokeStyle = colors.main;
    context.lineWidth = body.torsoHalfWidth * 1.5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(hipX, hipY);
    context.lineTo(chestX, chestY);
    context.stroke();
    limb(chestX, chestY, chestX - s * 14, ground - 26, chestX - s * 30, ground - 6, body.limbWidth - 1, colors.main);
    limb(chestX, chestY, chestX + s * 12, ground - 24, chestX + s * 26, ground - 20, body.limbWidth - 1, colors.dark);
    context.fillStyle = colors.skin;
    context.beginPath();
    context.arc(chestX - s * (body.headRadius + 8), ground - 12, body.headRadius, 0, Math.PI * 2);
    context.fill();
    // Spiralled eyes would be cartoon; a simple X-free closed eye line instead.
    context.strokeStyle = '#14121f';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(chestX - s * (body.headRadius + 12), ground - 13);
    context.lineTo(chestX - s * (body.headRadius + 5), ground - 13);
    context.stroke();
  }

  // ---- effects, HUD, cards ---------------------------------------------------

  function drawEffects(effects) {
    for (const p of effects.particles) {
      const lifeT = p.life / p.maxLife;
      if (p.kind === 'spark') {
        context.save();
        context.globalAlpha = 1 - lifeT;
        context.strokeStyle = p.color;
        context.lineWidth = Math.max(1.4, p.size * 0.3);
        context.lineCap = 'round';
        context.beginPath();
        context.moveTo(p.x, p.y);
        context.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        context.stroke();
        context.restore();
      } else if (p.kind === 'ring') {
        context.save();
        context.globalAlpha = (1 - lifeT) * 0.9;
        context.strokeStyle = p.color;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(p.x, p.y, p.size + lifeT * 74, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      } else if (p.kind === 'puff') {
        context.save();
        context.globalAlpha = 0.26 * (1 - lifeT);
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.size * (1 + lifeT * 1.6), 0, Math.PI * 2);
        context.fill();
        context.restore();
      } else if (p.kind === 'confetti') {
        context.save();
        context.globalAlpha = Math.min(1, (1 - lifeT) * 2);
        context.translate(p.x, p.y);
        context.rotate(p.angle);
        context.fillStyle = p.color;
        context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        context.restore();
      } else if (p.kind === 'ember') {
        context.save();
        context.globalAlpha = 0.55 * (1 - lifeT) * (0.7 + 0.3 * Math.sin(p.life * 9 + p.x));
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }
    context.textBaseline = 'alphabetic';
    for (const t of effects.texts) {
      const alpha = 1 - t.life / t.maxLife;
      context.save();
      context.globalAlpha = alpha;
      context.font = fontFor(21, true);
      context.textAlign = 'center';
      context.lineWidth = 4;
      context.strokeStyle = 'rgba(10, 8, 24, 0.85)';
      const label = `-${t.amount}`;
      context.strokeText(label, t.x, t.y);
      context.fillStyle = t.color;
      context.fillText(label, t.x, t.y);
      context.restore();
    }
  }

  function drawHealthBar(fighter, index, state) {
    const fraction = Math.max(0, fighter.health / 100);
    const ghostFraction = Math.max(0, fighter.ghostHealth / 100);
    const left = index === 0;
    const x = left ? BAR.x : FIELD.width - BAR.x - BAR.width;
    const y = BAR.y;
    const slant = left ? BAR.slant : -BAR.slant;
    const lowFlash = fraction <= 0.25 && state.phase === 'fight' && Math.sin(state.time * 11) > 0;
    const fill = lowFlash ? PALETTE.lowHealth : fighter.def.colors.main;

    const barPath = (frac) => {
      const w = BAR.width * frac;
      const startX = left ? x : x + BAR.width - w;
      context.beginPath();
      context.moveTo(startX, y);
      context.lineTo(startX + w, y);
      context.lineTo(startX + w + slant * (frac > 0 ? 1 : 0), y + BAR.height);
      context.lineTo(startX + slant, y + BAR.height);
      context.closePath();
    };
    // The empty track, the ghost of damage not yet drained, then the health.
    context.fillStyle = 'rgba(8, 6, 20, 0.72)';
    barPath(1);
    context.fill();
    if (ghostFraction > fraction) {
      context.fillStyle = PALETTE.ghost;
      barPath(ghostFraction);
      context.fill();
    }
    context.fillStyle = fill;
    barPath(fraction);
    context.fill();
    context.strokeStyle = 'rgba(244, 242, 255, 0.85)';
    context.lineWidth = 2;
    barPath(1);
    context.stroke();

    context.textBaseline = 'top';
    const nameX = left ? x + 2 : x + BAR.width - 2;
    text(fighter.def.name, nameX, y + BAR.height + 7, 19, PALETTE.text, left ? 'left' : 'right', true);
    // Round pips as diamonds under the name, filling as rounds are won.
    for (let pip = 0; pip < state.winsNeeded; pip += 1) {
      const pipX = left ? x + 8 + pip * 20 : x + BAR.width - 8 - pip * 20;
      const pipY = y + BAR.height + 40;
      context.save();
      context.translate(pipX, pipY);
      context.rotate(Math.PI / 4);
      context.fillStyle = pip < fighter.roundsWon ? fighter.def.colors.trim : 'rgba(244, 242, 255, 0.22)';
      context.fillRect(-5, -5, 10, 10);
      context.restore();
    }
  }

  function drawHud(state) {
    drawHealthBar(state.fighters[0], 0, state);
    drawHealthBar(state.fighters[1], 1, state);
    // The clock in its octagon at centre top.
    const cx = FIELD.width / 2;
    const cy = BAR.y + 24;
    context.fillStyle = 'rgba(8, 6, 20, 0.8)';
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI / 8) + (i * Math.PI) / 4;
      const px = cx + Math.cos(angle) * 37;
      const py = cy + Math.sin(angle) * 37;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(244, 242, 255, 0.6)';
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'middle';
    const shown = Math.max(0, Math.ceil(state.timer));
    text(String(shown), cx, cy + 2, 34, state.timer <= 10 && state.phase === 'fight' ? PALETTE.lowHealth : PALETTE.text, 'center', true);
    context.textBaseline = 'alphabetic';
  }

  function drawAnnounce(state) {
    const announce = state.announce;
    if (!announce || state.phase === 'matchEnd') return;
    if (announce.t >= announce.dur) return;
    const pop = announce.t < 0.16 ? easeOut(announce.t / 0.16) : 1;
    const fade = announce.dur - announce.t < 0.22 ? Math.max(0, (announce.dur - announce.t) / 0.22) : 1;
    const isKo = announce.text === 'K.O.!';
    context.save();
    context.globalAlpha = fade;
    context.translate(FIELD.width / 2, 252);
    context.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    if (isKo) glowText('K.O.!', 0, 0, 118, '#ffd23f', '#ff7847');
    else glowText(announce.text, 0, 0, 74, PALETTE.text, announce.text === 'FIGHT!' ? '#3ae0c8' : '#7a6cff');
    if (announce.sub) text(announce.sub, 0, 52, 24, PALETTE.muted, 'center', true);
    context.restore();
  }

  function drawTitle(state, ui) {
    const shade = context.createLinearGradient(0, 150, 0, FIELD.height);
    shade.addColorStop(0, 'rgba(5, 4, 14, 0)');
    shade.addColorStop(0.45, 'rgba(5, 4, 14, 0.42)');
    shade.addColorStop(1, 'rgba(5, 4, 14, 0.82)');
    context.fillStyle = shade;
    context.fillRect(0, 150, FIELD.width, FIELD.height - 150);

    glowText('NEON ROOFTOP', FIELD.width / 2, 148, 57, '#aef4ff', PALETTE.signCyan);
    context.save();
    context.translate(FIELD.width / 2, 238);
    context.transform(1, 0, -0.09, 1, 0, 0);
    glowText('RUMBLE', 0, 0, 116, '#ffd7ea', PALETTE.signPink);
    context.restore();
    text('TWO FIGHTERS · ONE ROOF · NO REFEREES', FIELD.width / 2, 292, 21, PALETTE.muted, 'center', true);
    text('KIRA VOLT, the Crimson Circuit, meets BORO, the Harbor Wall. First to take two rounds.', FIELD.width / 2, 330, 19, PALETTE.text);

    for (const button of MODE_BUTTONS) {
      const selected = ui.selectedMode === button.mode;
      context.save();
      if (selected) {
        context.shadowColor = button.mode === 0 ? PALETTE.signCyan : PALETTE.signPink;
        context.shadowBlur = 22;
      }
      context.fillStyle = selected ? 'rgba(30, 24, 64, 0.95)' : 'rgba(12, 10, 28, 0.85)';
      context.strokeStyle = selected ? PALETTE.text : 'rgba(167, 163, 201, 0.5)';
      context.lineWidth = 2;
      context.beginPath();
      context.roundRect(button.x, button.y, button.width, button.height, 10);
      context.fill();
      context.stroke();
      context.restore();
      text(button.label, button.x + button.width / 2, button.y + 40, 23, selected ? PALETTE.text : PALETTE.muted, 'center', true);
    }
    if (Math.sin(state.time * 3.2) > -0.35) {
      text('PRESS ENTER OR CLICK A MODE', FIELD.width / 2, 512, 19, PALETTE.text, 'center', true);
    }

    // The two control columns, one under each fighter's side of the roof.
    context.textBaseline = 'top';
    text('PLAYER 1 · KIRA VOLT', 70, 566, 19, '#ff8a7a', 'left', true);
    text('A / D — move      W — jump      S — crouch', 70, 596, 18, PALETTE.text, 'left');
    text('F — snap jab      G — arc kick', 70, 624, 18, PALETTE.text, 'left');
    text('Hold away from Boro, or crouch, to block.', 70, 652, 16, PALETTE.muted, 'left');
    text('PLAYER 2 · BORO', FIELD.width - 70, 566, 19, '#6fe3d4', 'right', true);
    text('← / → — move      ↑ — jump      ↓ — crouch', FIELD.width - 70, 596, 18, PALETTE.text, 'right');
    text('K — club fist      L — harbor slam', FIELD.width - 70, 624, 18, PALETTE.text, 'right');
    text('Hold away from Kira, or crouch, to block.', FIELD.width - 70, 652, 16, PALETTE.muted, 'right');
    if (ui.champion) {
      text(`LAST CHAMPION: ${ui.champion}`, FIELD.width / 2, 566, 17, '#ffd23f', 'center', true);
    }
    context.textBaseline = 'alphabetic';
  }

  function drawMatchEnd(state) {
    context.fillStyle = 'rgba(5, 4, 14, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const winner = state.fighters[state.winner];
    const panelW = 660;
    const panelH = 268;
    const x = (FIELD.width - panelW) / 2;
    const y = 168;
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = winner.def.colors.trim;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, panelW, panelH, 14);
    context.fill();
    context.stroke();
    text('THE ROOF HAS A WINNER', FIELD.width / 2, y + 58, 21, PALETTE.muted, 'center', true);
    glowText(winner.def.name, FIELD.width / 2, y + 128, 58, winner.def.colors.glow, winner.def.colors.main);
    text(winner.def.epithet.toUpperCase(), FIELD.width / 2, y + 164, 19, PALETTE.text, 'center', true);
    const score = `${state.fighters[0].roundsWon} — ${state.fighters[1].roundsWon}`;
    text(`ROUNDS ${score}`, FIELD.width / 2, y + 202, 20, PALETTE.muted, 'center', true);
    if (Math.sin(state.time * 3.2) > -0.35) {
      text('ENTER — REMATCH      ESC — TITLE', FIELD.width / 2, y + 240, 18, PALETTE.text, 'center', true);
    }
  }

  function drawPaused() {
    context.fillStyle = 'rgba(5, 4, 14, 0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    glowText('PAUSED', FIELD.width / 2, 330, 64, PALETTE.text, '#7a6cff');
    text('Press P to keep fighting', FIELD.width / 2, 380, 21, PALETTE.muted);
  }

  /** Paint one frame: stage, fighters, effects, then the screen's furniture. */
  function draw(world, ui) {
    const state = world.state;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = Math.sin(state.time * 131.7) * state.shake * 0.55;
    const shakeY = Math.cos(state.time * 149.3) * state.shake * 0.4;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    drawStage(state);
    drawFighter(state.fighters[1], state.time);
    drawFighter(state.fighters[0], state.time);
    drawEffects(world.effects);

    if (ui.screen === SCREEN_TITLE) {
      drawTitle(state, ui);
      return;
    }
    drawHud(state);
    drawAnnounce(state);
    if (state.phase === 'matchEnd') drawMatchEnd(state);
    if (ui.paused) drawPaused();
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    draw,
    /** The title screen's mode buttons, in playfield coordinates, for click handling. */
    modeButtons: MODE_BUTTONS,
    /** Convert a client (CSS pixel) point to playfield coordinates. */
    toFieldPoint(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * canvas.width;
      const py = ((clientY - rect.top) / rect.height) * canvas.height;
      return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
    },
  };
}
