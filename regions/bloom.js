import { Vector3 } from 'three';
import { bridge, lantern } from '../generators/architecture.js';
import { fern, flower, tree } from '../generators/botany.js';
import { fireflies, fox, squirrel, swarm } from '../generators/life.js';
import { ground, tau } from '../world/geography.js';

export function build(b) {
  flower(b, -5, 3.2, 31, 6, 0xfff0d3, 19);
  b.add('ball', 0xffbb33, -5, 3.44, 31, 2.6, .6, 2.6);
  b.add('post', 0x638541, -5, 1.75, 31, .72, 3.3, .72);
  b.shapes.push({ x: -5, z: 31, extent: 5, surface: (u, v) => Math.hypot(u, v) < 5 ? 4 : -Infinity });
  fern(b, -5, 1, 31, 4.4);
  bridge(b, { start: [-6, 4, 28], end: [-14, 4, 11], arch: -.68 });
  tree(b, { x: -24, z: 22, height: 19, radius: 5.5 });
  tree(b, { x: 27, z: 22, height: 22, radius: 6 });
  for (let i = 0; i < 15; i++) {
    const x = -5 + Math.cos(i * tau / 15) * 2;
    b.add('ball', 0xffdf69, x, 3.95, 31 + Math.sin(i * tau / 15) * 2, .21);
  }
  const y = ground(-5, 23);
  lantern(b, -5, y, 23, 1.6);
  b.actions.push({ label: 'View the Life Tree', position: new Vector3(-3, 6.3, 25), radius: 3,
    eye: new Vector3(-6, 17, 39), target: new Vector3(0, 16, -6) });
  swarm(b, -4, 5, 22, 5);
  swarm(b, -5, 5.2, 28, 2, true, 'first-bloom');
  squirrel(b, -18, 23, 1.05, 0xc26e36);
  fox(b, 10, 25, 1.05, 0xe86a2c);
  fireflies(b, 2.1, 1.1, 26, 10, 5.0);
}
