// A small seeded random number generator (splitmix32): the same seed always
// gives the same stream, which is what makes the screenshot scenes and the
// CPU demo fights repeatable frame for frame.

export function createRandom(seed) {
  let state = (seed | 0) >>> 0;
  return function random() {
    state = (state + 0x9e3779b9) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    t = t ^ (t >>> 15);
    return (t >>> 0) / 4294967296;
  };
}

/** A random float in [min, max) drawn from `random`. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** A random integer in [min, max] (both ends included) drawn from `random`. */
export function intRange(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
