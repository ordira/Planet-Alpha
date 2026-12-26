import { fern, flower } from '../generators/botany.js';
import { bookshelf, chair, lighting } from './interior.js';

const wood = 0x804932, brass = 0xeeb66a;

export function civicSign(b, { pos, turn, yaw, front, lintel, role }) {
  const at = (x, h, dz = 0) => pos(x, lintel + .76 + h, front + .26 + dz);
  b.add('ball', 0x17474c, ...at(0, 0), .61, .61, .12, turn);
  b.add('ring', brass, ...at(0, 0, .04), .59, .59, .88, turn, 'gold');
  if (role === 'library') {
    for (const side of [-1, 1]) {
      b.add('box', 0xffefbb, ...at(side * .2, 0, .14), .37, .52, .06, [0, yaw, side * .16], 'glow');
    }
  } else if (role === 'hall') {
    for (const x of [-.26, 0, .26]) b.add('post', brass, ...at(x, -.04, .15), .06, .43, .06);
    b.add('box', 0xffdb82, ...at(0, -.3, .15), .78, .09, .1, turn, 'glow');
    b.add('roof', brass, ...at(0, .19, .15), .42, .23, .1, turn);
  } else if (role === 'market') {
    for (const side of [-1, 1]) b.add('ball', 0xff6950, ...at(.18 * side, -.11, .16), .21);
    b.add('leaf', 0xa7e356, ...at(0, .07, .17), .17, .39, .12, [0, yaw, -.65]);
  } else {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      b.add('ball', 0xff99ba, ...at(.27 * Math.sin(a), .27 * Math.cos(a), .15), .14, .14, .08, turn);
    }
    b.add('ball', 0xffdb82, ...at(0, 0, .2), .16, .16, .08, turn, 'glow');
  }
}

function counter(b, { pos, turn, yaw, y }, width, z) {
  const top = pos(0, .82, z);
  b.add('box', wood, ...pos(0, .49, z), width * .92, .66, .55, turn);
  b.add('box', brass, ...top, width, .12, .66, turn, 'gold');
  b.shapes.push({ x: top.x, z: top.z, width, depth: .66, yaw, extent: width / 2 + .33, base: y, top: y + .88 });
}

function library(b, room) {
  const { pos, turn } = room;
  counter(b, room, 2.8, -1.16);
  bookshelf(b, room, -.87, -1.16, .94);
  for (let row = 0; row < 3; row++) {
    const h = .92 + row * .39;
    b.add('box', wood, ...pos(.57, h, -1.16), 1.35, .07, .38, turn);
    for (let i = 0; i < 8; i++) {
      const tint = [0x337965, 0xd44846, 0xffbd54, 0x4568bb][(i + row) % 4];
      b.add('box', tint, ...pos(.04 + i * .15, h + .18, -1.16), .13, .3, .28, turn);
    }
  }
}

function hall(b, room) {
  const { pos, y } = room;
  b.add('post', wood, ...pos(0, .5, -.55), .29, .7, .29);
  b.add('platform', brass, ...pos(0, .91, -.55), .78, .14, .78, undefined, 'gold');
  const table = pos(0, 0, -.55);
  b.shapes.push({ x: table.x, z: table.z, radius: .78, extent: .78, base: y, top: y + .98 });
  for (const side of [-1, 1]) {
    chair(b, room, { x: side * 1.58, z: -.55, yaw: -side * Math.PI / 2, label: 'Join the council',
      eye: pos(side * .84, 1.86, 1.28), target: pos(0, 1.02, -.55) });
  }
}

function market(b, room) {
  const { pos, turn } = room;
  counter(b, room, 2.8, -1);
  for (let i = -2; i <= 2; i++) {
    if (room.kind !== 'bower') b.add('box', i % 2 ? 0xffedc2 : 0xe45355, ...pos(i * .58, 1.96, -1), .58, .12, .88, turn);
    for (const side of [-1, 1]) {
      b.add('ball', [0xffb52d, 0xd83944, 0x88b93e][Math.abs(i)], ...pos(i * .5 + side * .12, 1.02, -1), .15);
    }
  }
  if (room.kind !== 'bower') {
    for (const side of [-1, 1]) b.add('post', wood, ...pos(side * 1.32, 1.4, -1), .05, 1.09, .05);
  }
}

function greenhouse(b, room) {
  const { pos } = room;
  counter(b, room, 2.65, -1.16);
  for (let i = -2; i <= 2; i++) {
    const x = i * .52, h = 1.39 + .25 * Math.cos(i * 3);
    b.add('post', 0xb35333, ...pos(x, 1, -1.16), .19, .24, .19);
    fern(b, ...pos(x, 1.1, -1.16), .34);
    b.add('post', 0x408645, ...pos(x, (h + 1.1) / 2, -1.16), .03, h - 1.1, .03);
    flower(b, ...pos(x, h, -1.16), .28, [0xffce56, 0xff7595, 0xc590ff][Math.abs(i)]);
  }
}

export function councilDome(b, room) {
  const { pos, sill, turn, yaw, y, eave } = room;
  b.add('platform', 0x1d5b5e, ...pos(0, sill + .012, 0), 3.65, .024, 3.45, turn);
  for (const [rx, rz] of [[1.35, 1.35], [3.45, 3.26]]) {
    b.add('ring', brass, ...pos(0, sill + .03, 0), rx, rz, .32, [Math.PI / 2, yaw, 0], 'gold');
  }
  b.add('post', wood, ...pos(0, .52, 0), .36, .74, .36);
  b.add('platform', brass, ...pos(0, .93, 0), 1.05, .14, 1.05, undefined, 'gold');
  b.add('ball', 0x9ef7e8, ...pos(0, 1.12, 0), .22, .16, .22, undefined, 'glow');
  const table = pos(0, 0, 0);
  b.shapes.push({ x: table.x, z: table.z, radius: 1.05, extent: 1.05, base: y, top: y + 1.02 });

  const h = Math.min(eave - .48, 2.42);
  const lamp = pos(0, h, 0);
  b.add('post', brass, ...pos(0, (eave + h) / 2, 0), .028, eave - h, .028, undefined, 'gold');
  const bulbs = b.part(b.root, 'ball', 0xffdb82, ...lamp, .22, .3, .22, 'glow');
  b.add('ring', brass, ...lamp, .26, .26, .34, [Math.PI / 2, 0, 0], 'gold');
  lighting(b, room, {
    id: 'pendant', bulbs, switches: [pos(0, sill, 0)], radius: 1.35,
    on: 'Turn on pendant', off: 'Turn off pendant'
  });

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 1.62, z = sz * 1.62;
      chair(b, room, {
        x, z, yaw: Math.atan2(-x, -z), label: 'Join the council',
        eye: pos(sx * 3.05, 1.92, sz * 3.05), target: pos(0, 1.12, 0)
      });
    }
  }
}

export function meditationHall(b, room) {
  const { pos, sill, turn, yaw, eave } = room;
  b.add('platform', 0x20686c, ...pos(0, sill + .012, 0), 2.85, .024, 2.65, turn);
  b.add('ring', brass, ...pos(0, sill + .03, 0), 2.65, 2.48, .28, [Math.PI / 2, yaw, 0], 'gold');
  b.add('ring', brass, ...pos(0, sill + .03, 0), .88, .88, .24, [Math.PI / 2, yaw, 0], 'gold');
  // Centerpiece glowing lotus on the meditation floor (low, collision-free).
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    b.add('floret', i % 2 ? 0xffb8e0 : 0xffdfef, ...pos(Math.sin(a) * .36, sill + .14, Math.cos(a) * .36),
      .18, .32, .22, [1.05, a + yaw, 0], 'petal');
  }
  b.add('bud', 0xffe488, ...pos(0, sill + .22, 0), .18, .2, .18, undefined, 'glow');

  const h = Math.min(eave - .42, 2.25);
  const lamp = pos(0, h, 0);
  b.add('post', brass, ...pos(0, (eave + h) / 2, 0), .026, eave - h, .026, undefined, 'gold');
  const bulbs = b.part(b.root, 'ball', 0xffdb82, ...lamp, .2, .26, .2, 'glow');
  b.add('ring', brass, ...lamp, .23, .23, .3, [Math.PI / 2, 0, 0], 'gold');
  lighting(b, room, {
    id: 'pendant', bulbs, switches: [pos(0, sill, 0)], radius: 1.3,
    on: 'Turn on pendant', off: 'Turn off pendant'
  });

  // Three interactive flower meditation cushions arranged around the lotus, keeping the doorway clear.
  const cushions = [
    [0, -1.55, 0xff8fc7, 0xffd7ec],
    [-1.45, .35, 0xb896ff, 0xe7dbff],
    [1.45, .35, 0xffbe68, 0xfff0cc]
  ];
  for (const [u, v, outer, inner] of cushions) {
    const seat = pos(u, sill + .22, v);
    const angle = Math.atan2(-u, -v) + yaw;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      b.add('floret', i % 2 ? outer : inner, ...pos(u + Math.sin(a) * .38, sill + .1, v + Math.cos(a) * .38),
        .24, .36, .28, [1.38, a + yaw, 0], 'petal');
    }
    b.add('ball', outer, ...pos(u, sill + .14, v), .46, .16, .46);
    b.add('ball', inner, ...pos(u, sill + .21, v), .34, .09, .34);
    b.add('ring', brass, ...pos(u, sill + .07, v), .56, .56, .22, [Math.PI / 2, yaw, 0], 'gold');
    b.actions.push({
      label: 'Meditate on flower cushion', returnLabel: 'Stand up',
      position: seat, radius: 1.45, available: room.inside,
      seat, yaw: angle, eye: pos(u * 1.42, 1.52, v * 1.42), target: pos(0, .72, 0)
    });
  }
}

export function performanceHall(b, room) {
  const { pos, sill, turn, yaw, y, eave } = room;
  b.add('platform', 0x4b2f5e, ...pos(0, sill + .012, 0), 3.4, .024, 3.1, turn);
  b.add('ring', brass, ...pos(0, sill + .03, 0), 3.2, 2.95, .28, [Math.PI / 2, yaw, 0], 'gold');
  // Raised crystal performance stage at the back.
  b.add('box', 0x6b3f74, ...pos(0, sill + .22, -1.75), 4.4, .44, 1.9, turn);
  b.add('box', brass, ...pos(0, sill + .44, -1.75), 4.5, .07, 1.96, turn, 'gold');
  const stageCenter = pos(0, 0, -1.75);
  b.shapes.push({ x: stageCenter.x, z: stageCenter.z, width: 4.4, depth: 1.9, yaw, extent: 2.5, base: y, top: y + sill + .48 });
  b.add('ball', 0xff9de0, ...pos(0, sill + 1.42, -1.75), .28, .36, .28, undefined, 'glow');
  b.add('ring', brass, ...pos(0, sill + 1.42, -1.75), .48, .48, .28, [0, yaw, 0], 'gold');
  for (const side of [-1, 1]) {
    b.add('post', brass, ...pos(side * 1.85, sill + 1.15, -1.6), .08, 1.45, .08, undefined, 'gold');
    b.add('ball', 0xffdb82, ...pos(side * 1.85, sill + 1.95, -1.6), .18, .24, .18, undefined, 'glow');
    flower(b, ...pos(side * 1.65, sill + .5, -1.1), .36, side > 0 ? 0xff99cc : 0xffd770, 9);
  }

  const h = Math.min(eave - .48, 2.45);
  const lamp = pos(0, h, 0);
  b.add('post', brass, ...pos(0, (eave + h) / 2, 0), .028, eave - h, .028, undefined, 'gold');
  const bulbs = b.part(b.root, 'ball', 0xffdb82, ...lamp, .22, .3, .22, 'glow');
  b.add('ring', brass, ...lamp, .26, .26, .34, [Math.PI / 2, 0, 0], 'gold');
  lighting(b, room, {
    id: 'pendant', bulbs, switches: [pos(0, sill, .15)], radius: 1.3,
    on: 'Turn on pendant', off: 'Turn off pendant'
  });

  const seats = [
    [-1.75, .65], [-.65, 1.2], [.65, 1.2], [1.75, .65]
  ];
  for (const [x, z] of seats) {
    chair(b, room, {
      x, z, yaw: Math.atan2(-x, -1.75 - z), label: 'Watch performance',
      eye: pos(x * 1.18, 1.85, z + 1.15), target: pos(0, 1.45, -1.75)
    });
  }
}

export const civicInteriors = { library, hall, market, greenhouse };
