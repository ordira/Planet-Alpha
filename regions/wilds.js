import { house, lantern } from '../generators/architecture.js';
import { tree } from '../generators/botany.js';
import { fox, rabbit, squirrel, swarm } from '../generators/life.js';
import { campfire } from '../components/campfire.js';
import { ground, wilds } from '../world/geography.js';

export function build(b) {
  for (let i = 0; i < 15; i++) {
    const x = -35 + Math.cos(i * .38) * 10, z = -6 - Math.sin(i * .38) * 12;
    tree(b, { x, z, height: 11 + i % 4 * 3, radius: 4 });
  }
  for (const recipe of wilds.buildings) house(b, recipe);
  lantern(b, -37, ground(-37, 0), 0, 1.6);
  campfire(b, { x: -39.25, y: ground(-39.25, 1.5), z: 1.5 });
  rabbit(b, -34, 1, 1.35, 0xffc799);
  fox(b, -29.5, -2.5, 1.08, 0xe86a2c);
  squirrel(b, -32.5, -9.5, 1.05, 0xb8622e);
  squirrel(b, -41.5, -3.5, 1.0, 0xcf7c3c);
  swarm(b, -35, 2.3, 0, 3, true, 'wilds');
}
