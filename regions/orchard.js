import { bridge, deck, house, lantern } from '../generators/architecture.js';
import { tree } from '../generators/botany.js';
import { cat, dragonfly, fireflies, squirrel, swarm } from '../generators/life.js';
import { ground, windleaf } from '../world/geography.js';
import { waterfall } from '../generators/water.js';
import { hallFloor, orrery, hallLights, stargazingSeats, constellations } from '../components/observatory.js';

export function build(b) {
  tree(b, { x: 29, z: 15, height: 17, radius: 3.6 });
  for (const x of [32, 36, 42, 46]) {
    for (const z of [-10, -5, 0, 5, 10]) tree(b, { x, z, height: 5, radius: 1.8, fruit: true });
  }
  lantern(b, 39, ground(39, -6), -6, 1.45);
  squirrel(b, 34, -2, 1.05, 0xc97638);
  squirrel(b, 43, 3, 1.0, 0xb55e2c);
  cat(b, 38.5, 7.5, 1.02, 0xe08f55);
  dragonfly(b, 26.5, 2.2, -3.5, 1.0, 0xffb84d);
  fireflies(b, 26.5, 1.4, -4, 10, 4.5);
  swarm(b, 39, 2.55, 1, 5);
  swarm(b, 24, 16.4, -14, 4, true, 'starlight-hall');
  deck(b, 24, 15, -14.5, 8.6, true, windleaf.bridge);
  waterfall(b, { x: 26, z: -6.6, height: 15, width: 2.2, run: 1.6 });
  house(b, windleaf.buildings[0], [hallFloor, orrery, hallLights, stargazingSeats, constellations]);
  bridge(b, windleaf.bridge);
}
