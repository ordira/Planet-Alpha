import { Vector3 } from 'three';
import { bridge, deck, house, lantern } from '../generators/architecture.js';
import { tree, flower, vine } from '../generators/botany.js';
import { waterfall } from '../generators/water.js';
import { swarm } from '../generators/life.js';
import { ground, market, settlements, village, windleaf } from '../world/geography.js';

export function build(b) {
  tree(b, { x: 0, z: -12, height: 35, radius: 14, hero: true });
  for (const [x, z, height, radius] of [[-21, 0, 20, 4.5], [-12, -7, 16, 4.5], [11, -8, 16, 3]]) {
    tree(b, { x, z, height, radius });
  }
  deck(b, -14, 4, 5, 7, false, settlements.find(site => site.id === 'dew').bridge);
  deck(b, 15, 7, 4, 6.7, false, windleaf.bridge);
  deck(b, 0, 32, -4, 7.4, true);
  for (const recipe of [...village.buildings, ...market.buildings]) house(b, recipe);
  house(b, { name: 'Council Dome', kind: 'dome', x: 0, y: 32, z: -5, width: 10, depth: 9, height: 7.6 });
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, h = 3 + i * 1.57, r = 6.9;
    const x = Math.sin(a) * r, z = -12 + Math.cos(a) * r;
    b.beam(new Vector3(0, h - 2, -12), new Vector3(x, h, z), .56, 0x855337);
    house(b, { kind: 'drop', x, y: h, z, width: 3.4, depth: 3.4, height: 4.5, yaw: a, ribs: 5 });
  }
  bridge(b, { start: [-8, 4, 7], end: [10, 7, 7], arch: -.84 });
  bridge(b, { start: [15, 7, 10.6], end: [18, ground(18, 19), 19], arch: -.35 });
  bridge(b, { start: [-1.5, ground(-1.5, 18), 18], end: [11.5, ground(11.5, 18), 18], arch: 1.1 });
  waterfall(b, { x: 9.8, z: 3.4, height: 7, width: 3.2, drift: -4, run: 2.45 });
  for (let j = 0; j < 10; j++) vine(b, 10 + j, 6.7, 8 + Math.sin(j * .3), 2 + Math.cos(j));
  for (let i = 0; i < 3; i++) {
    flower(b, 11.8 + i * 2.6, 7.2, 5, .92, [0xff7989, 0xfdd760, 0xb484ff][i]);
  }
  lantern(b, -12.3, 4, 9.6, 1.36, true);
  swarm(b, -14, 5, 7, 2, true);
  swarm(b, 6, 1, 11, 5);
}
