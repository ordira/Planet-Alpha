import { tau } from '../world/geography.js';

const gold = 0xeeb66a, timber = 0x804932, cream = 0xffdb82;

export function leafCanopy(b, x, y, z, radius, color) {
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    b.add('leaf', i % 2 ? 0x389e70 : 0x8ad85e, x, y, z, radius * .42, radius * 1.12,
      radius * .55, [1.89, a, 0], 'petal');
    b.add('leaf', i % 2 ? color : 0xffdbdb, x, y + .12, z, radius * .36, radius * .94,
      radius * .5, [1.78, a + .24, 0], 'petal');
  }
  b.add('ball', 0xffc457, x, y + .18, z, radius * .24, .22, radius * .24);
}

export function outline(b, { cottage, shroom, kind, color, x, y, z, rx, rz, height, eave, turn, pos, front }) {
  if (kind === 'bower') {
    leafCanopy(b, x, y + eave + .7, z, rx, color);
    return;
  }
  if (kind === 'prism') {
    b.add('hex', color, x, y + eave / 2, z, rx, eave, rz, turn, 'glass');
    b.add('hexRoof', color, x, y + (eave + height) / 2, z, rx, height - eave, rz, turn, 'glass');
    return;
  }
  const solid = cottage || shroom || kind === 'cactus';
  b.add(cottage ? 'box' : 'post', cottage ? 0xffdda0 : shroom ? 0xf6ead3 : color, x, y + eave / 2, z,
    cottage ? rx * 2 : rx, eave, cottage ? rz * 2 : rz, turn, solid ? 'solid' : 'glass');
  const cap = cottage ? 'outlineRoof' : shroom ? 'outlineCap' : kind === 'drop' ? 'outlineDrop' : 'outlineDome';
  const scale = cottage ? 1.52 : shroom ? 1.34 : 1;
  b.add(cap, color, x, y + eave, z, rx * scale, height - eave, rz * scale, turn, solid ? 'solid' : 'glass');
  b.add('bud', cream, ...pos(0, eave * .5, front), .33, .56, .33, turn, 'glow');
}

export function windows(b, { cottage, shroom, rx, rz, pos, turn, yaw, eave }) {
  if (!cottage && !shroom) return;
  for (const side of [-1, 1]) {
    b.add('ball', cream, ...pos(rx * side, eave * .56, 0), .11, eave * .26, rz * .32, turn, 'glow');
    b.add('ring', shroom ? gold : timber, ...pos((rx + .05) * side, eave * .56, 0), rz * .34, eave * .28, .95,
      [0, yaw + Math.PI / 2, 0], shroom ? 'gold' : 'solid');
  }
}

export function roof(b, room) {
  const { x, y, z, rx, rz, yaw, turn, eave, height, cottage, shroom, tiers, kind, color, pos, ribs, cut, skylight } = room;
  if (kind === 'prism') {
    b.add('hexRoof', color, x, y + (height + eave) / 2, z, rx, height - eave, rz, turn, 'glass');
    b.add('hex', color, x, y + height, z, rx * .31, .1, rz * .31, turn, 'glass');
    for (let i = 0; i < 6; i++) {
      const a = (i + .5) * tau / 6, u = Math.sin(a) * rx, v = Math.cos(a) * rz;
      const shoulder = pos(u, eave, v);
      b.beam(pos(u, 0, v), shoulder, .062, gold, 'post', 'gold');
      b.beam(shoulder, pos(.3 * u, height, .3 * v), .054, gold, 'post', 'gold');
      b.beam(shoulder, pos(rx * Math.sin(a + tau / 6), eave, rz * Math.cos(a + tau / 6)), .05, cream, 'post', 'glow');
    }
    b.add('bud', color, ...pos(0, height + .29, 0), .22, .46, .22, turn, 'glow');
    return;
  } else if (cottage) {
    b.add('box', timber, ...pos(0, eave, 0), rx * 2, .1, rz * 2, turn);
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, r = 1.52 - t;
      const roofY = y + eave + t * (height - eave);
      b.add('roof', color, x, roofY, z, rx * r, (height - eave) * (1 - t), rz * r, turn);
      b.add('ring', gold, x, roofY, z, rx * r, rz * r, .8, [Math.PI / 2, yaw, 0], 'gold');
    }
  } else if (shroom) {
    const capH = height - eave + .14;
    b.add('cap', color, x, y + eave - .14, z, rx * 1.34, capH, rz * 1.34, turn);
    b.add('ring', cream, x, y + eave - .04, z, rx * 1.08, rz * 1.08, .85, [Math.PI / 2, yaw, 0], 'glow');
    b.add('ring', gold, x, y + eave, z, rx, rz, .95, [Math.PI / 2, yaw, 0], 'gold');
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8 + .3, outer = i % 2 === 0;
      const r = outer ? .95 : .55, h = eave - .14 + (outer ? .66 : .88) * capH;
      const sz = rx * (outer ? .21 : .16);
      b.add('ball', 0xfff3c8, ...pos(Math.sin(a) * rx * r, h, Math.cos(a) * rz * r),
        sz, sz * .32, sz, [outer ? .66 : .42, yaw + a, 0], 'glow');
    }
  } else if (kind === 'cactus') {
    b.add('dome', color, x, y + eave, z, rx, height - eave, rz, turn);
    for (let i = 0; i < 13; i++) {
      const a = cut + (tau - 2 * cut) * i / 12;
      const rib = (angle) => pos(rx * Math.sin(a) * Math.cos(angle),
        eave + (height - eave) * Math.sin(angle), rz * Math.cos(a) * Math.cos(angle));
      b.beam(pos(rx * Math.sin(a), 0, rz * Math.cos(a)), rib(0), .075, 0xb6d45c, 'post');
      for (let k = 0; k < 6; k++) b.beam(rib(k * tau / 24), rib((k + 1) * tau / 24), .075, 0xb6d45c, 'post');
    }
    for (const side of [-1, 1]) {
      const h = eave + .5 * side;
      b.beam(pos(rx * .87 * side, h, 0), pos(rx * 1.27 * side, h, 0), .32, color, 'post');
      b.add('post', color, ...pos(rx * 1.27 * side, h + .55, 0), .32, 1.1, .32);
      b.add('ball', color, ...pos(rx * 1.27 * side, h + 1.1, 0), .32);
      b.add('bud', 0xff5175, ...pos(rx * 1.27 * side, h + 1.48, 0), .24, .27, .24);
    }
  } else {
    b.add(kind, skylight ? 0x13245c : color, x, y + eave, z, rx, height - eave, rz, turn,
      skylight ? 'skylight' : 'glass');
    const points = kind === 'drop'
      ? [[1, 0], [.98, .12], [.88, .3], [.72, .46], [.44, .63], [.22, .79], [0, 1]]
      : Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 14), Math.sin(i * Math.PI / 14)]);
    for (let i = 0; i < ribs; i++) {
      const a = cut + i * (tau - 2 * cut) / (ribs - 1);
      const line = points.map(([r, h]) => pos(Math.sin(a) * rx * r, eave + h * (height - eave), Math.cos(a) * rz * r));
      line.unshift(pos(Math.sin(a) * rx, 0, Math.cos(a) * rz));
      for (let j = 1; j < line.length; j++) {
        const brass = skylight || i % 2;
        b.beam(line[j - 1], line[j], Math.min(.075, rx * .024), brass ? gold : 0xb7ffcb, 'post', brass ? 'gold' : 'glow');
      }
      if (i > 0 && i < ribs - 1) b.add('leaf', 0x69b766, ...pos(rx * .98 * Math.sin(a), .12, rz * .98 * Math.cos(a)),
        .46, .81, .55, [1.16, yaw + a, 0], 'wind');
    }
    b.add('ring', gold, x, y + eave, z, rx, rz, .95, [Math.PI / 2, yaw, 0], 'gold');
  }
  b.add('ball', cream, x, y + height, z, rx * .1, rx * .15, rx * .1, turn, 'glow');
  for (let i = 0; i < 5; i++) {
    b.add('leaf', kind === 'cactus' ? 0xff527d : 0xa8df56, x, y + height - .12, z, rx * .13, rx * .52, rx * .35,
      [.86, i * tau / 5, 0], 'wind');
  }
}
