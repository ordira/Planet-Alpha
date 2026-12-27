import { Vector3 } from 'three';
import { councilDome } from '../components/civic.js';
import { bridge, deck, house, lantern } from '../generators/architecture.js';
import { tree, flower, vine } from '../generators/botany.js';
import { waterfall } from '../generators/water.js';
import { cat, dragonfly, fireflies, frog, squirrel, swarm } from '../generators/life.js';
import { canopyCouncil, ground, market, settlements, treeHouses, village, windleaf } from '../world/geography.js';

export function build(b) {
  tree(b, {
    x: 0, z: -12, height: 35, radius: 14, hero: true,
    branches: {
      2: { angle: 4.92, height: 20, reach: 15.5 },
      15: { angle: 3.4, height: 24, reach: 16 },
      18: { angle: 5.585, height: 26.5, reach: 15.5, drop: 4, bough: 1.25 },
      19: { angle: 1.48, height: 31, reach: 13, drop: 2.6 },
      20: { angle: 5.85, height: 25, reach: 17, drop: 5.5, bough: 1.25 },
      24: { angle: 1.13, height: 31, reach: 14, drop: 2.6, bough: 1.25 }
    }
  });
  for (const [x, z, height, radius] of [[-21, 0, 20, 4.5], [-12, -7, 16, 4.5], [11, -8, 16, 3]]) {
    tree(b, { x, z, height, radius });
  }
  deck(b, -14, 4, 5, 7, false, settlements.find(site => site.id === 'dew').bridge);
  deck(b, 15, 7, 4, 6.7, false, windleaf.bridge);
  deck(b, 0, 32, -4, 7.4, true);
  for (const recipe of [...village.buildings, ...market.buildings]) house(b, recipe);
  house(b, canopyCouncil.buildings[0], [councilDome]);
  for (const recipe of treeHouses) {
    b.beam(new Vector3(0, recipe.y - 2.35, -12), new Vector3(recipe.x * .86, recipe.y - .85, -12 + (recipe.z + 12) * .86), .56, 0x855337);
    house(b, recipe);
  }
  bridge(b, { start: [-8, 4, 7], end: [10, 7, 7], arch: -.84 });
  bridge(b, { start: [15, 7, 10.6], end: [18, ground(18, 19), 19], arch: -.35 });
  bridge(b, { start: [-1.5, ground(-1.5, 18), 18], end: [11.5, ground(11.5, 18), 18], arch: 1.1 });
  waterfall(b, { x: 9.8, z: 3.4, height: 7, width: 3.2, drift: -4, run: 2.45 });
  for (let j = 0; j < 10; j++) vine(b, 10 + j, 6.7, 8 + Math.sin(j * .3), 2 + Math.cos(j));
  for (let i = 0; i < 3; i++) {
    flower(b, 11.2 + i * 2.1, 7.2, 5, .92, [0xff7989, 0xfdd760, 0xb484ff][i]);
  }
  lantern(b, -12.3, 4, 9.6, 1.36, true);
  // 17 elves in Heartwood (5 Dewdrop Village, 4 Leaf Market, 4 Canopy Council, 4 Dewdrop Square).
  swarm(b, -14, 5, 7, 5, true, 'dew-village');
  swarm(b, 15, 8.6, 6, 4, true, 'leaf-market');
  swarm(b, 0, 33.8, -2, 4, true, 'canopy-council');
  swarm(b, -36, 6.8, 31, 4, true, 'dew-square');
  swarm(b, 6, 1, 11, 5);
  cat(b, -8.5, 14.5, 1.05, 0xf2b574);
  squirrel(b, -18, -5.5, 1.05, 0xc26e36);
  squirrel(b, 14.5, 15.0, 1.0, 0xd48544);
  frog(b, 1.2, 14.5, 1.0, 0x57c454);
  dragonfly(b, 5.6, 1.6, 14, 1.0, 0x2ad4c8);
  dragonfly(b, 8.2, 2.0, 7.5, .95, 0x55a8ff);
  fireflies(b, 5.6, 1.1, 14, 12, 5.5);
  fireflies(b, 8.5, 1.6, 7.5, 10, 4.5);
}
