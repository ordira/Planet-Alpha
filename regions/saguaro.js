import { Vector3 } from 'three';
import { councilDome } from '../components/civic.js';
import { bridge, deck, house, lantern } from '../generators/architecture.js';
import { desertStops, ground, saguaroMesas, tau } from '../world/geography.js';
import { flower, saguaro, vine } from '../generators/botany.js';
import { cat, fox, swarm, turtle } from '../generators/life.js';

function redRockMesa(b, x, z, topY, radius, layers) {
  const baseY = ground(x, z);
  const span = Math.max(2, topY - baseY - 2.0);
  const steps = Math.max(6, Math.ceil(span / 1.6));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const width = radius * (1.28 - .32 * t + .05 * Math.sin(i * 3.1));
    const py = baseY + span * (i + .45) / steps;
    b.add('stone', layers[i % layers.length], x, py, z, width, 1.65, width * .92, [0, x + i * .2, 0]);
  }
  b.shapes.push({ x, z, radius: radius * .86, extent: radius * 1.15, base: baseY - 1, top: topY - 1.1 });
}

export function build(b) {
  const [arch, garden, gate] = desertStops.map(s => s.at);
  const layers = [0xa6422b, 0xe07440, 0xfbb360, 0xc65330, 0xf28c51];
  for (const [x, z, r, n] of [[-333, 300, 3, 6], [-325, 300, 3, 6],
    [-287, 280, 5, 8], [-283, 329, 5, 7], [-337, 321, 7, 9]]) {
    const y = ground(x, z);
    for (let i = 0; i < n; i++) {
      const width = r * (1 - .48 * i / n + .08 * Math.sin(i * 4));
      b.add('stone', layers[i % layers.length], x, y + 1.5 * i, z, width, 1.6, width * .87, [0, x, 0]);
    }
    b.shapes.push({ x, z, radius: r * .76, extent: r, base: y - 1, top: y + 1.5 * n });
  }
  // Two grand red rock mountains hosting Mesa Sun Garden and Red Rock Council.
  const [sx, sy, sz] = saguaroMesas.sunAt;
  const [cx, cy, cz] = saguaroMesas.councilAt;
  redRockMesa(b, sx, sz, sy, 7.2, layers);
  redRockMesa(b, cx, cz, cy, 8.6, layers);
  deck(b, sx, sy, sz, 7.4, true, saguaroMesas.bridge);
  deck(b, cx, cy, cz, 8.6, true, saguaroMesas.bridge);
  bridge(b, saguaroMesas.bridge);
  house(b, saguaroMesas.buildings[0], [councilDome]);

  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10, fx = sx + Math.sin(a) * 5.2, fz = sz + Math.cos(a) * 5.2;
    flower(b, fx, sy + .34, fz, 1.28, i % 2 ? 0xffa838 : 0xff6f4c, 11);
    vine(b, fx, sy - .4, fz, 5 + i % 3);
  }
  b.add('post', 0xeeb66a, sx, sy + .65, sz, .45, 1.2, .45, undefined, 'gold');
  b.add('bud', 0xffe472, sx, sy + 1.75, sz, .85, 1.15, .85, undefined, 'glow');
  b.add('ring', 0xffbe54, sx, sy + 1.75, sz, 1.25, 1.25, .45, [.4, 0, .4], 'gold');
  lantern(b, sx + 3.2, sy, sz + 3.6, 1.25);
  lantern(b, cx + 4.8, cy, cz + 4.2, 1.3);
  b.actions.push({
    label: 'Inspect Mesa Sun', position: new Vector3(sx, sy, sz), radius: 3.8,
    eye: new Vector3(sx + 2.8, sy + 3.1, sz + 4.4), target: new Vector3(sx, sy + 1.75, sz)
  });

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
  // 18 elves across Saguaro Village, gardens, Mesa Sun and Red Rock Council.
  swarm(b, -302, 6.6, 304, 5, true, 'saguaro-village');
  swarm(b, garden[0], garden[1] + 2, garden[2], 3, true, 'yucca-gardens');
  swarm(b, arch[0], arch[1] + 2.2, arch[2], 2, true, 'sandstone-arch');
  swarm(b, sx, sy + 1.8, sz, 4, true, 'mesa-sun');
  swarm(b, cx, cy + 2.2, cz + 4.5, 4, true, 'red-rock-council');
  fox(b, -280, 307, 1.02, 0xebb97d);
  cat(b, -298, 321, 1.04, 0xd99b66);
  turtle(b, -324, 306, 1.25);
}
