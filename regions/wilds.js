import { house, lantern } from '../generators/architecture.js';
import { tree } from '../generators/botany.js';
import { rabbit, swarm } from '../generators/life.js';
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
  swarm(b, -35, 2.3, 0, 3, true, 'wilds');
}
