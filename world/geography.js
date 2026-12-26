import { cactusCenter, creek, ground, moonSquare, valleyCenter } from './land.js';
import { amenities, distanceToSegment, doorHalf, generateSettlements, homes } from '../generators/settlement.js';

export * from './land.js';

export const village = {
  name: 'Dewdrop Village', at: [-14, 4, 6.4], pitch: .14, map: { label: 'Dewdrop' },
  buildings: [
    { ...homes.dew, id: 'dew-house', x: -14, y: 4, z: 2, width: 5.6, depth: 5, height: 7.5,
      door: { width: 2.2, height: 2.45, openAngle: 105 } },
    { id: 'pearl-dome', name: 'Pearl Dome', kind: 'dome', x: -18, y: 4, z: 5.8, width: 4.4, depth: 4.4, height: 3.8, yaw: .93 },
    { ...homes.dew, id: 'sprout-house', name: 'Sprout House', x: -9.8, y: 4, z: 4.7, width: 3.7, depth: 3.6, height: 5, yaw: -.73 }
  ]
};

export const market = {
  name: 'Leaf Market', at: [14, 7, 9], pitch: .14, map: { expandedOnly: true },
  buildings: [
    { name: 'Honey Cottage', kind: 'cottage', x: 15, y: 7, z: 2, width: 4, depth: 3.6, height: 5.6, color: 0xeb6840 },
    { name: 'Peach Cottage', kind: 'cottage', x: 19, y: 7, z: 5, width: 2.8, depth: 2.8, height: 4.3,
      color: 0xe9903c, yaw: -.83 }
  ]
};

export const wilds = {
  name: 'Thousand Leaves', at: [-35, 2, 6], pitch: .1, map: { label: 'Forest', anchor: [-33, -22] },
  buildings: [
    { name: 'Fern Cottage', kind: 'cottage', x: -35, y: ground(-35, -4), z: -4,
      width: 5, depth: 4, height: 6, tiers: 3, color: 0x319879 }
  ]
};

export const windleaf = {
  name: 'Windleaf · Starlight Hall', at: [24, 15, -8.5], pitch: .06,
  map: { label: 'Starlight Hall', anchor: [24, -25], expandedOnly: true },
  bridge: { start: [19, 7, 0], end: [23, 15, -6.1], width: 2.6, arch: -.4 },
  buildings: [
    { id: 'starlight-hall', name: 'Starlight Hall', kind: 'dome', x: 24, y: 15, z: -16, width: 12, depth: 11,
      height: 9.6, color: 0x648bcf, ribs: 12, skylight: true }
  ]
};

export const moonlightVillage = {
  name: 'Mushroom Village', at: [-79, 2.2, -65.8], pitch: .14,
  map: { label: 'Mushroom', anchor: [-64, -57] },
  bridges: [
    { start: [-79.2, ground(-79.2, -68.4), -68.4], end: [-79.2, 3.6, -74.45], width: 2.6, arch: -.32 },
    { start: [-74.04, 3.6, -77.73], end: [-72.39, 3.2, -76.64], width: 2.3, arch: .18 },
    { start: [-69.48, 3.2, -69.34], end: [-70.2, ground(-70.2, -66.2), -66.2], width: 2.3, arch: -.25 }
  ],
  buildings: [
    { ...homes.mooncap, id: 'mooncap-house', x: -82.2, y: 3.6, z: -83.2,
      width: 5.2, depth: 4.8, height: 6.6, yaw: .24 },
    { id: 'spore-dome', name: 'Spore Dome', kind: 'dome', x: -76.6, y: 3.6, z: -82.6,
      width: 4.2, depth: 4.2, height: 3.9, yaw: -.38, ribs: 8, color: 0x6ef2e6 },
    { ...homes.mooncap, id: 'toadstool-nook', name: 'Toadstool Nook', x: -67.2, y: 3.2, z: -74.4,
      width: 4.2, depth: 4, height: 5.5, yaw: -.95, color: 0xe35d7a }
  ]
};

export const desertStops = [
  { name: 'Sandstone Arch', at: [-329, ground(-329, 304), 304] },
  { name: 'Yucca Gardens', at: [-275, ground(-275, 304), 304] },
  { name: 'Saguaro Gate', at: [-302, ground(-302, 327), 327] }
];

function island(id, name, center, seed, roles, count = 0) {
  const facilities = amenities.filter(b => roles.includes(b.role)).map(b => ({ ...b, color: 0x68cfe2 }));
  return {
    id, name, center, seed, floating: true, radius: count ? 9.5 : 12,
    layout: count ? 'scatter' : 'cluster', orientation: count ? Math.PI : Math.PI - .45 * (roles.length + 1),
    facilities, housing: count ? [{ group: 'pearl', recipe: homes.mist, count }] : [],
    map: { label: 'Sky Lakes', anchor: [280, 252], expandedOnly: false }
  };
}

const civicColors = { library: 0xff779e, hall: 0xffad66, greenhouse: 0xffdf62 };
const prismHomes = [['Mint', 0x80ef9f], ['Iris', 0x4de5eb], ['Aster', 0x849aff], ['Lilac', 0xca88ff]];
export const valleyGate = [valleyCenter[0], 1, valleyCenter[2] + 16];
export const settlements = generateSettlements([
  {
    id: 'dew', name: 'Dewdrop Square', center: [-36, 5.2, 31], radius: 11.5,
    start: [-18, 4, 10], map: { anchor: [-36, 47] }, seed: 43, layout: 'cluster',
    housing: [{ group: 'sprout', recipe: homes.dew, count: 3 }],
    reserved: [{ x: -24, z: 22, radius: 2 }]
  },
  {
    id: 'moon', name: 'Mooncap Square', center: moonSquare, radius: 12, water: 'moon', campfire: [-8.9, 3.7],
    start: [-79, ground(-79, -64.5), -64.5], map: { anchor: [-80, -32] }, seed: 77, layout: 'scatter',
    housing: [{ group: 'cap', recipe: homes.mooncap, count: 3 }]
  },
  {
    id: 'saguaro', name: 'Saguaro Village', center: cactusCenter, radius: 14, seed: 503, layout: 'cluster',
    campfire: [-6.5, -1.3],
    start: desertStops[2].at, map: { label: 'Saguaro', anchor: [-302, 282], expandedOnly: false },
    housing: [{ group: 'cactus', recipe: homes.cactus, count: 4 }]
  },
  { ...island('sky', 'Sky Lakes', [280, 22, 280], 601, ['hall']), campfire: [-4.5, -3.5] },
  island('lotus', 'Lotus Exchange', [248, 26, 280], 602, ['market', 'greenhouse']),
  island('rain', 'Rain Archive', [312, 28, 280], 603, ['library']),
  island('mist', 'Mist Cay', [248, 16, 312], 604, [], 3),
  island('azure', 'Azure Cay', [280, 19, 312], 605, [], 4),
  island('lily', 'Lily Cay', [312, 23, 312], 606, [], 5),
  {
    id: 'petal', name: 'Flower Fairy Valley', center: valleyCenter, radius: 12.5, start: valleyGate, water: 'petal',
    campfire: [-2.3, 7.1],
    seed: 705, layout: 'cluster', map: { label: 'Flower Valley', anchor: [valleyCenter[0], valleyCenter[2]], expandedOnly: false },
    facilities: amenities.map(b => b.role === 'market' ? { ...b, name: 'Petal Market', kind: 'bower' }
      : { ...b, kind: 'prism', color: civicColors[b.role] }),
    housing: prismHomes.map(([name, color]) => ({
      group: name.toLowerCase(), recipe: { ...homes.mist, name: `${name} House`, kind: 'prism', color },
      count: 1
    }))
  }
], [village, market, wilds, windleaf, moonlightVillage].flatMap(site => site.buildings));

export const flowerValley = settlements.find(s => s.id === 'petal');
export const skyHub = settlements.find(s => s.id === 'sky');
export const skyBridges = settlements.filter(s => s.floating && s.at[2] === skyHub.at[2] && s !== skyHub)
  .map(({ at: [x, y, z], radius }) => {
    const [cx, cy, cz] = skyHub.at, side = Math.sign(x - cx);
    return { start: [cx + side * (skyHub.radius - .8), cy, cz], end: [x - side * (radius - .8), y, z],
      width: 2.8, arch: .32 };
  });

export const canopyCouncil = {
  name: 'Canopy Council', at: [0, 32, .5], pitch: .15,
  buildings: [
    { id: 'council-dome', name: 'Council Dome', kind: 'dome', x: 0, y: 32, z: -5, width: 10, depth: 9, height: 7.6 }
  ]
};

export const treeHouses = Array.from({ length: 14 }, (_, i) => {
  const a = i * 2.4, y = 3 + i * 1.57, r = 7.5;
  return {
    id: `tree-drop-${i + 1}`, name: 'Tree House', kind: 'drop',
    x: Math.sin(a) * r, y, z: -12 + Math.cos(a) * r,
    width: 3.4, depth: 3.4, height: 4.5, yaw: a, ribs: 5
  };
});

export const saguaroMesas = {
  sunAt: [-318, 18, 279],
  councilAt: [-336, 20, 288],
  bridge: { start: [-324.2, 18, 282.1], end: [-328.6, 20, 284.3], width: 2.4, arch: -.25 },
  buildings: [
    { id: 'red-rock-council', name: 'Red Rock Council', kind: 'dome', x: -336, y: 20, z: 288,
      width: 9.6, depth: 9.0, height: 7.4, yaw: 2.034, color: 0xf0a262, ribs: 10, skylight: true }
  ]
};

export const valleyTerraces = {
  assembly: {
    name: 'Blossom Assembly Terrace', at: [326, 16, -80], radius: 11.8, pitch: .16,
    map: { label: 'Assembly Hill', expandedOnly: true },
    buildings: [
      { id: 'blossom-assembly-hall', name: 'Blossom Assembly Hall', kind: 'prism', x: 329.5, y: 16, z: -80,
        width: 8.6, depth: 8.2, height: 7.4, yaw: -Math.PI / 2, color: 0xffb363 },
      { id: 'petal-archive', name: 'Petal Archive', kind: 'prism', role: 'library', x: 321.5, y: 16, z: -86.2,
        width: 3.8, depth: 3.6, height: 5.2, yaw: -.65, color: 0xff779e },
      { id: 'nectar-nook', name: 'Nectar Nook', kind: 'prism', x: 321.5, y: 16, z: -73.8,
        width: 3.8, depth: 3.6, height: 5.0, yaw: -2.45, color: 0x80ef9f }
    ]
  },
  performance: {
    name: 'Starbloom Performance Terrace', at: [230, 19, -80], radius: 11.8, pitch: .16,
    map: { label: 'Starbloom Hall', expandedOnly: true },
    buildings: [
      { id: 'starbloom-performance-hall', name: 'Starbloom Performance Hall', kind: 'dome', x: 226.5, y: 19, z: -80,
        width: 9.0, depth: 8.4, height: 7.6, yaw: Math.PI / 2, color: 0xff8ad4, ribs: 10, skylight: true },
      { id: 'chime-pavilion', name: 'Chime Pavilion', kind: 'prism', x: 234.5, y: 19, z: -86.2,
        width: 3.8, depth: 3.6, height: 5.0, yaw: .65, color: 0x4de5eb },
      { id: 'lantern-studio', name: 'Lantern Studio', kind: 'prism', x: 234.5, y: 19, z: -73.8,
        width: 3.8, depth: 3.6, height: 5.0, yaw: 2.45, color: 0xca88ff }
    ]
  }
};

export const skyMeditation = [
  { id: 'meditation-lotus', name: 'Still Lotus Pavilion', kind: 'dome', x: 254, y: 31, z: 256,
    width: 7.4, depth: 7.0, height: 6.2, yaw: .78, color: 0x7ae8ce, ribs: 10, skylight: true },
  { id: 'meditation-mist', name: 'Mist Breath Pavilion', kind: 'dome', x: 271, y: 15, z: 260,
    width: 7.4, depth: 7.0, height: 6.2, yaw: .25, color: 0x84d2ff, ribs: 10, skylight: true },
  { id: 'meditation-cloud', name: 'Cloud Calm Pavilion', kind: 'dome', x: 293, y: 31, z: 263,
    width: 7.4, depth: 7.0, height: 6.2, yaw: -.35, color: 0xb69eff, ribs: 10, skylight: true },
  { id: 'meditation-ripple', name: 'Ripple Rest Pavilion', kind: 'dome', x: 262, y: 12, z: 298,
    width: 7.4, depth: 7.0, height: 6.2, yaw: .95, color: 0x74f0c0, ribs: 10, skylight: true }
];

export const allBuildings = [
  ...[village, market, wilds, windleaf, moonlightVillage, canopyCouncil].flatMap(site => site.buildings),
  ...treeHouses,
  ...settlements.flatMap(site => site.buildings),
  ...saguaroMesas.buildings,
  ...valleyTerraces.assembly.buildings,
  ...valleyTerraces.performance.buildings,
  ...skyMeditation
];

const buildingZones = allBuildings.map(recipe => {
  const { x, y, z, width, depth, height, yaw = 0, kind } = recipe;
  const rx = width / 2, rz = depth / 2, cottage = kind === 'cottage', prism = kind === 'prism', open = kind === 'bower';
  const half = doorHalf(recipe);
  const front = cottage ? rz : prism ? rz * Math.sqrt(3) / 2 : rz * Math.cos(Math.asin(half / rx));
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const porch = open ? front : front + half + .55;
  const radius = Math.max(Math.hypot(rx, rz), Math.hypot(half + .38, porch));
  function contains2D(px, pz, margin = 0, includePorch = true) {
    const dx = px - x, dz = pz - z;
    const u = dx * cos - dz * sin, v = dz * cos + dx * sin;
    if (includePorch && !open && Math.abs(u) <= half + .38 + margin && v >= front - .2 && v <= porch + margin) {
      return true;
    }
    if (prism) {
      const fx = rx + margin, fz = front + margin;
      return Math.abs(v) <= fz && Math.abs(u) / fx + Math.abs(v) / (2 * fz) <= 1;
    }
    if (cottage) return Math.abs(u) <= rx + margin && Math.abs(v) <= rz + margin;
    return (u / (rx + margin)) ** 2 + (v / (rz + margin)) ** 2 <= 1;
  }
  return { x, y, z, rx, rz, height, radius, contains2D };
});

export function overlapsBuildingPoint(px, py, pz, margin = .18, includePorch = true) {
  for (const b of buildingZones) {
    if (py < b.y - .08 - margin || py > b.y + b.height + .15 + margin) continue;
    if (Math.hypot(px - b.x, pz - b.z) > b.radius + margin) continue;
    if (b.contains2D(px, pz, margin, includePorch)) return true;
  }
  return false;
}

export function overlapsBuilding(box, margin = .15, includePorch = true) {
  const midX = (box.min.x + box.max.x) / 2, midZ = (box.min.z + box.max.z) / 2;
  for (const b of buildingZones) {
    if (box.max.y <= b.y + .04 || box.min.y >= b.y + b.height + .15 + margin) continue;
    const nx = Math.max(box.min.x, Math.min(b.x, box.max.x));
    const nz = Math.max(box.min.z, Math.min(b.z, box.max.z));
    if ((nx - b.x) ** 2 + (nz - b.z) ** 2 > (b.radius + margin) ** 2) continue;
    if (b.contains2D(nx, nz, margin, includePorch) || b.contains2D(midX, midZ, margin, includePorch)) return true;
    for (const px of [box.min.x, midX, box.max.x]) {
      for (const pz of [box.min.z, midZ, box.max.z]) {
        if (b.contains2D(px, pz, margin, includePorch)) return true;
      }
    }
  }
  return false;
}

export function overlapsBuildingSegment(a, c, radius = .2) {
  const steps = Math.max(4, Math.ceil(a.distanceTo(c) / .4));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (overlapsBuildingPoint(a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t, a.z + (c.z - a.z) * t, radius + .12)) {
      return true;
    }
  }
  return false;
}

export function nearSettlement(x, z, margin) {
  return settlements.some(({ at, radius, bridge, water }) =>
    Math.hypot(x - at[0], z - at[2]) < radius + margin ||
    (bridge && distanceToSegment(x, z, bridge.start, bridge.end) < bridge.width / 2 + margin) ||
    water.bridges.some(link => distanceToSegment(x, z, link.start, link.end) < link.width / 2 + margin) ||
    water.falls.some(f => Math.hypot(x - f.x, z - f.z) < f.width + 1 + margin));
}

export const sites = [
  { name: 'First Bloom', at: [-3, 6.3, 25], yaw: -.10, pitch: .07 },
  village,
  market,
  { name: 'Moondew Creek', at: [4, 1.2, 16], yaw: -.22, pitch: .1,
    map: { label: 'Creek', anchor: [creek(34), 34], align: 'right' } },
  wilds,
  moonlightVillage,
  { name: 'Pet Garden', at: [23, 1.6, 31], pitch: .18 },
  windleaf,
  { name: 'Sun Garden', at: [-18, 27, -21], pitch: .25 },
  canopyCouncil,
  { name: 'Amber Orchard', at: [39, 3, 9], pitch: .16 },
  ...settlements.filter(site => !site.floating && site.id !== 'saguaro' && site !== flowerValley),
  { ...settlements.find(site => site.id === 'saguaro'), at: [-302, 6.8, 307], pitch: .39, yaw: .32 },
  { ...skyHub, at: [282, 24.4, 278], pitch: .42, yaw: 2.43 },
  { ...flowerValley, at: [282.5, 2.6, -63], yaw: .36, pitch: .3 }
];

export const extraSites = [
  { name: 'Mesa Sun Garden', at: [-315.5, 18, 281.5], pitch: .24, yaw: .4,
    map: { label: 'Mesa Sun', expandedOnly: true } },
  { name: 'Red Rock Council', at: [-336, 20, 294], pitch: .18, yaw: .46,
    map: { label: 'Red Council', expandedOnly: true }, buildings: saguaroMesas.buildings },
  { ...valleyTerraces.assembly, at: [326, 16, -80] },
  { ...valleyTerraces.performance, at: [230, 19, -80] }
];

export const regions = {
  '0,0': () => import('../regions/heartwood.js'),
  '0,1': () => import('../regions/bloom.js'),
  '-1,0': () => import('../regions/wilds.js'),
  '-2,-2': () => import('../regions/moonlight.js'),
  '1,0': () => import('../regions/orchard.js'),
  '1,1': () => import('../regions/garden.js'),
  '0,-1': () => import('../regions/sun.js'),
  '-8,8': () => import('../regions/saguaro.js'),
  '7,7': () => import('../regions/lakes.js'),
  [flowerValley.chunk]: () => import('../regions/valley.js')
};
