import { Group, PointLight, Vector3 } from 'three';
import { Building } from '../engine/Building.js';
import { bridge, deck, house, lantern } from '../generators/architecture.js';
import { fern, flower, mushroom } from '../generators/botany.js';
import { cat, dragonfly, fireflies, fox, frog, rabbit, swarm, turtle } from '../generators/life.js';
import { waterfall } from '../generators/water.js';
import { ground, moonlightVillage, tau } from '../world/geography.js';

const motherAt = [-85.8, -69.5];
const seatAt = [-74.6, -68.2];

function motherMooncap(b, { state }) {
  const [mx, mz] = motherAt, my = ground(mx, mz);
  const spores = new Group();
  spores.name = 'mooncap-spores';
  spores.position.set(mx, my + 2.4, mz);
  b.root.add(spores);
  b.part(spores, 'ball', 0x9effff, 0, 2.05, 0, 1.2, .32, 1.2, 'glow');
  const motes = Array.from({ length: 22 }, (_, i) => {
    const a = i * tau / 22, r = 1.1 + (i % 4) * .58, h = -1.2 + (i % 5) * .68;
    const tint = i % 3 === 0 ? 0x8cf8ff : i % 3 === 1 ? 0xd0a2ff : 0xffe694;
    const size = .07 + (i % 3) * .028;
    const mesh = b.part(spores, 'bud', tint, Math.cos(a) * r, h, Math.sin(a) * r, size, size * 1.4, size, 'glow');
    return { mesh, h, phase: i * .7 };
  });
  const light = new PointLight(0x7ef4ff, 26, 13);
  light.position.set(mx, my + 4.1, mz);
  b.root.add(light);

  function apply() {
    const lit = !state.calm;
    spores.visible = lit;
    light.intensity = lit ? 26 : 0;
  }
  apply();
  spores.rotation.y = state.sporePhase ?? 0;

  let clock = state.sporeClock ?? 0;
  b.animations.push((_t, _camera, _player, dt) => {
    if (state.calm) return;
    clock += dt;
    spores.rotation.y += dt * .42;
    for (const { mesh, h, phase } of motes) {
      mesh.position.y = h + Math.sin(clock * 1.8 + phase) * .34;
    }
  });
  b.actions.push({
    position: new Vector3(mx, my, mz), radius: 3.6,
    get label() { return state.calm ? 'Awaken mooncap spores' : 'Calm mooncap spores'; },
    trigger() {
      state.calm = !state.calm;
      apply();
    }
  });
  b.releases.push(() => {
    state.sporePhase = spores.rotation.y;
    state.sporeClock = clock;
  });
}

function mushroomSeat(b) {
  const [sx, sz] = seatAt, sy = ground(sx, sz);
  const seat = new Vector3(sx, sy + .56, sz);
  const target = new Vector3(-80.2, 4.4, -78.5);
  const yaw = Math.atan2(target.x - sx, target.z - sz);
  const eye = new Vector3(sx + 2.1, sy + 1.85, sz + 2.4);
  b.shapes.push({ x: sx, z: sz, radius: .52, extent: .52, base: sy - .2, top: sy + .85 });
  b.actions.push({
    label: 'Sit by Moonlit Spring', returnLabel: 'Stand up',
    position: seat, radius: 2.05, seat, yaw, eye, target
  });
}

function springLantern(b) {
  lantern(b, -76.4, ground(-76.4, -66.8), -66.8, 1.38, true);
}

export function build(b) {
  deck(b, -80.2, 3.6, -81.8, 7.5);
  deck(b, -68.4, 3.2, -74, 4.9);

  for (const recipe of moonlightVillage.buildings) house(b, recipe);

  for (const span of moonlightVillage.bridges) bridge(b, span);

  for (const [dx, dy, dz, r] of [[-.6, 1.4, -.5, 1.9], [.8, 1.1, -.6, 1.5], [-1.3, .8, .5, 1.4]]) {
    b.add('stone', 0x55756d, -85.4 + dx, dy, -76.2 + dz, r * 1.2, r * .95, r);
  }
  fern(b, -84.6, 2.4, -76.4, 1.1);
  waterfall(b, { x: -85.2, z: -75.9, height: 3.4, width: 1.5, drift: 2.1, run: 1.9 });

  const [mx, mz] = motherAt, my = ground(mx, mz);
  mushroom(b, { x: mx, y: my, z: mz, height: 7.4, radius: 3.1,
    color: 0x4fd8eb, spots: 0xfff3c4, tilt: [.06, .4, -.04] });
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6 + .25, fx = mx + Math.cos(a) * 2.5, fz = mz + Math.sin(a) * 2.5;
    mushroom(b, { x: fx, z: fz, height: .85 + (i % 3) * .32, radius: .46 + (i % 2) * .16,
      color: i % 2 ? 0x9b5de5 : 0x64dfdf, spots: 0xfff5cc, collide: false });
  }

  const [sx, sz] = seatAt, sy = ground(sx, sz);
  b.add('bough', 0xf3e5cb, sx, sy + .22, sz, .34, .48, .34);
  b.add('cap', 0x9b5de5, sx, sy + .36, sz, .76, .24, .76);
  b.add('ring', 0xeeb66a, sx, sy + .38, sz, .68, .68, .75, [Math.PI / 2, 0, 0], 'gold');
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5;
    b.add('ball', 0xfff3c8, sx + Math.cos(a) * .46, sy + .54, sz + Math.sin(a) * .46, .1, .04, .1, undefined, 'glow');
  }
  mushroom(b, { x: sx + 1.05, z: sz - .35, height: .72, radius: .42, color: 0xe35d7a, collide: false });
  flower(b, sx - .85, sy + .22, sz + .55, .42, 0x8cf8ff, 9);

  const canopy = [
    [-90.5, -77.5, 8.6, 2.8, 0x7c4dff, 0xfff2c6],
    [-88.8, -85.2, 7.2, 2.3, 0x48bfe3, 0xe2ffff],
    [-81.5, -91.2, 8.9, 2.9, 0x9b5de5, 0xfff2c6],
    [-73.2, -89.6, 6.8, 2.2, 0xe35d7a, 0xfff0d4],
    [-66.2, -82.8, 7.6, 2.5, 0x5e60ce, 0xa8f9ff],
    [-62.8, -74.5, 6.4, 2.1, 0x48bfe3, 0xfff2c6],
    [-64.8, -66.8, 5.8, 1.9, 0x8b5cf6, 0xfff2c6],
    [-90.4, -69, 6.6, 2.2, 0xe35d7a, 0xfff2c6],
    [-84.7, -64.3, 5.9, 1.9, 0x64dfdf, 0xfff5cc]
  ];
  for (const [x, z, height, radius, color, spots] of canopy) {
    mushroom(b, { x, z, height, radius, color, spots, tilt: [Math.sin(x) * .08, x, Math.cos(z) * .08] });
  }

  const clusters = [
    [-82.4, -70.2, 1.4, .72, 0x9b5de5],
    [-81.3, -69.5, .85, .45, 0x64dfdf],
    [-76.2, -69.6, 1.25, .64, 0xe35d7a],
    [-75.3, -69.65, .78, .42, 0x8b5cf6],
    [-72.2, -70.45, 1.55, .78, 0x48bfe3],
    [-85.6, -79.4, 3.6, 1.65, 0x9b5de5, 3.6],
    [-74.8, -86.2, 3.6, 1.5, 0x48bfe3, 3.6],
    [-65.2, -77.2, 3.2, 1.35, 0x8b5cf6, 3.2]
  ];
  for (const [x, z, a, c, color, deckY] of clusters) {
    const onDeck = deckY !== undefined;
    mushroom(b, {
      x, y: onDeck ? a : ground(x, z), z,
      height: onDeck ? c : a, radius: onDeck ? c * .52 : c,
      color, collide: false
    });
  }

  lantern(b, -80.4, 3.6, -76.2, 1.25);
  lantern(b, -70.6, 3.2, -71.4, 1.18);

  b.buildings.push(new Building(
    { id: 'mooncap-grove', x: -78, y: 1, z: -72, rx: 6, rz: 6, height: 7 },
    { outline: [], exterior: [motherMooncap, mushroomSeat, springLantern], interior: [] }
  ));

  rabbit(b, -82.2, -66.8, 1.16, 0xf5eeff);
  turtle(b, -73.2, -66.4, 1.22);
  fox(b, -84.0, -68.5, 1.05, 0xd8c8f0);
  cat(b, -78.0, -54.5, 1.05, 0x4b5873);
  frog(b, -73.8, -68.8, 1.0, 0x4cc489);
  dragonfly(b, -75, 1.7, -71, 1.0, 0x5eeeff);
  dragonfly(b, -68.5, 1.6, -67, .92, 0xa89bff);
  fireflies(b, -75, 1.2, -70, 14, 6.5);
  // 20 elves across Mushroom Village, Mother Mooncap, Toadstool Nook, Mooncap Square, and creek bridges.
  swarm(b, -80, 5.2, -79.5, 5, true, 'moon-village');
  swarm(b, -68.4, 4.8, -74, 4, true, 'moon-nook');
  swarm(b, -82.5, 2.4, -68.2, 4, true, 'mother-mooncap');
  swarm(b, -79, 5.6, -47, 5, true, 'moon-square');
  swarm(b, -74.5, 2.6, -65.5, 2, true, 'moon-bridges');
  swarm(b, -79, 1.4, -73.6, 6);
}
