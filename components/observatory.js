import { Group, PointLight } from 'three';
import { random, tau } from '../world/geography.js';
import { chair, lighting } from './interior.js';

const brass = 0xeab25e, blue = 0x152e5e, flat = [Math.PI / 2, 0, 0];

function layout(b, { pos, sill }) {
  const at = (x, h, z) => pos(x, sill + h, z);
  const add = (shape, color, x, h, z, ...args) => b.add(shape, color, ...at(x, h, z), ...args);
  function obstacle(x, z, radius, height) {
    const p = at(x, 0, z);
    b.shapes.push({ x: p.x, z: p.z, radius, extent: radius, base: p.y, top: p.y + height });
  }

  return { at, add, obstacle };
}

export function hallFloor(b, room) {
  const { add } = layout(b, room);
  add('platform', blue, 0, .012, 0, 5.75, .024, 5.28, room.turn);
  for (const r of [1.32, 1.51, 3.96, 4.78]) {
    add('ring', brass, 0, .033, 0, r, r, .32, flat, 'gold');
  }
  for (let i = 0; i < 48; i++) {
    const a = i * tau / 48;
    add('box', brass, 4.37 * Math.sin(a), .034, 4.37 * Math.cos(a),
      i % 4 ? .034 : .105, .02, i % 4 ? .24 : .56, [0, a + room.yaw, 0], 'gold');
  }
}

export function orrery(b, room) {
  const { at, add, obstacle } = layout(b, room);
  const { inside, state } = room;
  // The orrery has its own clock so pausing it never freezes the sky or water.
  add('platform', 0x243660, 0, .18, 0, 1.12, .32, 1.12);
  add('post', brass, 0, .51, 0, .64, .4, .64, undefined, 'gold');
  add('platform', blue, 0, .78, 0, .93, .18, .93);
  add('ring', brass, 0, .87, 0, .95, .95, 1.1, flat, 'gold');
  obstacle(0, 0, 1.6, 3.4);
  const system = new Group();
  system.name = 'orrery';
  system.position.copy(at(0, 2, 0));
  b.root.add(system);
  b.part(system, 'ball', 0xffb538, 0, 0, 0, .43, .43, .43, 'glow');
  const orbits = [0x6ae6e8, 0xff8e65, 0xb599ff].map((color, i) => {
    const orbit = new Group();
    const r = .81 + i * .32;
    orbit.rotation.z = (i - 1) * .6;
    system.add(orbit);
    const track = b.part(orbit, 'ring', brass, 0, 0, 0, r, r, .4, 'gold');
    track.rotation.x = Math.PI / 2;
    const size = .12 + i * .035;
    const planet = b.part(orbit, 'ball', color, r, 0, 0, size, size, size, 'glow');
    if (i === 2) b.part(planet, 'ring', 0xffebae, 0, 0, 0, 1.6, 1.6, .48, 'glow').rotation.x = 1.2;
    return orbit;
  });
  system.rotation.y = state.phase ?? 0;
  orbits.forEach((orbit, i) => { orbit.rotation.y = system.rotation.y * (1.2 - .36 * i) / .24; });
  b.animations.push((_t, _camera, _player, dt) => {
    if (state.paused) return;
    system.rotation.y += dt * .24;
    orbits.forEach((orbit, i) => { orbit.rotation.y += dt * (1.2 - .36 * i); });
  });
  b.actions.push({
    position: at(0, 0, 0), radius: 2.65, available: inside,
    get label() { return state.paused ? 'Start orrery' : 'Pause orrery'; },
    trigger() { state.paused = !state.paused; }
  });
  b.releases.push(() => { state.phase = system.rotation.y; });
}

export function hallLights(b, room) {
  const { at, add, obstacle } = layout(b, room);
  const light = new PointLight(0xffbf78, 36, 10);
  light.position.copy(at(0, 3.48, 1.1));
  const lamps = new Group(), switches = [];
  b.root.add(light, lamps);
  for (const side of [-1, 1]) {
    const x = side * 2.85;
    add('post', brass, x, .75, 3.12, .09, 1.47, .09, undefined, 'gold');
    add('platform', blue, x, .13, 3.12, .39, .21, .39);
    add('ring', brass, x, 1.66, 3.12, .44, .56, .74, room.turn, 'gold');
    b.part(lamps, 'ball', 0xffcb72, ...at(x, 1.66, 3.12), .29, .36, .29, 'glow');
    obstacle(x, 3.12, .29, 2);
    switches.push(at(x, .32, 3.12));
  }
  lighting(b, room, { id: 'hallLights', bulbs: lamps, light, switches, radius: 2.05,
    on: 'Light the hall', off: 'Dim hall lights' });
}

export function stargazingSeats(b, room) {
  const { at } = layout(b, room);
  for (const side of [-1, 1]) {
    chair(b, room, {
      x: side * 3.6, z: -.7, yaw: Math.atan2(-side * 3.6, .7), label: 'Sit & stargaze',
      eye: at(side * 4.85, 1.76, -2.32), target: at(side * 1.05, 2.17, .72)
    });
  }
}

export function constellations(b, room) {
  const { pos, eave, sill } = room;
  const { add } = layout(b, room);
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6;
    let last;
    for (const [azimuth, tilt] of [[-.32, .16], [-.18, .44], [.07, .32], [.26, .6], [.19, .83]]) {
      const angle = a + azimuth;
      const star = pos(5.72 * Math.cos(tilt) * Math.sin(angle), eave + 5.43 * Math.sin(tilt),
        5.23 * Math.cos(tilt) * Math.cos(angle));
      b.add('bud', 0xffdc8a, ...star, .084, .15, .084, undefined, 'glow');
      if (last) b.beam(last, star, .012, 0x85cfff, 'post', 'glow');
      last = star;
    }
  }

  const rand = random(281);
  for (let i = 0; i < 120; i++) {
    const a = rand() * tau, tilt = rand() * 1.45;
    const r = .019 + rand() ** 4 * .052;
    add('bud', i % 4 ? 0xd8faff : 0xffca63, 5.73 * Math.cos(tilt) * Math.sin(a),
      eave - sill + 5.45 * Math.sin(tilt), 5.24 * Math.cos(tilt) * Math.cos(a),
      r, r * 1.65, r, undefined, 'glow');
  }
}
