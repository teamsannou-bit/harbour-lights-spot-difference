// A small seeded random number generator (mulberry32): the same seed gives
// the same drifting snow and the same fireflies, which is what makes the
// screenshot scenes repeatable from one run to the next. Seeds are fixed
// per scene (see scenes.js), so a staged screenshot always shows the same
// flakes and fireflies in both panels. The generator never touches the
// differences themselves — those are fixed by the scene tables.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
