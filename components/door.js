import { Group } from 'three';
import { touchesBox } from '../engine/CollisionManager.js';

export function doorway(b, { name = 'Tree House', pos, yaw, front, half, sill, lintel, openAngle, state }) {
  const height = lintel - sill;
  const center = pos(0, sill, front);
  const leaves = [];
  const turn = [0, yaw, 0];
  for (const side of [-1, 1]) {
    const hinge = new Group();
    hinge.position.copy(pos(side * half, sill, front + .055));
    hinge.name = `${name}:door:${side}`;
    b.root.add(hinge);
    const u = -side * half / 2;
    b.part(hinge, 'box', 0x194446, u, height / 2, 0, half, height, .095);
    for (const h of [.12, .9]) {
      b.part(hinge, 'box', 0xc58b46, u, height * h, 0, half, .046, .118, 'gold');
    }
    b.part(hinge, 'ball', 0xf1aa43, u, height * .63, 0, half * .33, height * .195, .07, 'gold');
    b.part(hinge, 'ball', 0xffdd8d, u, height * .63, 0, half * .275, height * .162, .076, 'glow');
    b.part(hinge, 'ball', 0xffbf57, u * 1.58, height * .4, 0, .066, .066, .138, 'gold');
    b.add('post', 0xd4964a, ...pos(side * (half + .04), sill + height / 2, front),
      .093, height, .093, turn, 'gold');
    const box = { width: half, depth: .095 };
    leaves.push({ side, hinge, box, u });
  }
  b.add('box', 0xd4964a, ...pos(0, lintel, front), 2 * half + .26, .12, .2, turn, 'gold');
  b.add('bud', 0xffdb82, ...pos(0, lintel + .05, front + .115), .12, .19, .09, turn, 'glow');

  let angle = 0, obstructed = false;
  function rotate(next) {
    angle = next;
    for (const { side, hinge, box, u } of leaves) {
      const rotation = yaw + side * angle;
      hinge.rotation.y = box.yaw = rotation;
      box.x = hinge.position.x + u * Math.cos(rotation);
      box.z = hinge.position.z - u * Math.sin(rotation);
    }
  }
  rotate(state.open ? openAngle : 0);
  // Register the whole swing once; only the two thin panels move inside it.
  const blocks = (x, z, radius) => leaves.some(({ box }) => touchesBox(box, x, z, radius));
  b.shapes.push({
    x: center.x, z: center.z, extent: half * 2 + .25,
    base: center.y - .26, top: center.y + height, blocks
  });
  b.actions.push({
    position: center, radius: half + 1.48,
    available(p) {
      const dx = p.x - center.x, dz = p.z - center.z;
      return Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < half + .55
        && Math.abs(p.y - center.y) < 1.12;
    },
    get label() {
      if (obstructed) return 'Step back to clear the door';
      return `${state.open ? 'Close' : 'Open'} ${name}`;
    },
    trigger() {
      state.open = !state.open;
      obstructed = false;
    }
  });
  b.animations.push((_time, _camera, player, dt, collisions) => {
    const target = state.open ? openAngle : 0;
    if (angle === target) return;
    const previous = angle;
    rotate(previous + Math.sign(target - previous) * Math.min(Math.abs(target - previous), dt * 3.6));
    obstructed = player.y + 1.3 > center.y - .26 && player.y < center.y + height
      && blocks(player.x, player.z, .32);
    if (!obstructed) return;
    if (state.open) {
      // A walker already against the closed door needs room for the outward swing.
      const nx = Math.sin(yaw), nz = Math.cos(yaw);
      for (let d = .025; d <= .6; d += .025) {
        const x = player.x + nx * d, z = player.z + nz * d;
        if (blocks(x, z, .32)) continue;
        if (collisions.blocked(x, player.y, z)) break;
        player.x = x;
        player.z = z;
        obstructed = false;
        return;
      }
    } else {
      state.open = true;
      obstructed = false;
    }
    rotate(previous);
  });
}
