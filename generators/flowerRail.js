import { InstanceManager } from '../engine/InstanceManager.js';
import { flowerRail, flowerStops, onRing } from '../world/flowerRail.js';
import { bank, tau, trackRadius, valleyCenter, valleyDistance } from '../world/land.js';
import { leafCanopy } from '../components/exterior.js';
import { flower } from './botany.js';

const brass = 0xe7a957, pink = 0xff769c, mint = 0x53c398;

export function crystalTrack(b) {
  b.shapes.push({
    x: valleyCenter[0], z: valleyCenter[2], extent: trackRadius + 1,
    surface: (dx, dz) => Math.abs(Math.hypot(dx, dz) - trackRadius) <= 1 ? 1 : -Infinity
  });
  for (const { curve, length } of flowerRail.legs) {
    const count = Math.ceil(length / .55);
    function edge(i, side) {
      const t = i / count, tangent = curve.getTangentAt(t), p = curve.getPointAt(t);
      p.x += tangent.z * .54 * side;
      p.z -= tangent.x * .54 * side;
      p.y = 1.12;
      return p;
    }
    for (let i = 0; i < count; i++) {
      for (const side of [-1, 1]) {
        b.beam(edge(i, side), edge(i + 1, side), .078, 0xb4eeff, 'post', 'crystal');
      }
      const tie = curve.getPointAt(i / count), tangent = curve.getTangentAt(i / count);
      if (bank(tie.x, tie.z) < 2.4) {
        b.add('box', 0x995938, tie.x, .88, tie.z, 2, .24, .6, [0, Math.atan2(tangent.x, tangent.z), 0]);
        if (i % 5 === 0) b.add('post', 0x78583b, tie.x, -.24, tie.z, .25, 2.1, .25);
      }
      b.add('box', i % 3 ? 0xc2a5ff : 0xffb8e1, tie.x, 1.045, tie.z, 1.55, .09, .16,
        [0, Math.atan2(tangent.x, tangent.z), 0], 'crystal');
    }
  }
  for (const { angle, color, position: { x, y, z } } of flowerStops) {
    b.add('hex', 0xffdfad, x, y - .06, z, 1.45, .12, 1.25, [0, angle, 0]);
    b.shapes.push({ x, z, extent: 1.2, surface: (u, v) => Math.hypot(u, v) <= 1.1 ? y : -Infinity });
    const canopy = onRing(angle, 25, 3.95);
    leafCanopy(b, ...canopy, 2.15, color);
    for (const side of [-1, 1]) {
      const post = onRing(angle + side * .061, 25, 2.27);
      b.add('post', 0x40815c, ...post, .08, 2.54, .08);
      b.add('bud', color, post.x, 3.37, post.z, .2, .36, .2, undefined, 'glow');
    }
    flower(b, x, y + .04, z, .63, color, 9);
  }
  b.animations.push(() => {
    b.assets.materials.crystal.emissiveIntensity = .11 + .52 * b.assets.night.value;
  });
}

export function buildFlowerCart({ assets, movement, scene }) {
  const car = new InstanceManager(assets, true);
  const wheels = [];
  car.root.name = 'flower-cart';
  car.add('box', mint, 0, -.36, 0, 1.32, .2, 1.95);
  car.add('box', brass, 0, -.25, 0, 1.42, .07, 2.02, undefined, 'gold');
  car.add('box', pink, 0, -.12, 0, 1.05, .24, .7);
  car.add('box', 0xa03364, 0, .04, -.34, 1.1, .37, .16);
  for (const side of [-1, 1]) {
    car.add('box', mint, side * .66, -.06, 0, .1, .35, 1.88);
    car.add('post', brass, side * .66, .15, 0, .045, 1.9, .045, [Math.PI / 2, 0, 0], 'gold');
    for (let i = -2; i <= 2; i++) {
      car.add('ball', i % 2 ? 0xffb0ce : pink, side * .71, .07, i * .36, .09, .28, .2, [.35 * i, 0, 0]);
    }
    for (const end of [-1, 1]) {
      const wheel = car.part(car.root, 'post', 0x325962, side * .54, -.43, end * .64, .22, .15, .22);
      wheel.rotation.z = Math.PI / 2;
      car.part(wheel, 'box', brass, 0, -side * .54, 0, .32, .15, 1.84, 'gold');
      car.part(wheel, 'box', brass, 0, -side * .54, 0, 1.84, .15, .32, 'gold');
      wheels.push(wheel);
    }
    car.add('ball', pink, 0, -.09, side * .92, .71, .27, .17);
    car.add('bud', 0xffebad, 0, -.06, side * 1.08, .14, .14, .14, undefined, 'glow');
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      car.add('ball', 0xffe1ef, .23 * Math.cos(a), -.06 + .23 * Math.sin(a), side * 1.06,
        .14, .09, .05, [0, 0, a]);
    }
  }
  car.finish();
  scene.add(car.root);
  let parked = flowerStops[0];
  return () => {
    const { position, ride, avatar } = movement;
    car.root.visible = valleyDistance(position.x, position.z) < 52;
    if (!car.root.visible) return;
    if (ride?.route.cart) {
      const leg = ride.legs[0];
      parked = ride.landing ? leg.to : leg.from;
      if (!ride.approach && !ride.landing) {
        const distance = car.root.position.distanceTo(position);
        for (const wheel of wheels) wheel.rotation.x += distance / .22;
        car.root.position.copy(position);
        car.root.rotation.y = avatar.root.rotation.y;
        return;
      }
    } else {
      const nearby = movement.nearbyStation();
      if (nearby?.kind === 'cart') parked = nearby;
    }
    car.root.position.copy(parked.seat);
    car.root.rotation.y = Math.PI / 2 + parked.angle;
  };
}
