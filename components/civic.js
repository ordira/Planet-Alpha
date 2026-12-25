import { fern, flower } from '../generators/botany.js';
import { bookshelf, chair } from './interior.js';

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

export const civicInteriors = { library, hall, market, greenhouse };
