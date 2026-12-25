import { MathUtils } from 'three';
import { streamBank } from './waterways.js';

export const SIZE = 40;
export const bounds = { west: -360, east: 360, north: -120, south: 360 };
export const inWorld = (x, z, margin = 0) => x >= bounds.west + margin && x <= bounds.east - margin
  && z >= bounds.north + margin && z <= bounds.south - margin;
export const FLIGHT_CEILING = 54;
export const cell = n => Math.floor(n / SIZE + .5);
export const key = (i, j) => `${i},${j}`;
export const tau = Math.PI * 2;

function southernBasin(x, z) {
  if (x <= 128 || z <= 128) return 0;
  const corner = Math.max(0, 85 - Math.abs(x - z));
  const margin = Math.min(x, z) - corner * corner / 340 + 9 * Math.sin(x * .08 + z * .05)
    + 5 * Math.cos(z * .14 - x * .11);
  return MathUtils.smoothstep(margin, 142, 210);
}
export const desert = (x, z) => southernBasin(-x, z);
export const wetland = (x, z) => southernBasin(x, z);
export const valleyCenter = [280, 2, -80];
export const trackRadius = 22;
export const valleyDistance = (x, z) => Math.hypot(x - valleyCenter[0], z - valleyCenter[2]);
export const biome = (x, z) => valleyDistance(x, z) < 48 ? 'valley'
  : desert(x, z) > .5 ? 'desert' : wetland(x, z) > .5 ? 'wetland' : 'forest';
export const cactusCenter = [-302, 5, 304];

export function mesa(x, z) {
  const [cx, , cz] = cactusCenter;
  const edge = MathUtils.smoothstep(Math.hypot(x - cx, z - cz), 35, 48);
  const strata = Math.sin(.078 * x + .33 * Math.sin(.13 * z)) + Math.cos(.105 * z + .22 * Math.cos(.19 * x));
  return edge * (6 * MathUtils.smoothstep(strata, .45, .73) + 7 * MathUtils.smoothstep(strata, .84, 1.1)
    + 6 * MathUtils.smoothstep(strata, 1.24, 1.48));
}

export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const creek = z => 3 + 3.65 * Math.sin(.14 * z) + .83 * Math.sin(.31 * z);
function naturalBank(x, z) {
  if (x > 128 && z > 128) {
    // Warp the shorelines, not the chunk grid, so lakes continue across seams.
    const dx = 13 * Math.sin(.112 * x + .42 * Math.sin(.16 * z) + .3 * Math.sin(.32 * x));
    const dz = 12 * Math.sin(.122 * z + .48 * Math.cos(.15 * x));
    return Math.hypot(dx, dz) - 9 - 1.6 * Math.sin(.3 * x + .19 * z) + 15 * (1 - wetland(x, z));
  }
  const tributary = Math.hypot(x - MathUtils.clamp(x, 5, 25), z + 7 + 1.5 * Math.sin(x * .33)) - 2;
  const spring = Math.min(
    Math.hypot(x + 79, z + 73.6) - 3.6,
    Math.hypot(x - MathUtils.clamp(x, -83.5, -74.5), z + 73.6 - .9 * Math.sin((x + 79) * .42)) - 2.2
  );
  return Math.min(Math.abs(x - creek(z)) - 3.1 - .62 * Math.cos(z * .24),
    Math.hypot(x, z + 10) - 10, tributary, Math.hypot(x - 25, z + 6) - 5, spring);
}
export function bank(x, z) {
  return Math.min(naturalBank(x, z), streamBank(x, z));
}
export function path(x, z) {
  const u = MathUtils.clamp((x + 79) / 70, 0, 1);
  const nwTrail = Math.abs(z + 66.2 - 34.2 * u - 3 * Math.sin(u * tau)) * .89;
  const pondWalk = Math.hypot(x - MathUtils.clamp(x, -79, -70.6), z + 66.2 - .6 * Math.sin((x + 79) * .37));
  return Math.min(Math.abs(x + 7 + 4 * Math.sin(z * .17)),
    Math.abs(z - 18 - 2 * Math.sin(x * .2)), nwTrail, pondWalk);
}

export const moonSquare = [-79, 4, -47];
function terrainHeight(x, z) {
  const distance = valleyDistance(x, z);
  if (distance <= 34) return 1;
  const hill = .28 * Math.sin(x * .33 + z * .06) + .17 * Math.cos(.49 * z)
    + .06 * Math.sin(x * .98 + z * .76);
  const hollow = Math.min(MathUtils.smoothstep(Math.hypot(x + 79, z + 76), 14.5, 23.5),
    MathUtils.smoothstep(Math.hypot(x - moonSquare[0], z - moonSquare[2]), 12, 18));
  const ridge = MathUtils.smoothstep(Math.hypot(x, z), 32, 94) * hollow;
  const dry = desert(x, z);
  let relief = ridge * (9 + 4 * Math.sin(.18 * x) + 4 * Math.cos(.22 * z)) * (1 - wetland(x, z));
  if (dry) relief = MathUtils.lerp(relief, 1.4 + .83 * Math.sin(.14 * x + .08 * z) + mesa(x, z), dry);
  const y = -1.1 + MathUtils.smoothstep(naturalBank(x, z), -2.4, 2.8)
    * (2 + hill + relief);
  return distance < 53 ? MathUtils.lerp(1, y, MathUtils.smoothstep(distance, 34, 53)) : y;
}

export function ground(x, z) {
  const y = terrainHeight(x, z), shore = streamBank(x, z);
  if (shore >= 8) return y;
  // Cut through the flat flower meadow as well as the surrounding mountains.
  if (shore < 0) return Math.min(y, -1.1 * MathUtils.smoothstep(-shore, 0, 1.4));
  const bench = MathUtils.smoothstep(shore, 0, 1.5);
  return Math.min(y, bench + Math.max(0, y - 1) * MathUtils.smoothstep(shore, 2.5, 8));
}
