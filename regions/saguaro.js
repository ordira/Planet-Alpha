import { desertStops, ground, tau } from '../world/geography.js';
import { flower, saguaro } from '../generators/botany.js';
import { swarm } from '../generators/life.js';

export function build(b) {
  const [arch, garden, gate] = desertStops.map(s => s.at);
  const layers = [0xa6422b, 0xe07440, 0xfbb360, 0xc65330, 0xf28c51];
  for (const [x, z, r, n] of [[-333, 300, 3, 6], [-325, 300, 3, 6], [-322, 282, 6, 10],
    [-287, 280, 5, 8], [-283, 329, 5, 7], [-337, 321, 7, 9]]) {
    const y = ground(x, z);
    for (let i = 0; i < n; i++) {
      const width = r * (1 - .48 * i / n + .08 * Math.sin(i * 4));
      b.add('stone', layers[i % layers.length], x, y + 1.5 * i, z, width, 1.6, width * .87, [0, x, 0]);
    }
    b.shapes.push({ x, z, radius: r * .76, extent: r, base: y - 1, top: y + 1.5 * n });
  }
  b.add('stone', 0xdd6e3e, arch[0], 11.8, 300, 6.9, 1.8, 2.2);
  b.shapes.push({ x: arch[0], z: 300, width: 12, depth: 4, yaw: 0, extent: 7, base: 10, top: 13.6 });
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10, x = garden[0] + 5 * Math.cos(a), z = garden[2] + 5 * Math.sin(a);
    const y = ground(x, z), h = 2 + i % 3;
    b.add('bough', 0x925337, x, y + h / 2, z, .23, h, .23);
    for (let j = 0; j < 12; j++) {
      b.add('leaf', j % 2 ? 0xb6c44e : 0x4d994e, x, y + h, z, .39, 2.4, .4, [1.2 + j % 3 * .24, j * 2.4, 0], 'wind');
    }
    flower(b, x, y + h + .1, z, .62, 0xff7541);
  }
  for (const side of [-1, 1]) saguaro(b, gate[0] + side * 3.8, gate[1], gate[2], 7);
  swarm(b, -302, 6.6, 304, 4, true);
  swarm(b, garden[0], garden[1] + 2, garden[2], 2, true);
}
