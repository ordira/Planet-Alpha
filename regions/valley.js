import { Vector3 } from 'three';
import { councilDome, performanceHall } from '../components/civic.js';
import { deck, house, lantern } from '../generators/architecture.js';
import { flowerStops, onRing } from '../world/flowerRail.js';
import { bank, ground, nearSettlement, random, tau, valleyTerraces } from '../world/geography.js';
import { crystalTrack } from '../generators/flowerRail.js';
import { fern, flower } from '../generators/botany.js';
import { cat, dragonfly, fireflies, fox, frog, rabbit, squirrel, swarm } from '../generators/life.js';
import { leafCanopy } from '../components/exterior.js';

function blossom(b, x, y, z, r, color, count, tilt = 0) {
  for (let i = 0; i < count; i++) {
    const angle = i * tau / count;
    b.add('floret', color, x, y, z, r * .53, r, r * .55, [1.21 + tilt, angle, 0], 'petal');
  }
  b.add('bud', 0xffcf64, x, y + r * .14, z, r * .29, r * .26, r * .29);
}

function orchardTree(b, x, z, size, peach) {
  const crown = new Vector3(x, 1 + size * 1.7, z);
  b.beam(new Vector3(x, 1, z), crown, .15, 0x875035);
  b.shapes.push({ x, z, radius: .15, extent: .15, base: 1, top: crown.y });
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5 + z;
    const tip = new Vector3(x + Math.sin(a) * size, crown.y + (.48 + i % 3 * .35) * size, z + Math.cos(a) * size);
    b.beam(crown, tip, .078, 0x794431);
    const tint = peach ? [0xff9b8d, 0xffbd94, 0xff8682] : [0xffb5db, 0xffdae8, 0xff9ccb];
    b.add('crown', tint[i % 3], ...tip, size * .94, size * .65, size * .91);
    for (let k = 0; k < 5; k++) {
      const px = tip.x + Math.cos(a + k) * size * .91, pz = tip.z + Math.sin(a + k) * size * .91;
      if (peach && k % 2) b.add('ball', 0xff8040, px, tip.y - .48, pz, .16, .19, .16);
      else {
        b.add('bud', tint[(k + 1) % 3], px, tip.y, pz, .36, .3, .34);
        blossom(b, px, tip.y + .24, pz, .35, peach ? 0xffded3 : 0xfff6fc, 5);
        blossom(b, px, tip.y - .22, pz, .32, tint[1], 5, .83);
      }
    }
  }
}

function shrub(b, x, z, size, garden, rand) {
  const h = 1 + size * .58;
  b.add('crown', rand() > .5 ? 0x408554 : 0x69ad60, x, h, z, size, size * .84, size);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, r = i ? .64 * size : 0;
    const px = x + r * Math.cos(a), pz = z + r * Math.sin(a), y = h + size * (i ? .59 : .9);
    if (garden === 5) {
      const tint = [0x7ebaff, 0x9c8bff, 0xffb4eb][i % 3];
      for (let j = 0; j < 12; j++) {
        const u = Math.sqrt(j / 12);
        b.add('bud', tint, px + Math.cos(j * 2.4) * u * .34, y + .36 * (1 - u * u),
          pz + Math.sin(j * 2.4) * u * .34, .155, .145, .155);
      }
    } else if (garden === 4) {
      for (let j = 0; j < 8; j++) {
        const d = .024 * j;
        b.add('floret', j % 2 ? 0xc41848 : 0xff4561, px + Math.sin(j * 2.4) * d, y, pz + Math.cos(j * 2.4) * d,
          .16, .39 - d * .45, .2, [.24 + d * 2, j * 2.4, 0], 'petal');
      }
    } else {
      const tint = garden === 3 ? 0xf64e8b : flowerStops[garden].color;
      blossom(b, px, y, pz, .4 * size, tint, 9);
      if (garden === 3) {
        blossom(b, px, y + .09, pz, .29 * size, 0xff9bc0, 8);
        blossom(b, px, y + .18, pz, .2 * size, 0xffd7df, 7);
      }
    }
  }
}

export function build(b) {
  crystalTrack(b);
  const rand = random(5042);
  for (const [i, { angle, color }] of flowerStops.entries()) {
    for (let k = 0; k < 40; k++) {
      const a = angle + (rand() - .5) * .94;
      const radius = k % 3 === 0 ? 15 + rand() * 3.9 : 27.2 + rand() * 6;
      if (i === 0 && Math.abs(a) < .16) continue;
      const { x, z } = onRing(a, radius, 1);
      if (bank(x, z) < 1.6 || nearSettlement(x, z, 1.1)) continue;
      shrub(b, x, z, .58 + rand() * .63, i, rand);
    }
    if (i === 1 || i === 2) {
      for (let k = 0; k < 12; k++) {
        const { x, z } = onRing(angle + (k % 6 - 2.5) * .15, k < 6 ? 27.7 : 32, 1);
        if (bank(x, z) < 2 || nearSettlement(x, z, 1.6) || ground(x, z) < .95) continue;
        orchardTree(b, x, z, .9 + rand() * .46, i === 1);
      }
    }
    if (i === 0) {
      for (const side of [-1, 1]) {
        const x = 280 + side * 4.8, z = -54;
        leafCanopy(b, x, 4.14, z, 2.4, side > 0 ? color : 0xffb655);
        b.add('box', 0xb87648, x, 1.48, z, 3.2, .96, .79);
        b.shapes.push({ x, z, width: 3.2, depth: .79, yaw: 0, extent: 2, base: 1, top: 1.96 });
        for (const dir of [-1, 1]) b.add('post', 0x438456, x + dir * 1.4, 2.4, z, .08, 2.8, .08);
        for (let n = -2; n <= 2; n++) {
          fern(b, x + n * .51, 1.97, z, .45);
          flower(b, x + n * .51, 2.32, z, .34, flowerStops[n + 2].color);
        }
      }
    }
    const elf = onRing(angle + .28, 18, 2.1);
    swarm(b, ...elf, 1, true, `valley-garden-${i}`);
  }
  // Two hillside building zones: Blossom Assembly Terrace (east) & Starbloom Performance Terrace (west).
  const assembly = valleyTerraces.assembly;
  const [ax, ay, az] = assembly.at;
  deck(b, ax, ay, az, assembly.radius, false);
  for (const recipe of assembly.buildings) {
    house(b, recipe, recipe.id === 'blossom-assembly-hall' ? [councilDome] : undefined);
  }
  lantern(b, ax - 6.8, ay, az - 2.2, 1.25);
  lantern(b, ax - 6.8, ay, az + 2.2, 1.25);
  flower(b, ax - 2.5, ay + .28, az - 7.8, .9, 0xff9ec7, 10);
  flower(b, ax - 2.5, ay + .28, az + 7.8, .9, 0xffd56a, 10);

  const perf = valleyTerraces.performance;
  const [px, py, pz] = perf.at;
  deck(b, px, py, pz, perf.radius, false);
  for (const recipe of perf.buildings) {
    house(b, recipe, recipe.id === 'starbloom-performance-hall' ? [performanceHall] : undefined);
  }
  lantern(b, px + 6.8, py, pz - 2.2, 1.25);
  lantern(b, px + 6.8, py, pz + 2.2, 1.25);
  flower(b, px + 2.5, py + .28, pz - 7.8, .9, 0xc89eff, 10);
  flower(b, px + 2.5, py + .28, pz + 7.8, .9, 0xff94c9, 10);

  // 18 elves across Flower Valley (4 plaza + 6 gardens + 4 assembly + 4 performance).
  swarm(b, 280, 3.4, -80, 4, true, 'valley-plaza');
  swarm(b, ax - 1.5, ay + 1.8, az, 4, true, 'valley-assembly');
  swarm(b, px + 1.5, py + 1.8, pz, 4, true, 'valley-performance');
  fox(b, 306, -68, 1.05, 0xef8552);
  cat(b, 278, -68, 1.05, 0xf5c89e);
  squirrel(b, 299, -95, 1.0, 0xd17e45);
  rabbit(b, 275, -86, 1.15, 0xfff3f8);
  frog(b, 296, -59, .98, 0x5fd068);
  dragonfly(b, 296, 2.0, -72, 1.0, 0xff94c9);
  dragonfly(b, 266, 2.0, -93, .95, 0x6ce8e0);
  fireflies(b, 296, 1.2, -72, 12, 6.0);
  fireflies(b, 266, 1.2, -93, 12, 6.0);
}
