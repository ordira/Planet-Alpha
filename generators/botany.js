import { Box3, Vector3 } from 'three';
import { bank, biome, desertStops, ground, nearSettlement, overlapsBuilding, overlapsBuildingPoint, overlapsBuildingSegment, path, random, SIZE, tau, trackRadius, valleyDistance, windleaf } from '../world/geography.js';
import { overlapsLightway } from '../world/lightways.js';

const greens = [0x177359, 0x36a95e, 0x77bf43, 0xaacf4a, 0x28896a];
const petals = [0xff668c, 0xffb52d, 0xffeee1, 0xc48aff, 0xff8273];

export function flower(b, x, y, z, r, color, count = 6) {
  if (!b.isBuilding && overlapsBuildingPoint(x, y + r * .1, z, r + .15)) return;
  for (let i = 0; i < count; i++) {
    b.add('leaf', color, x, y, z, r * .39, r, r * .67, [1.42, i * tau / count, 0], 'petal');
  }
  b.add('bud', 0xffc034, x, y + r * .08, z, r * .34, r * .23, r * .34, undefined, 'glow');
}

export function fern(b, x, y, z, r) {
  if (!b.isBuilding && overlapsBuildingPoint(x, y + r * .4, z, r + .15)) return;
  for (let j = 0; j < 9; j++) {
    b.add('leaf', greens[j % 5], x, y, z, r * .23, r * (1 + .26 * Math.cos(j)), r,
      [.46 + j * .1, j * 2.4, 0], 'wind');
  }
}

export function mushroom(b, { x, z, y = ground(x, z), height, radius,
  color = 0x8b5cf6, spots = 0xfff2c6, tilt = [0, 0, 0], collide = radius >= 1.1 }) {
  const stem = radius * .23, capH = height * .42, stalkH = height - capH * .78;
  const leanX = Math.sin(x * 1.7 + z) * radius * .14, leanZ = Math.cos(z * 1.3 - x) * radius * .14;
  const base = new Vector3(x, y - .08, z);
  const mid = new Vector3(x + leanX * .6, y + stalkH * .52, z + leanZ * .6);
  const top = new Vector3(x + leanX, y + stalkH, z + leanZ);
  b.beam(base, mid, stem, 0xf3e5cb);
  b.beam(mid, top, stem * .78, 0xf8eedb);
  b.add('ring', 0xffe8bd, mid.x, mid.y + stalkH * .1, mid.z, stem * 1.45, stem * 1.45, .9,
    [Math.PI / 2, 0, 0]);
  b.add('cap', color, top.x, top.y - capH * .08, top.z, radius, capH, radius, tilt);
  b.add('ring', spots, top.x, top.y, top.z, radius * .72, radius * .72, .68,
    [Math.PI / 2 + tilt[0], tilt[1], tilt[2]], 'glow');
  if (collide) {
    b.shapes.push({ x, z, radius: stem * .95, extent: stem + .2, base: y - .2, top: y + stalkH });
  }
  if (!b.detailed) return top;
  for (let i = 0; i < 7; i++) {
    const a = i * tau / 7 + x * .3, outer = i < 5;
    const r = radius * (outer ? .71 : .41), h = top.y - capH * .08 + capH * (outer ? .66 : .88);
    const sz = radius * (outer ? .15 : .12);
    b.add('ball', spots, top.x + Math.sin(a) * r, h, top.z + Math.cos(a) * r,
      sz, sz * .34, sz, [outer ? .66 : .42, a, 0], 'glow');
  }
  return top;
}

export function vine(b, x, y, z, length) {
  const bounds = new Box3(new Vector3(x, y - length, z), new Vector3(x, y, z)).expandByScalar(.3);
  if (overlapsLightway(bounds) || (!b.isBuilding && overlapsBuilding(bounds))) return;
  b.add('post', 0x346434, x, y - length / 2, z, .027, length, .027);
  for (let i = 0; i < length * 2; i++) {
    b.add('leaf', greens[i % 5], x, y - i * .5, z, .16, .52, .32, [2.36, i * 2.38, 0], 'wind');
  }
  b.add('bud', 0xffdd74, x, y - length, z, .09, .19, .09, undefined, 'glow');
}

export function tree(b, { x, z, height, radius, fruit = false, hero = false, branches = {} }) {
  const y = hero ? -.85 : ground(x, z);
  const trunk = hero ? 3.55 : height * .047;
  if (!hero && (overlapsBuildingPoint(x, y + height * .4, z, trunk + .35)
      || overlapsBuildingSegment(new Vector3(x, y, z), new Vector3(x, y + height * .85, z), trunk + .35))) return;
  const wood = hero ? 0x805036 : 0x714431;
  function addTrunk() {
    b.shapes.push({ x, z, radius: trunk * .87, extent: trunk, base: y, top: y + height * .85 });
    b.add('bough', wood, x, y + height * .39, z, trunk, height * .8, trunk, undefined, 'bark');
  }
  if (!b.detailed) {
    if (b.add('crown', 0x409457, x, y + height * .83, z, radius, radius * .78, radius, undefined, 'canopy')) {
      addTrunk();
    }
    return;
  }
  if (hero) {
    for (let i = 0; i < 14; i++) {
      const a = i * tau / 14;
      let last = new Vector3(x + 6 * Math.sin(a), -.45, z + 6 * Math.cos(a));
      for (let k = 1; k <= 10; k++) {
        const angle = a + k * .21, r = 3.9 - .19 * k;
        const p = new Vector3(x + r * Math.sin(angle), k * 2.6, z + r * Math.cos(angle));
        b.beam(last, p, 1.43 - k * .075, i % 2 ? 0x925638 : 0x673f35, 'bough', 'bark');
        if (i % 3 === 0) {
          const outer = v => v.clone().sub(new Vector3(x, v.y, z)).multiplyScalar(1.29).add(new Vector3(x, v.y, z));
          b.beam(outer(last), outer(p), .075, 0x9affa1, 'post', 'glow');
        }
        last = p;
      }
    }
  }
  const count = hero ? 26 : 6;
  let hasCrown = false;
  for (let j = 0; j < count; j++) {
    const custom = branches[j];
    const a = custom?.angle ?? (j * 2.4 + x), dx = Math.sin(a), dz = Math.cos(a);
    const h = custom?.height ?? (y + height * (.58 + .38 * j / count));
    const reach = custom?.reach ?? (radius * (1 - .5 * j / count));
    const drop = custom?.drop ?? height * .23;
    const forkDrop = custom?.forkDrop ?? (custom?.drop !== undefined ? drop * .6 : height * .15);
    const bough = custom?.bough ?? trunk * .61;
    const twig = custom?.twig ?? (custom?.bough !== undefined ? bough * .7 : trunk * .42);
    const start = new Vector3(x, h - drop, z);
    const fork = new Vector3(x + dx * reach * .59, h - forkDrop, z + dz * reach * .59);
    const tip = new Vector3(x + dx * reach, h, z + dz * reach);
    const branch = new Box3().setFromPoints([start, fork, tip]).expandByScalar(bough);
    if (overlapsLightway(branch) || overlapsBuildingSegment(start, fork, bough)
        || overlapsBuildingSegment(fork, tip, twig)) continue;
    let leafy = false;
    const r = radius * (hero ? .34 : .69);
    for (let k = 0; k < (hero ? 14 : 4); k++) {
      const px = tip.x + Math.cos(k * 2.4) * r * .54, pz = tip.z + Math.sin(k * 2.4) * r * .54;
      const size = r * (.55 + .18 * Math.sin(k + j));
      const py = h + k * r * .045, tint = greens[(k + j) % 5];
      if (!b.add('crown', tint, px, py, pz, size * 1.2, size * .78, size, [.1, a + k, .15], 'canopy')) continue;
      leafy = true;
      for (let l = 0; l < 4; l++) {
        const angle = a + l * Math.PI / 2;
        b.add('sheet', tint, px + Math.sin(angle) * size * .91, py + size * .19,
          pz + Math.cos(angle) * size * .91, size * 1.14, size * .93, 1,
          [-.38, angle, k], 'foliage');
      }
      if (fruit) {
        for (let n = 0; n < 3; n++) {
          const fx = px + Math.sin(k + n * 2) * size, fz = pz + Math.cos(k + n * 2) * size;
          if (!overlapsBuildingPoint(fx, h - .37, fz, .22)) {
            b.add('ball', n ? 0xff7726 : 0xffc450, fx, h - .37, fz, .16, .2, .16);
          }
        }
      }
    }
    if (!leafy) continue;
    hasCrown = true;
    b.beam(start, fork, bough, wood, 'bough', 'bark');
    b.beam(fork, tip, twig, wood, 'bough', 'bark');
    if (hero || j === 0) vine(b, tip.x, h, tip.z, (hero ? 6 : 2) + Math.sin(a) * 1.7);
  }
  if (hero || hasCrown) addTrunk();
}

export function saguaro(b, x, y, z, height) {
  const r = height * .075;
  const stalk = (px, base, h, width) => {
    b.add('post', 0x4b9360, px, base + h / 2, z, width, h, width);
    b.add('ball', 0x64a958, px, base + h, z, width, width, width);
  };
  stalk(x, y - .08, height, r);
  for (const side of [-1, 1]) {
    const base = y + height * (.45 + side * .1);
    b.add('post', 0x4b9360, x + side * r * 1.5, base, z, r * .7, r * 3, r * .7, [0, 0, Math.PI / 2]);
    stalk(x + side * r * 3, base, height * (.3 - side * .055), r * .73);
  }
  if (b.detailed) flower(b, x, y + height + r * .83, z, r * 1.15, 0xff5475);
  if (height > 2) b.shapes.push({ x, z, radius: r, extent: r, base: y, top: y + height });
}

function marshPlant(b, x, z, shore, r, i) {
  if (shore < -1.2) {
    if (i % 4) return;
    b.add('platform', 0x57b75e, x, .038, z, r, .05, r * .85);
    if (i % 12 === 0) flower(b, x, .11, z, r * .67, 0xffb8db, 9);
  } else if (shore < 1.8) {
    const h = 1.2 + r * 2, y = ground(x, z);
    b.add('post', 0x488455, x, y + h * .5, z, .037, h, .037);
    b.add('ball', 0x9b5229, x, y + h, z, .075, .26, .075);
    b.add('leaf', 0x8cb738, x, y, z, .12, h, .1, [.44, x, 0], 'wind');
  }
}

export function landscape(b, cx, cz) {
  const rand = random(71203 + cx * 31 + cz * 731);
  const hall = windleaf.buildings[0];
  const point = () => [cx + (rand() - .5) * SIZE, cz + (rand() - .5) * SIZE];
  for (let i = 0; i < 24; i++) {
    const [x, z] = point(), height = 6 + 12 * rand();
    if (Math.hypot(x - hall.x, z - hall.z) < hall.width / 2 + height * .5
      && ground(x, z) + height * 1.18 > hall.y) continue;
    if (bank(x, z) < 2 || path(x, z) < 2 || nearSettlement(x, z, height * .45)
      || overlapsBuildingPoint(x, ground(x, z) + 1.5, z, height * .3 + 1.5) || Math.hypot(x, z) < 34 ||
      Math.hypot(x + 79, z + 76) < 16.5 ||
      (Math.abs(z) < 15 && Math.abs(x) < 49) || (x > 16 && x < 32 && z < 38 && z > 16)) continue;
    const zone = biome(x, z);
    if (zone === 'valley') {
      if (valleyDistance(x, z) > 34) b.add('crown', 0x5eae5b, x, ground(x, z), z, 2.1, 1.4, 1.7, undefined, 'canopy');
    } else if (zone === 'desert') {
      if (!desertStops.some(s => Math.hypot(x - s.at[0], z - s.at[2]) < 6)) saguaro(b, x, ground(x, z), z, height * .31);
    } else if (zone === 'forest' || i % 5 === 0) {
      tree(b, { x, z, height: zone === 'forest' ? height : height * .5, radius: height * .25 });
    }
  }
  if (!b.detailed) return;
  for (let i = 0; i < 1850; i++) {
    const [x, z] = point(), y = ground(x, z), d = bank(x, z);
    const r = .16 + .42 * rand();
    const zone = biome(x, z);
    if (overlapsBuildingPoint(x, y + .5, z, r * 1.5 + .75)) continue;
    if (zone === 'valley' && Math.abs(valleyDistance(x, z) - trackRadius) < 3) continue;
    if (zone === 'desert') {
      if (i % 13 === 0) b.add('stone', i % 2 ? 0xbd6643 : 0xf4c07e, x, y, z, r, r * .6, r);
      if (i % 37 === 0) fern(b, x, y, z, r * 1.6);
      if (i % 67 === 0) saguaro(b, x, y, z, r * 2.5);
      continue;
    }
    if (zone === 'wetland' && d < 1.8) {
      if (i % 3 === 0) marshPlant(b, x, z, d, r, i);
      continue;
    }
    if (d < 1.2 && d > -.9 && i % 3 === 0) {
      b.add('stone', i % 2 ? 0x67847a : 0x8eb09b, x, y, z, r * 1.3, r * .73, r, [0, x, .1]);
    }
    if (y < .08 || path(x, z) < 1.1 || nearSettlement(x, z, .5)) continue;
    b.add('grass', greens[1 + i % 3], x, y - .04, z, r, r, r, [0, z, 0], 'wind');
    if (i % 16 === 0) fern(b, x, y, z, r * 1.65);
    if (i % 9 === 0) {
      b.add('post', 0x428831, x, y + r * .39, z, .018, r * .81, .018);
      flower(b, x, y + r * .78, z, r * .54, petals[i % 5]);
    }
  }
}
