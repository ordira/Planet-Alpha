import { Box3, Mesh, MeshStandardMaterial, PointLight, Vector3 } from 'three';
import { biome, overlapsBuilding, overlapsBuildingPoint, skyBridges, tau } from '../world/geography.js';
import { flower, fern } from './botany.js';
import { Building } from '../engine/Building.js';
import { doorway } from '../components/door.js';
import { leafCanopy, outline, roof, windows } from '../components/exterior.js';
import { homeInterior, pendant } from '../components/interior.js';
import { civicInteriors, civicSign } from '../components/civic.js';
import { campfire } from '../components/campfire.js';
import { distanceToSegment, doorHalf } from './settlement.js';
import { mountainSpring } from './water.js';

const gold = 0xeeb66a, timber = 0x804932, mint = 0x84ffe0;
const flat = [Math.PI / 2, 0, 0];

export function house(b, recipe, interior) {
  const { id, name, kind, x, y, z, width, depth, height, yaw = 0,
    color = mint, tiers = 2, ribs = 8, door = {}, skylight = false } = recipe;
  const rx = width / 2, rz = depth / 2, cottage = kind === 'cottage', shroom = kind === 'mushroom';
  const prism = kind === 'prism', open = kind === 'bower';
  if (!['drop', 'dome', 'cottage', 'mushroom', 'cactus', 'prism', 'bower'].includes(kind) || !(width >= 2.4 && depth >= 2.4 && height >= 3)
    || (!cottage && !shroom && (!Number.isInteger(ribs) || ribs < 2))) {
    throw new Error(`Invalid building recipe: ${name}`);
  }
  const pos = (u, h, v) => new Vector3(x + u * Math.cos(yaw) + v * Math.sin(yaw),
    y + h, z - u * Math.sin(yaw) + v * Math.cos(yaw));
  const turn = [0, yaw, 0];
  const sill = .16, eave = Math.max(2.3, height * (prism ? .69 : cottage ? .54 : shroom ? .44 : .4));
  const lintel = door.height === undefined ? Math.min(eave - .08, Math.max(2.2, height * .34)) : door.height + sill;
  const half = doorHalf(recipe);
  const openAngle = (door.openAngle ?? 97.2) * Math.PI / 180;
  if (!(half >= .55 && half <= (prism ? rx * .5 - .08 : rx - .2) && lintel >= sill + 1.55 && lintel < eave
    && openAngle >= Math.PI / 2 && openAngle <= Math.PI * 2 / 3)) {
    throw new Error(`Invalid door dimensions or swing: ${id ?? name}`);
  }
  const cut = Math.asin(half / rx);
  const front = cottage ? rz : prism ? rz * Math.sqrt(3) / 2 : rz * Math.cos(cut);
  function footprint(dx, dz, margin = 0) {
    const u = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const v = dz * Math.cos(yaw) + dx * Math.sin(yaw);
    if (prism) return Math.abs(v) <= front + margin && Math.abs(u) / rx + Math.abs(v) / (2 * front) <= 1 + margin / rx;
    return cottage ? Math.abs(u) <= rx + margin && Math.abs(v) <= rz + margin
      : (u / (rx + margin)) ** 2 + (v / (rz + margin)) ** 2 <= 1;
  }
  const inside = p => p.y >= y - .1 && p.y < y + eave && footprint(p.x - x, p.z - z);
  const room = {
    id: id ?? `${kind}:${x}:${y}:${z}`, name, role: recipe.role, kind, cottage, shroom, x, y, z, rx, rz, width, depth, height,
    yaw, turn, color, tiers, ribs, skylight, sill, eave, front, half, lintel, cut, openAngle, pos, inside, footprint
  };
  const civic = recipe.role && recipe.role !== 'home';
  if (civic && !Object.hasOwn(civicInteriors, recipe.role)) throw new Error(`Unknown building role: ${recipe.role}`);
  const exterior = open ? [bower] : [shell, roof, windows, doorway];
  if (civic && !open) exterior.push(civicSign);
  b.buildings.push(new Building(room, {
    outline: [outline], exterior, interior: interior ?? [civic ? civicInteriors[recipe.role] : homeInterior, pendant]
  }));
}

function bower(b, { x, y, z, pos, rx, rz, sill, eave, color, footprint, turn }) {
  b.add('platform', 0xe1ac71, x, y, z, rx, sill * 2, rz, turn);
  b.shapes.push({ x, z, extent: Math.max(rx, rz), surface: (u, v) => footprint(u, v) ? y + sill : -Infinity });
  for (const side of [-1, 1]) {
    const base = pos(side * rx * .76, 0, 0);
    b.add('post', 0x548257, base.x, y + 1.35, base.z, .105, 2.7, .105);
    b.shapes.push({ x: base.x, z: base.z, radius: .105, extent: .105, base: y, top: y + 2.7 });
  }
  leafCanopy(b, x, y + eave + .7, z, rx, color);
}

function shell(b, room) {
  const { x, y, z, height, width, depth, yaw, rx, rz, turn, pos, cottage, shroom, color, name,
    sill, eave, front, half, lintel, cut, footprint, inside } = room;
  const slab = { x, z, extent: Math.hypot(rx, rz), blocks: (px, pz, r) => footprint(px - x, pz - z, r) };
  b.shapes.push(
    { x, z, extent: slab.extent, inside, surface: (dx, dz) => footprint(dx, dz) ? y + sill : -Infinity },
    { ...slab, base: y - .18, top: y - .095 },
    { ...slab, base: y + eave, top: y + height }
  );
  function wall(u, v, length, angle = 0, base = 0) {
    const center = pos(u, (base + eave) / 2, v);
    const rotation = angle + yaw;
    b.add('box', cottage ? 0xffdda0 : shroom ? 0xf6ead3 : color, ...center, length, eave - base, .09,
      [0, rotation, 0], cottage || shroom || room.kind === 'cactus' ? 'solid' : 'glass');
    b.shapes.push({ x: center.x, z: center.z, width: length, depth: .09, yaw: rotation,
      extent: length / 2 + .09, base: y + base, top: y + eave });
  }
  b.add('sheet', 0x132b21, x, y + .018, z, rx * 1.67, rz * 1.67, 1, [-Math.PI / 2, yaw, 0], 'shade');
  b.add(cottage ? 'box' : room.kind === 'prism' ? 'hex' : 'platform', 0xb07a4c, x, y, z,
    cottage ? width : rx, sill * 2, cottage ? depth : rz, turn);
  wall(0, front, 2 * half, 0, lintel);
  if (cottage) {
    wall(0, -rz, width);
    for (const side of [-1, 1]) {
      wall(side * rx, 0, depth, Math.PI / 2);
      wall(side * (rx + half) / 2, rz, rx - half);
      for (const back of [-1, 1]) {
        b.add('post', timber, ...pos(rx * side, eave / 2, rz * back), .12, eave, .12);
      }
    }
  } else if (room.kind === 'prism') {
    wall(0, -front, rx);
    for (const side of [-1, 1]) {
      wall(side * (rx / 2 + half) / 2, front, rx / 2 - half);
      for (const end of [-1, 1]) {
        wall(side * rx * .75, end * front / 2, Math.hypot(rx / 2, front), side * end * Math.atan2(front, rx / 2));
      }
    }
  } else {
    const segments = 32;
    for (let i = 0; i < segments; i++) {
      const a = cut + (tau - 2 * cut) * i / segments;
      const next = cut + (tau - 2 * cut) * (i + 1) / segments;
      const u = rx * Math.sin(a), v = rz * Math.cos(a);
      const du = rx * Math.sin(next) - u, dv = rz * Math.cos(next) - v;
      wall(u + du / 2, v + dv / 2, Math.hypot(du, dv), Math.atan2(-dv, du));
    }
  }
  if (name) {
    for (const side of [-1, 1]) {
      const u = (half + .55) * side;
      fern(b, ...pos(u, .14, front + .16), .72);
      flower(b, ...pos(u, .7, front + .16), .37, side > 0 ? 0xff7899 : 0xffbc48, 9);
    }
  }
}

export function lantern(b, x, y, z, size = 1, switchable = false) {
  b.add('post', timber, x, y + size * .64, z, size * .07, size * 1.28, size * .07);
  if (switchable) {
    const material = new MeshStandardMaterial({ color: 0xf9a340, emissive: 0xff8d19, emissiveIntensity: 2 });
    const bulb = new Mesh(b.assets.shapes.ball, material);
    bulb.position.set(x, y + 1.46 * size, z);
    bulb.scale.set(.21 * size, .32 * size, .21 * size);
    const light = new PointLight(0xffb346, 16, 6);
    light.position.copy(bulb.position);
    b.root.add(light, bulb);
    b.releases.push(() => material.dispose());
    b.actions.push({
      label: 'Toggle lantern', position: new Vector3(x, y, z), radius: 2.5,
      trigger() {
        light.intensity = light.intensity ? 0 : 16;
        material.emissiveIntensity = light.intensity ? 2 : 0;
      }
    });
  } else {
    b.add('ball', 0xffb443, x, y + 1.46 * size, z, .21 * size, .32 * size, .21 * size, undefined, 'glow');
  }
  for (const h of [1.2, 1.72]) {
    b.add('post', gold, x, y + h * size, z, .18 * size, .08 * size, .18 * size, undefined, 'gold');
  }
  b.add('roof', 0x207662, x, y + 1.75 * size, z, .31 * size, .22 * size, .31 * size);
}

export function buildSettlement(b, site, chunk) {
  const { at: [x, y, z], radius, bridge: approach, buildings, water } = site;
  if (site.campfire?.chunk === chunk) campfire(b, site.campfire);
  for (const link of water.bridges) {
    if (link.chunk === chunk) bridge(b, link);
  }
  for (const fall of water.falls) {
    if (fall.chunk === chunk) mountainSpring(b, fall, biome(x, z) === 'valley' ? 0xff93bd : 0xa6cbff);
  }
  if (chunk === site.chunk) {
    const landings = water.bridges.filter(link => link.toPlaza);
    deck(b, x, y, z, radius, site.floating, approach, landings);
    if (approach) bridge(b, approach);
    b.add('platform', 0xd9a669, x, y + .016, z, 1.65, .032, 1.65);
    b.add('ring', gold, x, y + .044, z, 1.53, 1.53, .42, flat, 'gold');
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      b.add('ball', i % 2 ? 0xffefb3 : 0x3d9086, x + .73 * Math.sin(a), y + .034, z + .73 * Math.cos(a),
        .24, .025, .54, [0, a, 0]);
    }
    function walk(px, pz, setback) {
      const a = Math.atan2(px - x, pz - z);
      const length = Math.hypot(px - x, pz - z) - setback;
      for (let d = 1.85; d < length; d += .54) {
        b.add('box', 0xe5bd88, x + d * Math.sin(a), y + .012, z + d * Math.cos(a), 1.24, .025, .47, [0, a, 0]);
      }
    }
    if (approach) walk(approach.end[0], approach.end[2], 0);
    for (const link of landings) walk(link.end[0], link.end[2], 0);
    if (site.floating) {
      for (const link of skyBridges) {
        for (const [px, , pz] of [link.start, link.end]) {
          if (Math.hypot(px - x, pz - z) < radius) walk(px, pz, 0);
        }
      }
    }
    for (const plot of buildings) walk(plot.x, plot.z, plot.depth / 2);
  }
  for (const plot of buildings) {
    if (plot.chunk === chunk) house(b, plot);
  }
}

export function deck(b, x, y, z, radius, floating = false, approach, landings = []) {
  const zone = biome(x, z);
  const sand = zone === 'desert';
  const links = [...landings, ...(approach ? [approach] : floating && zone === 'wetland' ? skyBridges : [])];
  b.add('ball', sand ? 0xb54f32 : timber, x, y - 1.04, z, radius, 1, radius);
  b.add('platform', sand ? 0xffbf78 : zone === 'wetland' ? 0x65ccaa : 0x82b64f,
    x, y - .22, z, radius, .44, radius, undefined, sand ? 'solid' : 'turf');
  b.add('ring', gold, x, y - .32, z, radius * .975, radius * .975, .94, flat, 'gold');
  b.shapes.push({ x, z, extent: radius, surface: (u, v) => Math.hypot(u, v) < radius ? y : -Infinity });
  for (let j = 0; j < 24; j++) {
    const a = j * tau / 24, px = x + Math.cos(a) * radius * .91, pz = z + Math.sin(a) * radius * .91;
    if (!links.some(link => distanceToSegment(px, pz, link.start, link.end) < link.width / 2 + radius * .27)) {
      if (j % 3 && !overlapsBuildingPoint(px, y + .4, pz, .75)) {
        fern(b, px, y, pz, .48);
        flower(b, px, y + .28, pz, .32, j % 2 ? 0xff896c : 0xffdb72);
      }
      b.add('leaf', j % 2 ? 0x79b942 : 0x32a772, px, y - .25, pz, radius * .17, radius * (sand ? .14 : .36),
        radius * .22, [1.98, Math.PI / 2 - a, 0], 'wind');
    }
    if (floating && j % 2) {
      const depth = 1.5 + Math.sin(j) ** 2 * 2;
      const sx = x + (px - x) * .64, sz = z + (pz - z) * .64, sr = radius * .34;
      const rockBox = new Box3(new Vector3(sx - sr, y - 2 * depth, sz - sr), new Vector3(sx + sr, y, sz + sr));
      if (!overlapsBuilding(rockBox, .2)) b.add('stone', 0x47645c, sx, y - depth, sz, sr, depth, sr);
    } else if (!floating && j % 6 === 0) {
      const sx = x + (px - x) * .82, sz = z + (pz - z) * .82;
      b.add('bough', timber, sx, y / 2 - .4, sz, .36, y + .5, .36, undefined, 'bark');
      b.shapes.push({ x: sx, z: sz, radius: .36, extent: .36, base: -.5, top: y - .1 });
    }
  }
}

export function bridge(b, { start, end, width = 2.6, arch = .8, spacing = .48 }) {
  const [x, y, z] = start, dx = end[0] - x, dz = end[2] - z;
  const length = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  const count = Math.ceil(length / spacing);
  const railOffset = width * .46, railHeight = .8, railRadius = .056;
  const level = t => y + t * (end[1] - y) + arch * Math.sin(t * Math.PI);
  const at = (t, side, lift) => new Vector3(x + dx * t + side * dz / length, level(t) + lift,
    z + dz * t - side * dx / length);
  const offset = (u, v) => Math.abs(u * dz - v * dx) / length;
  function deckHeight(u, v, radius) {
    const along = length / 2 + (u * dx + v * dz) / length;
    // Keep supporting the feet while they overlap the last plank at a platform seam.
    if (along < -radius || along > length + radius) return -Infinity;
    return level(Math.max(0, Math.min(1, along / length)));
  }
  b.shapes.push({
    x: x + dx / 2, z: z + dz / 2, extent: (length + width) / 2,
    // A landing can overlap the downhill slope; keep walkers below the rail as they step off it.
    stepDown: railHeight + railRadius,
    surface(u, v, radius = 0) {
      return offset(u, v) <= width / 2 ? deckHeight(u, v, radius) : -Infinity;
    },
    blocks(px, pz, radius, feet, height) {
      const u = px - this.x, v = pz - this.z;
      if (Math.abs(offset(u, v) - railOffset) >= radius + railRadius) return false;
      const h = deckHeight(u, v, radius + railRadius);
      return feet < h + railHeight + railRadius && feet + height > h;
    }
  });
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const slope = (end[1] - y + arch * Math.PI * Math.cos(t * Math.PI)) / length;
    b.add('box', i % 2 ? 0xc48650 : 0xaa673c, ...at(t, 0, -.1), width, .2,
      Math.hypot(1, slope) * length / count, [-Math.atan(slope), yaw, 0]);
    for (const side of [-1, 1]) {
      const edge = railOffset * side;
      const lp = at(t, edge, 0);
      if (i % 6 === 0 && !overlapsBuildingPoint(lp.x, lp.y + .6, lp.z, .5)) lantern(b, ...lp, .79);
      if (i < count) {
        b.beam(at(t, edge, railHeight), at((i + 1) / count, edge, railHeight), railRadius, timber, 'post');
        b.beam(at(t, edge, -.19), at((i + 1) / count, edge, -.19), .1, timber, 'post');
      }
    }
  }
}
