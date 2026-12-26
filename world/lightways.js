import { CatmullRomCurve3, Vector3 } from 'three';
import { desertStops, flowerValley, ground, market, moonlightVillage, settlements, sites, valleyGate, village, wilds } from './geography.js';
import { cartTrip, flowerStops } from './flowerRail.js';

export const trunkColor = '#b77aff', railColor = '#ffcf42', localBlue = '#45caff', localGreen = '#37eea1';
export const trunkRadius = 1.85;

function station(name, x, y, z, kind = 'stop') {
  const position = new Vector3(x, y + .09, z);
  const halo = position.clone();
  halo.y += 1.55;
  return { name, position, halo, kind };
}

const spring = station(moonlightVillage.name, -80.6, ground(-80.6, -66), -66, 'hub');
const forest = station(wilds.name, -34, ground(-34, 4), 4);
const dew = station(village.name, -15.6, 4, 9, 'hub');
const leaf = station(market.name, 13.2, 7, 7.6);
const orchard = station('Amber Orchard', 39, ground(39, 11), 11);
const bloom = station('First Bloom', -3.4, 4, 28);
const sun = station('Sun Garden', -21, 27, -21);
const council = station('Canopy Council', -2.8, 32, 1);
const hall = station('Starlight Hall', 20.5, 15, -9);
const creek = station('Moondew Creek', 5, (ground(-1.5, 18) + ground(11.5, 18)) / 2 + 1.1, 18);
const garden = station('Pet Garden', 23, ground(23, 29), 29);
const mother = station('Mother Mooncap', -84, ground(-84, -66.5), -66.5, 'local');
const homes = station('Mooncap Homes', -81.5, 3.6, -77.5);
const nook = station('Toadstool Nook', -69.7, 3.2, -72, 'local');
function square(id, kind = 'local') {
  const { name, at } = settlements.find(site => site.id === id);
  return station(name, ...at, kind);
}
const dewSquare = square('dew'), moonSquare = square('moon', 'stop');
const cactus = square('saguaro', 'hub'), sky = square('sky', 'hub');
const [arch, yucca, gate] = desertStops.map(({ name, at }, i) => station(name, ...at, i === 2 ? 'local' : 'stop'));
const lotus = square('lotus', 'stop'), rain = square('rain', 'stop');
const mist = square('mist'), azure = square('azure'), lily = square('lily');

// C numbers identify the destination. Both directions share a single physical bore.
export const hubs = [dew, spring, cactus, sky, station(flowerValley.name, ...valleyGate, 'hub')];
const trunks = hubs.map((hub, i) => {
  hub.code = `C${i + 1}`;
  return { id: hub.code, name: hub.name, color: trunkColor, speed: 36, trunk: true, stops: hubs, legs: [] };
});
for (const [i, from] of hubs.entries()) {
  for (let j = i + 1; j < hubs.length; j++) {
    const to = hubs[j];
    const route = [from.halo];
    const height = 43 + (i + j) % 3 * 3;
    const dx = to.halo.x - from.halo.x, dz = to.halo.z - from.halo.z;
    const length = Math.hypot(dx, dz);
    function rise(stop, direction) {
      const point = stop.halo.clone();
      return [4, 12, 23].map((offset, k) => new Vector3(
        point.x + direction * dx / length * offset * .46,
        point.y + (height - point.y) * [.33, .74, .97][k],
        point.z + direction * dz / length * offset * .46
      ));
    }
    route.push(...rise(from, 1));
    const segments = Math.ceil(length / 30);
    for (let k = 1; k < segments; k++) {
      route.push(new Vector3(from.halo.x + dx * k / segments, height, from.halo.z + dz * k / segments));
    }
    route.push(...rise(to, -1).reverse(), to.halo);
    for (const direction of [1, -1]) {
      const curve = new CatmullRomCurve3(direction === 1 ? route : [...route].reverse());
      curve.arcLengthDivisions = Math.ceil((length + 100) * 2);
      trunks[direction === 1 ? j : i].legs.push({
        from: direction === 1 ? from : to, to: direction === 1 ? to : from, direction, curve, length: curve.getLength()
      });
    }
  }
}

// Opposing currents share their station rings but separate between stops.
function line(id, name, color, speed, stops, bends) {
  const legs = [];
  bends.forEach((points, i) => {
    const a = stops[i], b = stops[i + 1];
    const across = new Vector3(b.halo.z - a.halo.z, 0, a.halo.x - b.halo.x).normalize();
    for (const direction of [1, -1]) {
      const path = points.map(p => new Vector3(...p).addScaledVector(across, direction * .36));
      path.unshift(a.halo);
      path.push(b.halo);
      const curve = new CatmullRomCurve3(direction === 1 ? path : path.reverse());
      const [from, to] = direction === 1 ? [a, b] : [b, a];
      legs.push({ from, to, direction, curve, length: curve.getLength() });
    }
  });
  return { id, name, color, speed, stops, legs, loop: stops[0] === stops.at(-1) };
}

export const lines = [
  ...trunks,
  line('L1', 'Heartwood', railColor, 13, [forest, dew, leaf, orchard], [
    [[-32, 4, 3.6], [-30.7, 5, 5.5], [-28, 7, 9], [-21, 9, 11]],
    [[-9, 10, 10], [2, 13, 11], [10, 11, 9]],
    [[19, 11, 10], [30, 10, 13], [36, 6, 12]]
  ]),
  line('L2', 'Sunrise', railColor, 11, [bloom, dew, sun, council, hall, leaf], [
    [[-5, 9, 21], [-10, 10, 15]],
    [[-20, 11, 10], [-25, 20, 5], [-26, 26, -9], [-24, 29, -17]],
    [[-16, 32, -17], [-14, 35, -6], [-9, 35, 2]],
    [[3, 34, 3], [14, 30, 1], [19, 21, -4]],
    [[17, 16, -6], [10, 14, 0], [10, 11, 5]]
  ]),
  line('L3', 'Crystal Creek', railColor, 10, [leaf, creek, garden, orchard], [
    [[9, 8, 11], [5, 5, 15]],
    [[5, 4.5, 20], [7, 3, 25], [14, 4, 30]],
    [[29, 6, 27], [31, 8, 22], [37, 8, 16]]
  ]),
  line('L4', 'Moonlight', railColor, 11, [homes, spring, moonSquare], [
    [[-80, 9, -74], [-79, 7, -69]], [[-81, 8, -60], [-80, 9, -54]]
  ]),
  line('L5', 'Red Mesa', railColor, 13, [arch, cactus, yucca], [
    [[-324, 11, 304], [-314, 15, 304], [-306, 13, 304]],
    [[-298, 13, 304], [-290, 15, 304], [-280, 10, 304]]
  ]),
  line('L6', 'Cloud Garden', railColor, 12, [lotus, sky, rain], [
    [[256, 31, 280], [267, 30, 280], [274, 27, 280]],
    [[287, 28, 280], [298, 33, 280], [307, 32, 280]]
  ]),
  line('V1', 'Dewdrop Loop', localBlue, 5, [dew, leaf, creek, bloom, dewSquare, dew], [
    [[-9, 6.2, 8], [2, 7.4, 7], [9, 8.8, 7]],
    [[14, 9.5, 13], [11, 4, 18]],
    [[1, 4, 21], [-2, 5, 24]],
    [[-13, 7, 33], [-24, 12, 35], [-31, 13, 34]],
    [[-30, 7.5, 24], [-21, 7, 14]]
  ]),
  line('V2', 'Mooncap Loop', localGreen, 4, [spring, mother, homes, nook, moonSquare, spring], [
    [[-82.3, 3.3, -65.5]],
    [[-82.3, 5, -70], [-82, 6, -74]],
    [[-77, 6, -77], [-73, 6, -76]],
    [[-72, 6, -66], [-74, 9, -59], [-77, 11, -53]],
    [[-79, 7, -55], [-79, 4, -62]]
  ]),
  line('V3', 'Saguaro Loop', localGreen, 6, [cactus, arch, gate, yucca, cactus], [
    [[-305, 12, 307], [-314, 14, 310], [-324, 8, 308]],
    [[-326, 9, 316], [-316, 10, 325], [-309, 14, 328], [-304, 13, 326]],
    [[-300, 13, 326], [-292, 12, 323], [-279, 9, 315], [-276, 9, 308]],
    [[-280, 10, 308], [-291, 14, 310], [-299, 12, 307]]
  ]),
  line('V4', 'Water Lily Loop', localBlue, 7, [sky, lotus, mist, azure, lily, rain, sky], [
    [[270, 26, 285], [257, 30, 285]],
    [[248, 29, 290], [248, 24, 302]],
    [[252, 24, 312], [266, 26, 312], [277, 26, 312]],
    [[284, 27, 312], [297, 31, 312], [309, 30, 312]],
    [[312, 29, 302], [312, 32, 289]],
    [[304, 32, 285], [291, 28, 285]]
  ])
];

export const stations = [...new Set(lines.flatMap(route => route.stops))];
for (const stop of stations) {
  stop.color = lines.find(route => route.stops.includes(stop)).color;
}
stations.push(...flowerStops);

export const cities = [
  {
    id: 'dewdrop', code: dew.code, name: dew.name, hub: dew,
    stations: [dew, bloom, leaf, creek, forest, garden, hall, sun, council, orchard, dewSquare]
  },
  {
    id: 'mushroom', code: spring.code, name: spring.name, hub: spring,
    stations: [spring, mother, homes, nook, moonSquare]
  },
  {
    id: 'saguaro', code: cactus.code, name: cactus.name, hub: cactus,
    stations: [cactus, arch, yucca, gate]
  },
  {
    id: 'sky', code: sky.code, name: sky.name, hub: sky,
    stations: [sky, lotus, rain, mist, azure, lily]
  },
  {
    id: 'valley', code: hubs[4].code, name: hubs[4].name, hub: hubs[4],
    stations: [hubs[4], ...flowerStops]
  }
];

const siteByName = new Map(sites.map(site => [site.name, site]));
const siteByLabel = new Map(sites.filter(s => s.map?.label).map(s => [s.map.label, s]));
const floatingByName = new Map(settlements.filter(s => s.floating && s.id !== 'sky').map(s => [s.name, s]));
const siteTarget = site => ({ name: site.name, at: [...site.at], yaw: site.yaw ?? 0, pitch: site.pitch ?? .14 });
const floatingTarget = s => ({ name: s.name, at: [s.at[0], s.at[1] + 1.4, s.at[2]], yaw: 0, pitch: s.pitch ?? .18 });

export function stationTarget(station) {
  const site = siteByName.get(station.name) ?? siteByLabel.get(station.name);
  if (site) return siteTarget(site);
  const floating = floatingByName.get(station.name);
  if (floating) return floatingTarget(floating);
  return { name: station.name, at: [station.position.x, station.position.y + 1.2, station.position.z], yaw: 0, pitch: .14 };
}

// Index short spans locally: a cross-world tube must not rescan every sample for every leaf.
const corridors = new Map();
const grid = n => Math.floor(n / 8);
for (const line of lines) {
  for (const { curve, length, direction } of line.legs) {
    if (line.trunk && direction < 0) continue;
    const clearance = (line.trunk ? trunkRadius : 1.5) + .2;
    for (const point of curve.getSpacedPoints(Math.ceil(length / .4))) {
      const id = `${grid(point.x)},${grid(point.z)}`;
      if (!corridors.has(id)) corridors.set(id, []);
      corridors.get(id).push({ point, clearance });
    }
  }
}

export function overlapsLightway(box) {
  const pad = trunkRadius + .2;
  for (let i = grid(box.min.x - pad); i <= grid(box.max.x + pad); i++) {
    for (let j = grid(box.min.z - pad); j <= grid(box.max.z + pad); j++) {
      const samples = corridors.get(`${i},${j}`);
      if (samples?.some(({ point, clearance }) => box.distanceToPoint(point) <= clearance)) return true;
    }
  }
  return false;
}

export function departures(station) {
  if (station.kind === 'cart') return [cartTrip(station)];
  const choices = [];
  for (const route of lines) {
    if (route.trunk && station.kind !== 'hub') continue;
    for (const first of route.legs.filter(leg => leg.from === station)) {
      const legs = [];
      let next = first;
      while (next && next.to !== station) {
        legs.push(next);
        next = route.legs.find(leg => leg.from === next.to && leg.direction === first.direction);
      }
      choices.push({ route, legs });
    }
  }
  return choices;
}
