import { Group, Vector3 } from 'three';

const gold = 0xeeb66a, timber = 0x804932;

export function homeInterior(b, room) {
  const { pos, sill, turn, yaw, rx, rz, y, inside } = room;
  b.add('platform', 0x23686a, ...pos(0, sill + .01, 0), rx * .69, .02, rz * .63, turn);
  b.add('ring', gold, ...pos(0, sill + .025, 0), rx * .59, rz * .54, .28, [Math.PI / 2, yaw, 0]);
  b.add('box', timber, ...pos(0, .39, -rz * .66), rx * 1.12, .45, .55, turn);
  b.add('box', 0x5db9a7, ...pos(0, .69, -rz * .66), rx * 1.15, .16, .58, turn);
  const x = rx * .32, z = -rz * .64;
  b.add('ball', 0xffac64, ...pos(x, 1.04, z - .15 * rz), rx * .25, .4, .13, turn);
  const bench = pos(0, 0, -rz * .66);
  b.shapes.push({ x: bench.x, z: bench.z, width: rx * 1.12, depth: .55, yaw,
    base: y, top: y + .76, extent: rx });
  const benchFront = -rz * .66 + .29;
  const centerZ = (benchFront + room.front - .05) / 2;
  const center = pos(0, sill, centerZ);
  function recline(p, collisions) {
    if (!inside(p)) return null;
    for (const angle of [yaw, yaw + Math.PI / 2, yaw - Math.PI / 2]) {
      const fx = Math.sin(angle), fz = Math.cos(angle);
      const sx = Math.cos(angle), sz = -Math.sin(angle);
      let clear = true;
      for (const along of [-.68, -.34, 0, .34, .68]) {
        for (const across of [-.42, 0, .42]) {
          const px = center.x + fx * along + sx * across;
          const pz = center.z + fz * along + sz * across;
          if (!room.footprint(px - room.x, pz - room.z, -.18) || collisions.blocked(px, center.y + .08, pz, .2, .52)) {
            clear = false;
            break;
          }
        }
        if (!clear) break;
      }
      if (!clear) continue;
      const seat = new Vector3(center.x + fx * .24, center.y, center.z + fz * .24);
      const target = new Vector3(center.x, center.y + .25, center.z);
      let eye = new Vector3(center.x, center.y + 1.35, center.z);
      for (const [vx, vz] of [
        [rx * .48, centerZ + .45], [-rx * .48, centerZ + .45],
        [0, centerZ + .68],
        [rx * .48, centerZ - .25], [-rx * .48, centerZ - .25]
      ]) {
        const cand = pos(vx, sill + 1.15, vz);
        if (room.footprint(cand.x - room.x, cand.z - room.z, -.16)
            && !collisions.blocked(cand.x, cand.y - .35, cand.z, .16, .6)) {
          eye = cand;
          break;
        }
      }
      return { label: 'Lie down', returnLabel: 'Stand up', seat, yaw: angle, eye, target, recline: true };
    }
    return null;
  }
  b.shapes.push({ x: room.x, z: room.z, extent: Math.hypot(rx, rz), base: Infinity, top: -Infinity, recline });
  b.actions.push({
    label: 'Sit on window seat', returnLabel: 'Stand up', available: inside,
    position: pos(rx * .48, sill, -rz * .2), radius: 1.35,
    seat: pos(x, .76, z), yaw, eye: pos(-rx * .3, 1.68, rz * .56), target: pos(x, 1.14, z)
  });
  bookshelf(b, room, -rx * .38, -rz * .68, rx * .56);
}

export function bookshelf(b, { pos, turn, yaw, inside, state, sill }, x, z, width) {
  b.add('box', timber, ...pos(x, 1.15, z), width, .08, .44, turn);
  const spines = new Group(), pages = new Group();
  b.root.add(spines, pages);
  for (const group of [spines, pages]) {
    group.position.copy(pos(x, 1.19, z));
    group.rotation.y = yaw;
  }
  const books = [0xb34339, 0x326d73, 0x364875, 0xffb45a, 0x679855];
  books.forEach((tint, i) => {
    const h = .29 + .07 * (i % 3);
    b.part(spines, 'box', tint, (i - 2) * width * .17, h / 2, 0, width * .15, h, .24);
  });
  for (const side of [-1, 1]) {
    const page = b.part(pages, 'box', 0xffedba, side * width * .2, .23, 0, width * .39, .44, .06);
    page.rotation.y = -side * .34;
    b.part(pages, 'bud', 0xffa640, side * width * .2, .24, .05, .065, .09, .04, 'glow');
  }
  function display() {
    pages.visible = Boolean(state.bookOpen);
    spines.visible = !pages.visible;
  }
  display();
  b.actions.push({
    position: pos(x, sill, z * .31), radius: 1.35, available: inside,
    get label() { return state.bookOpen ? 'Return book to shelf' : 'Open book on shelf'; },
    trigger() {
      state.bookOpen = !state.bookOpen;
      display();
    }
  });
}

export function lighting(b, { inside, state }, { id, bulbs, light, switches, radius, on, off }) {
  const intensity = light?.intensity;
  function apply(lit) {
    bulbs.visible = lit;
    if (light) light.intensity = lit ? intensity : 0;
  }
  apply(state[id] ?? true);
  for (const position of switches) {
    b.actions.push({
      position, radius, available: inside,
      get label() { return bulbs.visible ? off : on; },
      trigger() {
        state[id] = !bulbs.visible;
        apply(state[id]);
      }
    });
  }
}

export function pendant(b, room) {
  const { eave, pos, rz, sill, role } = room;
  const civic = role && role !== 'home';
  const z = civic ? .42 : -rz * .65;
  const h = Math.min(eave - .44, 1.82);
  const lamp = pos(0, h, z);
  b.add('post', gold, ...pos(0, (eave + h) / 2, z), .025, eave - h, .025);
  const bulbs = b.part(b.root, 'ball', 0xffdb82, ...lamp, .18, .25, .18, 'glow');
  b.add('ring', gold, ...lamp, .21, .21, .32, [Math.PI / 2, 0, 0], 'gold');
  lighting(b, room, {
    id: 'pendant', bulbs, switches: [pos(0, sill, civic ? .62 : -rz * .46)], radius: Math.min(rz, 1.7),
    on: 'Turn on pendant', off: 'Turn off pendant'
  });
}

export function chair(b, room, { x, z, yaw, eye, target, label }) {
  const { pos, sill, inside } = room;
  const angle = yaw + room.yaw;
  const seat = pos(x, sill + .56, z);
  const back = pos(x - .53 * Math.sin(yaw), sill + .86, z - .53 * Math.cos(yaw));
  b.add('post', gold, ...pos(x, sill + .25, z), .35, .44, .35, undefined, 'gold');
  b.add('ball', 0x5389af, ...pos(x, sill + .45, z), .7, .16, .69);
  b.add('ball', 0x25496f, ...back, .69, .65, .24, [-.21, angle, 0]);
  b.add('ring', gold, ...pos(x, sill + .4, z), .69, .69, .75, [Math.PI / 2, 0, 0], 'gold');
  b.shapes.push({ x: seat.x, z: seat.z, radius: .58, extent: .58, base: seat.y - .56, top: seat.y + .79 });
  b.actions.push({
    label, returnLabel: 'Stand up', position: seat, radius: 2.02,
    available: inside, seat, yaw: angle, eye, target
  });
}
