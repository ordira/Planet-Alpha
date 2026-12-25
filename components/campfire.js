import { Color, InstancedMesh, Object3D, PointLight, Sphere, Vector3 } from 'three';
import { tau } from '../world/land.js';

export const fireRadius = 1.54;

export function campfire(b, { x, y, z }) {
  b.add('platform', 0x48332b, x, y + .025, z, 1.18, .1, 1.18);
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10;
    b.add('stone', i % 2 ? 0x78675b : 0x998373, x + 1.14 * Math.cos(a), y + .14,
      z + 1.14 * Math.sin(a), .4, .32, .4, [0, a, 0]);
  }
  for (const side of [-1, 1]) {
    b.add('bough', 0x593327, x, y + .32, z, .2, 1.86, .2, [0, side * .8, Math.PI / 2]);
  }

  const flames = 13, sparks = 18;
  const fire = new InstancedMesh(b.assets.shapes.drop, b.assets.materials.glow, flames + sparks);
  fire.position.set(x, y, z);
  fire.boundingSphere = new Sphere(new Vector3(0, 1.7, 0), 2.3);
  const light = new PointLight(0xff802b, 12, 6);
  light.position.set(x, y + 1.25, z);
  b.root.add(fire, light);
  b.releases.push(() => fire.dispose());
  const part = new Object3D();
  for (let i = 0; i < fire.count; i++) {
    const color = i < 5 ? 0xffd34b : i < flames && i % 2 ? 0xff4210 : 0xff8714;
    fire.setColorAt(i, new Color(color));
  }
  function flicker(time) {
    const t = time + x + z;
    const sway = .11 * Math.sin(4 * t) + .05 * Math.sin(11 * t);
    light.intensity = 14 + 2.4 * Math.sin(8 * t) + 1.6 * Math.sin(17 * t);
    for (let i = 0; i < flames; i++) {
      const a = i * 2.4, r = i === 0 ? 0 : i < 5 ? .32 : .62;
      const pulse = .19 * Math.sin(10 * t + a) + .14 * Math.sin(17 * t - a * 2);
      const width = .42 - .31 * r - .11 * pulse;
      part.position.set(r * Math.cos(a), .4, r * Math.sin(a));
      part.scale.set(width, 1.7 - 1.36 * r + pulse, width);
      part.rotation.set(.16 * Math.sin(7 * t + a), 0, sway + .19 * Math.cos(9 * t - a));
      part.updateMatrix();
      fire.setMatrixAt(i, part.matrix);
    }
    for (let i = 0; i < sparks; i++) {
      const a = i * 2.4, age = time * (.56 + .09 * (i % 5)) + i * .618;
      const u = age - Math.floor(age), size = .04 * Math.sin(Math.PI * u);
      part.position.set(.58 * Math.cos(a) + u * (.45 + .3 * Math.sin(4 * t + a)),
        .72 + u * (2 + .32 * (i % 4)), .58 * Math.sin(a) + .23 * Math.cos(5 * t + a));
      part.scale.set(size, size * 2.8, size);
      part.rotation.set(0, 0, -.3 + sway);
      part.updateMatrix();
      fire.setMatrixAt(flames + i, part.matrix);
    }
    fire.instanceMatrix.needsUpdate = true;
  }
  flicker(0);
  b.animations.push(flicker);
  b.shapes.push({ x, z, radius: 1.3, extent: fireRadius, base: y - .3, top: y + 1.8 });
  b.sounds.push({ type: 'fire', radius: 12, distance: p => Math.hypot(p.x - x, p.y - y - .8, p.z - z) });
}
