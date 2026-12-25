import { bank, cell, ground, inWorld, key, path, random, SIZE, tau } from '../world/land.js';
import { waterways } from '../world/waterways.js';
import { fireRadius } from '../components/campfire.js';

export const homes = {
  dew: { role: 'home', name: 'Dewdrop House', kind: 'drop', width: 4.2, depth: 4, height: 5.7, color: 0x84ffe0 },
  mooncap: { role: 'home', name: 'Mooncap House', kind: 'mushroom', width: 4, depth: 3.8, height: 5.6, color: 0x8b5cf6 },
  cactus: { role: 'home', name: 'Saguaro House', kind: 'cactus', width: 4, depth: 4, height: 5.8, color: 0x65a65b },
  mist: { role: 'home', name: 'Mist Pearl', kind: 'drop', width: 3.9, depth: 3.8, height: 5.4, color: 0x74dcff }
};

export const amenities = [
  { role: 'library', name: 'Little Library', kind: 'drop', width: 4.6, depth: 4.4, height: 6, color: 0x83baff },
  { role: 'hall', name: 'Council Hall', kind: 'dome', width: 5.4, depth: 5.2, height: 5, color: 0xffb363 },
  { role: 'market', name: 'Fruit Market', kind: 'dome', width: 4.8, depth: 4.4, height: 4.6, color: 0xff8598 },
  { role: 'greenhouse', name: 'Flower House', kind: 'dome', width: 4.6, depth: 4.6, height: 5, color: 0x9beb80 }
];

export function doorHalf({ door, width }) {
  return door?.width === undefined ? Math.min(1.35, Math.max(.72, width * .185)) : door.width / 2;
}

export function distanceToSegment(x, z, [ax, , az], [bx, , bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

const chunkAt = (x, z) => key(cell(x), cell(z));

function settlementWater(id, center, radius, water) {
  if (water !== undefined && !Object.hasOwn(waterways, water)) throw new Error(`${id}: unknown waterway ${water}`);
  const { streams = [], crossings = [] } = waterways[water] ?? {};
  const falls = [];
  for (const { points, fall } of streams) {
    if (points.some(([x, z]) => !inWorld(x, z))) throw new Error(`${id}: stream outside world`);
    if (!fall) continue;
    const [x, z] = points[0];
    if (!inWorld(x, z - fall.run, fall.width)) throw new Error(`${id}: waterfall outside world`);
    falls.push({ ...fall, x, z: z - fall.run, chunk: chunkAt(x, z) });
  }
  const bridges = crossings.map(({ from: [x, z], to, width = 2.4, arch = .58 }) => {
    const toPlaza = to === 'plaza';
    const [cx, y, cz] = center;
    const angle = Math.atan2(x - cx, z - cz);
    const [ex, ez] = toPlaza
      ? [cx + Math.sin(angle) * (radius - .65), cz + Math.cos(angle) * (radius - .65)] : to;
    const length = Math.hypot(ex - x, ez - z);
    if (!inWorld(x, z) || !inWorld(ex, ez) || !(length > 0 && length <= SIZE)
      || !(width > 1 && Number.isFinite(width)) || !Number.isFinite(arch)
      || bank(x, z) < .5 || bank(ex, ez) < .5) {
      throw new Error(`${id}: invalid stream bridge at (${x}, ${z})`);
    }
    const start = [x, ground(x, z), z], end = [ex, toPlaza ? y : ground(ex, ez), ez];
    if (Math.abs(end[1] - start[1]) > length * .85) {
      throw new Error(`${id}: unsafe stream bridge slope at (${x}, ${z})`);
    }
    let crossesWater = false;
    for (let d = 0; d < length; d += .25) {
      const t = d / length, px = x + t * (ex - x), pz = z + t * (ez - z);
      const h = start[1] + t * (end[1] - start[1]) + arch * Math.sin(t * Math.PI);
      if (ground(px, pz) > h + .1) throw new Error(`${id}: buried bridge at (${px}, ${pz})`);
      if (bank(px, pz) < 0) crossesWater = true;
    }
    if (!crossesWater) throw new Error(`${id}: bridge does not cross water at (${x}, ${z})`);
    return { start, end, width, arch, toPlaza, chunk: chunkAt((x + ex) / 2, (z + ez) / 2) };
  });
  return { streams, falls, bridges };
}

function roofRadius({ kind, width, depth }) {
  const overhang = kind === 'mushroom' ? 1.38 : kind === 'cottage' ? 1.52 : kind === 'cactus' ? 1.45 : 1;
  return Math.max(width, depth) * overhang / 2;
}

function checkSite(id, [cx, y, cz], radius, bridge, reserved, floating) {
  const reject = (reason, x, z) => { throw new Error(`${id}: ${reason} at (${x}, ${z})`); };
  if (!inWorld(cx, cz, radius)) reject('outside world', cx, cz);
  for (const { x, z, radius: r } of reserved) {
    if (Math.hypot(x - cx, z - cz) < radius + r ||
      (bridge && distanceToSegment(x, z, bridge.start, bridge.end) < r + bridge.width / 2)) {
      reject('reserved landmark', x, z);
    }
  }
  // A raised terrace needs clear ground below the entire walking surface, not just the lot centres.
  for (let dx = -radius; dx <= radius; dx += .5) {
    for (let dz = -radius; dz <= radius; dz += .5) {
      if (Math.hypot(dx, dz) > radius) continue;
      const x = cx + dx, z = cz + dz;
      if (!floating && bank(x, z) < .8) reject('water', x, z);
      if (!floating && path(x, z) < 1.2) reject('road', x, z);
      if (ground(x, z) > y - (floating ? 8 : .45)) reject('terrain above platform', x, z);
    }
  }
  if (!bridge) return;
  const { start: [x, h, z], end: [ex, , ez] } = bridge;
  const length = Math.hypot(ex - x, ez - z);
  if (!inWorld(x, z) || length > SIZE || Math.abs(y - h) > length * .85) {
    reject('unsafe bridge approach', x, z);
  }
  for (let d = 0; d < length; d += .25) {
    const px = x + (ex - x) * d / length, pz = z + (ez - z) * d / length;
    if (ground(px, pz) > h + (y - h) * d / length + .1) reject('blocked bridge', px, pz);
  }
}

export function generateSettlement({ id, name, center, radius, seed, start, layout, housing = [], campfire,
  facilities = amenities, reserved = [], map = {}, floating = false, orientation = 0, water: waterId }) {
  const point = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  if (!id || !name || !point(center) || !Number.isFinite(radius) || !(radius > 0 && radius <= SIZE / 2) || !Number.isInteger(seed)
    || !['cluster', 'scatter'].includes(layout) || (start && !point(start))) {
    throw new Error(`Invalid settlement: ${id}`);
  }
  const [cx, y, cz] = center;
  const entrance = start ? Math.atan2(start[0] - cx, start[2] - cz) : orientation;
  if (start && Math.hypot(start[0] - cx, start[2] - cz) <= radius) {
    throw new Error(`${id}: bridge must start outside the platform`);
  }
  const bridge = start && {
    start, width: 2.4, arch: 0,
    end: [cx + Math.sin(entrance) * (radius - .65), y, cz + Math.cos(entrance) * (radius - .65)]
  };
  checkSite(id, center, radius, bridge, reserved, floating);
  const water = settlementWater(id, center, radius, waterId);
  const approaches = water.bridges.filter(link => link.toPlaza);
  const lots = facilities.map(recipe => ({ lot: recipe.role, recipe }));
  for (const { group, recipe, count } of housing) {
    if (!group || recipe?.role !== 'home' || !Number.isInteger(count) || count < 0) {
      throw new Error(`${id}: invalid housing group ${group}`);
    }
    for (let i = 1; i <= count; i++) {
      lots.push({ lot: `${group}-${i}`, recipe: { ...recipe, name: `${recipe.name} ${i}` } });
    }
  }
  if (new Set(lots.map(l => l.lot)).size !== lots.length) throw new Error(`${id}: duplicate lot`);

  const rand = random(seed), buildings = [], unplaced = [];
  const clustered = layout === 'cluster';
  const spacing = Math.min(tau / (lots.length + 1), clustered ? .9 : tau);
  // Shuffle sectors, not identities, so randomly scattered houses don't starve the last lots.
  if (layout === 'scatter') {
    for (let i = lots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [lots[i], lots[j]] = [lots[j], lots[i]];
    }
  }
  for (const [index, { lot, recipe }] of lots.entries()) {
    const buildingId = `${id}:${lot}`;
    const { width, depth, height } = recipe;
    if (![width, depth, height].every(Number.isFinite) || width < 2.4 || depth < 2.4 || height < 3) {
      throw new Error(`${buildingId}: invalid dimensions`);
    }
    const size = roofRadius(recipe);
    const min = Math.max(size, depth / 2 + doorHalf(recipe)) + 1.8, max = radius - size - .7;
    if (max < min) {
      unplaced.push({ id: buildingId, x: cx, z: cz, reason: 'insufficient door clearance' });
      continue;
    }
    // Keep the roof inside its sector when possible, leaving the next lot room to fit.
    const inner = Math.max(min, (size + .31) / Math.sin(spacing / 2));
    let failure;
    for (let attempt = 0; attempt < 100; attempt++) {
      const tight = inner > max;
      const d = tight && !attempt ? max : max - rand() * (max - (tight ? min : inner)) * (clustered ? .45 : 1);
      const jitter = tight ? (attempt ? spacing * .7 : 0) : spacing - 2 * Math.asin((size + .31) / d);
      const a = entrance + spacing * (index + 1) + (rand() - .5) * jitter;
      const x = cx + d * Math.sin(a), z = cz + d * Math.cos(a);
      const at = [x, y, z];
      let reason;
      if (bridge && distanceToSegment(x, z, center, bridge.start) < size + bridge.width / 2 + .4) {
        reason = 'bridge approach';
      } else if (approaches.some(link =>
        distanceToSegment(x, z, link.start, link.end) < size + link.width / 2 + .4 ||
        distanceToSegment(x, z, center, link.end) < size + .62)) {
        reason = 'stream bridge or plaza path';
      } else if (buildings.some(b => Math.hypot(x - b.x, z - b.z) < size + b.size + .6)) {
        reason = 'building spacing';
      } else if (buildings.some(b => distanceToSegment(x, z, center, [b.x, y, b.z]) < size + 1.6 ||
        distanceToSegment(b.x, b.z, center, at) < b.size + 1.6)) {
        reason = 'door walk blocked';
      }
      if (reason) {
        failure = { id: buildingId, x, z, reason };
        continue;
      }
      buildings.push({ ...recipe, id: buildingId, x, y, z, yaw: a + Math.PI, size, chunk: chunkAt(x, z) });
      failure = null;
      break;
    }
    if (failure) unplaced.push(failure);
  }
  let fire;
  if (campfire !== undefined) {
    if (!Array.isArray(campfire) || campfire.length !== 2 || !campfire.every(Number.isFinite)) {
      throw new Error(`${id}: invalid campfire offset`);
    }
    const [dx, dz] = campfire, x = cx + dx, z = cz + dz;
    const d = Math.hypot(dx, dz);
    const blocksWalk = end => distanceToSegment(x, z, center, end) < fireRadius + .62;
    if (d < 1.65 + fireRadius || d + fireRadius > radius || (bridge && blocksWalk(bridge.end))
      || approaches.some(link => blocksWalk(link.end))
      || buildings.some(b => Math.hypot(x - b.x, z - b.z) < b.size + fireRadius || blocksWalk([b.x, y, b.z]))) {
      throw new Error(`${id}: unsafe campfire at (${x}, ${z})`);
    }
    fire = { x, y, z, chunk: chunkAt(x, z) };
  }
  return { id, name, at: center, pitch: .18, map: { expandedOnly: true, ...map }, water, campfire: fire,
    radius, bridge, floating, chunk: chunkAt(cx, cz), buildings, unplaced };
}

export function generateSettlements(definitions, existing = []) {
  const ids = new Set(), basins = new Set();
  const occupied = existing.map(b => ({ x: b.x, z: b.z, radius: roofRadius(b) }));
  return definitions.map(definition => {
    if (ids.has(definition.id)) throw new Error(`Duplicate settlement: ${definition.id}`);
    ids.add(definition.id);
    if (definition.water !== undefined) {
      if (basins.has(definition.water)) throw new Error(`Duplicate waterway owner: ${definition.water}`);
      basins.add(definition.water);
    }
    const site = generateSettlement({ ...definition, reserved: [...occupied, ...(definition.reserved ?? [])] });
    const [x, , z] = site.at;
    occupied.push({ x, z, radius: site.radius });
    if (site.unplaced.length) console.warn(`Unplaced lots in ${site.name}`, site.unplaced);
    return site;
  });
}
