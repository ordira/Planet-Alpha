import * as T from 'three';
import { bank, desert, ground, mesa, path, SIZE, trackRadius, valleyDistance, wetland } from '../world/geography.js';

export function terrain(batch, cx, cz) {
  const steps = batch.detailed ? SIZE * 2 : SIZE;
  const geo = new T.PlaneGeometry(SIZE, SIZE, steps, steps).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const colors = [];
  let hasWater = false;
  const grass = new T.Color(0xadd65a), sand = new T.Color(0xf5d79e);
  const green = new T.Color(0x347552), gravel = new T.Color(0xc8aa72);
  const c = new T.Color();
  const dune = new T.Color(0xf0b66c), rock = new T.Color(0xc45732), marsh = new T.Color(0x59af88);
  const meadow = new T.Color(0xaddf86);
  for (let i = 0; i < p.count; i++) {
    const x = cx + p.getX(i), z = cz + p.getZ(i);
    let y = ground(x, z);
    // Half-step border vertices follow the coarse neighbour's edge.
    if (Math.abs(x - cx) === SIZE / 2 && !Number.isInteger(z)) {
      y = (ground(x, z - .5) + ground(x, z + .5)) / 2;
    }
    if (Math.abs(z - cz) === SIZE / 2 && !Number.isInteger(x)) {
      y = (ground(x - .5, z) + ground(x + .5, z)) / 2;
    }
    p.setY(i, y);
    if (y < 0) hasWater = true;
    const noise = Math.sin(x * 71 + z * 93) * .1;
    c.copy(green).lerp(grass, .48 + .19 * Math.cos(x * .8) + .2 * Math.sin(z * .6 + x * .2) + noise);
    const dry = desert(x, z);
    if (dry) {
      const wall = mesa(x, z);
      c.lerp(dune, dry).lerp(rock, dry * T.MathUtils.smoothstep(wall, 0, 4));
      c.multiplyScalar(1 + .13 * Math.sin(y * 3) + noise * .6);
    }
    c.lerp(marsh, wetland(x, z) * (.65 + noise));
    const valley = valleyDistance(x, z);
    if (valley < 48) {
      c.lerp(meadow, .7 * (1 - T.MathUtils.smoothstep(valley, 32, 48)));
      c.lerp(gravel, 1 - T.MathUtils.smoothstep(Math.abs(valley - trackRadius) + noise, 1.15, 2));
    }
    c.lerp(gravel, 1 - T.MathUtils.smoothstep(path(x, z) + noise, .75, 1.5));
    c.lerp(sand, 1 - T.MathUtils.smoothstep(bank(x, z), -.5, 1.8));
    colors.push(...c.toArray());
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, batch.assets.materials.earth);
  mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  batch.root.add(mesh);
  batch.releases.push(() => geo.dispose());
  return hasWater;
}
