import { settlements, skyBridges, skyHub, tau } from '../world/geography.js';
import { bridge, deck, lantern } from '../generators/architecture.js';
import { fern, flower, vine } from '../generators/botany.js';
import { swarm } from '../generators/life.js';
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
  for (const [x, y, z, r] of [[258, 33, 261, 4], [271, 15, 260, 3], [293, 31, 263, 5],
    [303, 13, 295, 3.6], [262, 12, 298, 4], [327, 18, 298, 3], [265, 26, 328, 4], [297, 29, 327, 3]]) {
    deck(b, x, y, z, r, true);
    vine(b, x, y - .3, z + r, r * 1.4);
  }
  waterfall(b, { x: 278, z: 291.7, height: skyHub.at[1], width: 2.2, run: 2.3 });
  waterfall(b, { x: 314, z: 268.3, height: 28, width: 2, run: -2.3 });
  swarm(b, 280, 24, 280, 3, true);
  swarm(b, 248, 28, 280, 2, true);
  swarm(b, 280, 21, 312, 2, true);
}
