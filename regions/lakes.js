import { meditationHall } from '../components/civic.js';
import { settlements, skyBridges, skyHub, skyMeditation, tau } from '../world/geography.js';
import { bridge, deck, house, lantern } from '../generators/architecture.js';
import { fern, flower, vine } from '../generators/botany.js';
import { dragonfly, fireflies, swarm } from '../generators/life.js';
import { waterfall } from '../generators/water.js';

export function build(b) {
  for (const link of skyBridges) bridge(b, link);
  for (const { at: [x, y, z], radius } of settlements.filter(site => site.floating)) {
    for (let i = 0; i < 7; i++) {
      const a = tau * (i + .5) / 7;
      vine(b, x + Math.sin(a) * radius, y - .3, z + Math.cos(a) * radius, 3 + i % 4);
    }
    if (radius < skyHub.radius) continue;
    const pool = z + 7.8;
    b.add('platform', 0x237c9a, x, y + .04, pool, 3.4, .08, 2.6);
    b.add('ring', 0xeeb66a, x, y + .08, pool, 3.4, 2.6, 1, [Math.PI / 2, 0, 0], 'gold');
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4, r = .75 + i % 3 * .68;
      const px = x + Math.sin(angle) * r, pz = pool + .8 * Math.cos(angle) * r;
      b.add('platform', 0x64c982, px, y + .1, pz, .53, .04, .41);
      if (i % 2) flower(b, px, y + .24, pz, .53, 0xffbedd, 10);
    }
    for (const side of [-1, 1]) {
      lantern(b, x + side * 4.2, y, pool, 1.24);
      fern(b, x + side * 4.2, y, pool, 1.12);
      for (let i = 0; i < 6; i++) {
        const px = x + side * (6 + .65 * i), pz = z + 4.1 + Math.sin(i);
        fern(b, px, y, pz, .78);
        flower(b, px, y + .5, pz, .6, i % 2 ? 0xb3ffff : 0xa593ff, 8);
      }
    }
  }
  // Four expanded meditation islands closest to the mainland (no new lightway stations).
  for (const [idx, recipe] of skyMeditation.entries()) {
    const { x, y, z } = recipe;
    deck(b, x, y, z, 7.4, true);
    house(b, recipe, [meditationHall]);
    for (let i = 0; i < 6; i++) {
      const a = tau * i / 6;
      vine(b, x + Math.sin(a) * 7.2, y - .3, z + Math.cos(a) * 7.2, 4 + i % 3);
    }
    lantern(b, x + Math.sin(recipe.yaw) * 5.2 + Math.cos(recipe.yaw) * 2.1, y,
      z + Math.cos(recipe.yaw) * 5.2 - Math.sin(recipe.yaw) * 2.1, 1.15);
    swarm(b, x, y + 1.8, z, 1, true, `sky-med-${idx}`);
  }
  // Four remaining decorative small floating islands.
  for (const [x, y, z, r] of [[303, 13, 295, 3.6], [327, 18, 298, 3], [265, 26, 328, 4], [297, 29, 327, 3]]) {
    deck(b, x, y, z, r, true);
    vine(b, x, y - .3, z + r, r * 1.4);
  }
  // Waterfalls on all 6 built station islands pouring into the lake below.
  waterfall(b, { x: 278, z: 291.7, height: skyHub.at[1], width: 2.2, run: 2.3 });
  waterfall(b, { x: 314, z: 268.3, height: 28, width: 2.0, run: -2.3 });
  waterfall(b, { x: 253.8, z: 269.9, height: 26, width: 2.1, drift: 2.0, run: -3.5 });
  waterfall(b, { x: 254.5, z: 305.5, height: 16, width: 2.0, drift: 1.63, run: -1.63 });
  waterfall(b, { x: 288, z: 307.4, height: 19, width: 2.0, drift: 1.99, run: -1.15 });
  waterfall(b, { x: 305.5, z: 318.5, height: 23, width: 2.0, drift: -1.77, run: 1.77 });
  // 21 elves total across Sky Lakes (5 sky + 3 lotus + 3 rain + 2*3 cays + 4 meditation).
  swarm(b, 280, 24, 280, 5, true, 'sky-hub');
  swarm(b, 248, 28, 280, 3, true, 'lotus-exchange');
  swarm(b, 312, 30, 280, 3, true, 'rain-archive');
  swarm(b, 248, 18, 312, 2, true, 'mist-cay');
  swarm(b, 280, 21, 312, 2, true, 'azure-cay');
  swarm(b, 312, 25, 312, 2, true, 'lily-cay');
  dragonfly(b, 280, 25.1, 287.8, 1.0, 0x55e2ff);
  dragonfly(b, 248, 27.1, 287.8, .95, 0x7df7d4);
  dragonfly(b, 278, 1.7, 294, 1.0, 0x80c4ff);
  fireflies(b, 278, 1.3, 295, 14, 7.0);
  fireflies(b, 255, 1.3, 275, 12, 6.0);
  fireflies(b, 280, 24.8, 287.8, 10, 4.5);
}
