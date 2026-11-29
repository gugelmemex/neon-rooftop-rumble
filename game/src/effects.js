// Particles and floating numbers: the sparks, dust and confetti that sell a
// hit, kept apart from the fight rules. The world spawns them; the renderer
// only reads the lists. Everything runs off the world's seeded random, so a
// staged screenshot scene bursts in exactly the same way every time.
import { range } from './random.js';

const MAX_PARTICLES = 420;
const MAX_TEXTS = 24;

export function createEffects(random) {
  const particles = [];
  const texts = [];

  function spawn(particle) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    particles.push(particle);
  }

  /** A starburst of sparks where a blow connects. `power` 0..1 scales the burst. */
  function hitSpark(x, y, color, power) {
    const count = 10 + Math.round(power * 10);
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = range(random, 120, 340 + power * 320);
      spawn({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0,
        maxLife: range(random, 0.18, 0.42),
        size: range(random, 5, 13 + power * 8),
        color,
        gravity: 500,
        drag: 2.4,
      });
    }
    spawn({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.22,
      size: 10 + power * 16,
      color,
      gravity: 0,
      drag: 0,
    });
  }

  /** A tight blue-white fan of sparks off a raised guard. */
  function blockSpark(x, y) {
    for (let i = 0; i < 9; i += 1) {
      const angle = range(random, -0.9, 0.9) + (random() < 0.5 ? 0 : Math.PI);
      const speed = range(random, 90, 260);
      spawn({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0,
        maxLife: range(random, 0.14, 0.3),
        size: range(random, 4, 9),
        color: '#bfe9ff',
        gravity: 420,
        drag: 2.2,
      });
    }
  }

  /** A low puff where feet land or a body hits the roof. */
  function dust(x, y, spread) {
    const count = 7 + Math.round(spread * 6);
    for (let i = 0; i < count; i += 1) {
      spawn({
        kind: 'puff',
        x: x + range(random, -spread * 26, spread * 26),
        y: y - range(random, 0, 5),
        vx: range(random, -70, 70) * (0.5 + spread),
        vy: range(random, -46, -8),
        life: 0,
        maxLife: range(random, 0.35, 0.7),
        size: range(random, 5, 11),
        color: '#8d86b8',
        gravity: -30,
        drag: 1.6,
      });
    }
  }

  /** The burst that goes off when a fighter falls for good. */
  function koBurst(x, y, color) {
    hitSpark(x, y, color, 1);
    for (let i = 0; i < 16; i += 1) {
      const angle = range(random, -Math.PI, 0);
      const speed = range(random, 160, 460);
      spawn({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: range(random, 0.3, 0.65),
        size: range(random, 6, 15),
        color: random() < 0.5 ? '#ffffff' : color,
        gravity: 620,
        drag: 1.4,
      });
    }
  }

  /** Celebration confetti over the winner, in both fighters' colours. */
  function confetti(x, y, colors) {
    for (let i = 0; i < 14; i += 1) {
      spawn({
        kind: 'confetti',
        x: x + range(random, -190, 190),
        y: y - range(random, 0, 40),
        vx: range(random, -36, 36),
        vy: range(random, 26, 90),
        life: 0,
        maxLife: range(random, 1.1, 2.1),
        size: range(random, 5, 9),
        color: colors[i % colors.length],
        gravity: 26,
        drag: 0.4,
        spin: range(random, -7, 7),
        angle: random() * Math.PI,
      });
    }
  }

  /** One slow ember drifting up off the rooftop, for atmosphere. */
  function ember(fieldWidth, groundY) {
    spawn({
      kind: 'ember',
      x: random() * fieldWidth,
      y: groundY + range(random, 4, 60),
      vx: range(random, -12, 12),
      vy: range(random, -34, -16),
      life: 0,
      maxLife: range(random, 2.2, 4.2),
      size: range(random, 1.6, 3.4),
      color: random() < 0.5 ? '#ffb703' : '#ff5da2',
      gravity: -6,
      drag: 0.1,
    });
  }

  /** A small floating damage number that rises and fades. */
  function damageNumber(x, y, amount, color) {
    if (texts.length >= MAX_TEXTS) texts.shift();
    texts.push({ x, y, amount, color, life: 0, maxLife: 0.85 });
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      const dragFactor = Math.max(0, 1 - p.drag * dt);
      p.vx *= dragFactor;
      p.vy = p.vy * dragFactor + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.angle !== undefined) p.angle += p.spin * dt;
    }
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      const t = texts[i];
      t.life += dt;
      t.y -= 44 * dt;
      if (t.life >= t.maxLife) texts.splice(i, 1);
    }
  }

  return { particles, texts, hitSpark, blockSpark, dust, koBurst, confetti, ember, damageNumber, update };
}
