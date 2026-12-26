import * as T from 'three';
import { biome, ground, random } from '../world/geography.js';
import { elfProfile } from '../world/elfDialogue.js';
import { flower } from './botany.js';

export function turtle(b, x, z, size) {
  const y = ground(x, z);
  const part = (color, u, h, v, w, tall, depth) => b.add('ball', color, x + size * u,
    y + size * h, z + size * v, w * size, tall * size, depth * size);
  part(0x258474, 0, .35, 0, .62, .39, .73);
  part(0xffcf62, 0, .23, 0, .65, .13, .77);
  part(0xa5d266, 0, .36, .77, .28, .23, .32);
  for (const side of [-1, 1]) {
    part(0x1b4341, .16 * side, .41, 1, .044, .061, .047);
    for (const end of [-1, 1]) part(0x88b957, .45 * side, .12, .43 * end, .16, .15, .21);
  }
  flower(b, x, y + size * .72, z, size * .44, 0xff8295, 10);
}

export function rabbit(b, x, z, size, color) {
  const y = ground(x, z);
  const piece = (c, u, h, v, w, tall, d, tilt = 0) =>
    b.add('ball', c, x + u * size, y + h * size, z + v * size,
      w * size, tall * size, d * size, [0, 0, tilt]);
  piece(color, 0, .33, 0, .35, .34, .43);
  piece(color, 0, .65, .23, .35, .31, .32);
  piece(0xfff7db, 0, .39, -.38, .18, .18, .18);
  piece(0xff8090, 0, .61, .56, .053, .038, .033);
  for (const s of [-1, 1]) {
    piece(0x293440, .14 * s, .69, .51, .043, .063, .042);
    piece(0x82c758, .19 * s, 1.1, .24, .115, .36, .098, -.24 * s);
    piece(0xffefc8, .19 * s, 1.1, .29, .06, .27, .068, -.24 * s);
    piece(color, .2 * s, .1, .22, .14, .11, .19);
  }
}

export function winged(assets, elf, color) {
  const root = new T.Group(), wings = [], limbs = [];
  const accents = [];
  function material(c, bright) {
    const style = bright ? 'glow' : 'solid';
    const id = `${style}-${c}`;
    if (!assets.materials[id]) {
      const mat = assets.materials[id] = assets.materials[style].clone();
      mat.color.set(c).multiplyScalar(bright ? 1.12 : 1);
    }
    return assets.materials[id];
  }
  function part(c, x, y, z, w, h, d, bright = false) {
    const mesh = new T.Mesh(assets.shapes.ball, material(c, bright));
    if (elf && (bright || c === 0x438c58 || c === 0x93ef70 || c === 0x426d55)) accents.push({ mesh, c, bright });
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  part(color, 0, 0, 0, .17, .26, .15, true);
  if (elf) {
    part(0xffdda3, 0, .29, 0, .24, .215, .22);
    part(0x438c58, 0, .39, -.055, .265, .19, .24);
    for (const s of [-1, 1]) {
      part(0x153441, s * .09, .29, .203, .027, .043, .022);
      part(0xffdb9c, s * .24, .29, 0, .14, .058, .054).rotation.z = .43 * s;
      part(0x93ef70, s * .09, .6, 0, .07, .18, .046).rotation.z = -.59 * s;
      const hip = new T.Group(), shoulder = new T.Group();
      hip.position.set(s * .08, -.12, 0);
      shoulder.position.set(s * .16, .13, 0);
      hip.add(part(0x426d55, 0, -.11, 0, .055, .14, .055));
      shoulder.add(part(0xffd8a0, 0, -.12, 0, .05, .15, .052));
      root.add(hip, shoulder);
      limbs.push({ hip, shoulder, s });
    }
  }
  for (const s of [-1, 1]) {
    const wing = new T.Group();
    wing.name = 'wing';
    if (elf) wing.position.set(s * .055, .045, -.135);
    root.add(wing);
    for (const v of [-1, 1]) {
      const mesh = part(v === 1 ? color : 0xffdf91, s * .28, v * .16, elf ? 0 : -.12, .17, .35, .042, true);
      mesh.rotation.z = -v * s * .91;
      wing.add(mesh);
    }
    wings.push(wing);
  }
  let zone = 'forest';
  function adapt(x, z) {
    const next = biome(x, z);
    if (zone === next) return;
    zone = next;
    const palette = zone === 'valley' ? [0xff9ac3, 0x53b580, 0xb1ffb9]
      : zone === 'wetland' ? [0x51ddff, 0x197caa, 0xafffff] : [0xe0ff45, 0x91aa24, 0xffce42];
    for (const { mesh, c, bright } of accents) {
      const tint = c === 0xffdf91 ? palette[2] : bright || c === 0x93ef70 ? palette[0] : palette[1];
      mesh.material = material(zone === 'forest' ? c : tint, bright);
    }
  }
  return { root, adapt, flap(t, stride = 0, walking = false, seated = false, riding = false, straddling = false, reclining = false) {
    // Elves face +Z, so the left wing needs negative yaw to sweep behind the back.
    const sweep = elf ? -.56 - .42 * Math.sin(t * 9) : .43 + .54 * Math.sin(t * 18);
    wings[0].rotation.y = reclining ? -1.35 : walking ? -1.24 : sweep;
    wings[1].rotation.y = -wings[0].rotation.y;
    for (const { hip, shoulder, s } of limbs) {
      hip.rotation.x = reclining ? 0 : seated ? -1.3 : straddling ? -.24 : stride * s;
      hip.rotation.z = reclining ? s * .08 : straddling ? s * .28 : 0;
      shoulder.rotation.x = reclining ? 0 : riding ? -1.65 : seated ? -.58 : -stride * s;
      shoulder.rotation.z = s * (reclining ? .24 : riding ? .32 : walking ? .12 : .78);
    }
  } };
}

export function swarm(b, x, y, z, count, elf = false, zone = null) {
  const rand = random(x * 57 + z);
  for (let i = 0; i < count; i++) {
    const { root, flap, adapt } = winged(b.assets, elf, elf ? 0x79ffbf : i % 2 ? 0xff7fb7 : 0x77deff);
    if (elf) adapt(x, z);
    const a = rand() * 6.28, r = 1 + rand() * 3, h = y + rand() * 1.6;
    root.scale.setScalar(elf ? 1.12 : .32);
    if (elf) {
      root.userData.elf = elfProfile(x, z, i, zone);
      root.userData.talkUntil = 0;
      b.elves?.push(root);
    }
    b.root.add(root);
    b.animations.push((time, camera, player) => {
      root.visible = Math.hypot(camera.x - x, camera.z - z) < 34;
      if (!root.visible) return;
      if (elf && player && root.userData.talkUntil > time) {
        root.position.y = h + Math.sin(time * 4 + a) * .12;
        root.rotation.y = Math.atan2(player.x - root.position.x, player.z - root.position.z);
        flap(time + a);
        return;
      }
      const t = time * .5 + a;
      root.position.set(x + Math.sin(t) * r, h + Math.sin(t * 3) * .33, z + Math.cos(t) * r);
      root.rotation.y = t + Math.PI / 2;
      flap(time + a);
    });
  }
}
