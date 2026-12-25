import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { InstanceManager } from '../engine/InstanceManager.js';
import { lines, stations, trunkRadius } from '../world/lightways.js';
import { tau } from '../world/geography.js';
import { buildFlowerCart } from './flowerRail.js';

function currents(assets, player, trunk) {
  const tubes = [];
  for (const route of lines) {
    if (Boolean(route.trunk) !== trunk) continue;
    for (const { curve, length, direction } of route.legs) {
      if (trunk && direction < 0) continue;
      const tube = new T.TubeGeometry(curve, Math.ceil(length * (trunk ? .8 : 2)),
        trunk ? trunkRadius : route.loop ? .11 : .18, trunk ? 20 : 8);
      const color = new T.Color(route.color), uv = tube.attributes.uv;
      const colors = new T.Float32BufferAttribute(new Float32Array(uv.count * 3), 3);
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, uv.getX(i) * length);
        if (trunk) {
          const end = Math.min(uv.getX(i), length - uv.getX(i));
          const taper = .94 * (1 - T.MathUtils.smoothstep(end, 0, 8));
          const { position, normal } = tube.attributes;
          position.setXYZ(i, position.getX(i) - taper * normal.getX(i),
            position.getY(i) - taper * normal.getY(i), position.getZ(i) - taper * normal.getZ(i));
        }
        colors.setXYZ(i, color.r, color.g, color.b);
      }
      tube.setAttribute('color', colors);
      tubes.push(tube);
    }
  }
  const geometry = mergeGeometries(tubes);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, vertexColors: true,
    side: trunk ? T.DoubleSide : T.FrontSide,
    defines: trunk ? { TRUNK: 1 } : {},
    uniforms: { time: assets.time, night: assets.night, player: { value: player } },
    vertexShader: `
      uniform vec3 player;
      varying vec3 tint;
      varying vec2 flow;
      varying float proximity, facing, fade;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        tint = color;
        flow = uv;
        facing = abs(dot(normalMatrix * normal, normalize(eye.xyz)));
        proximity = 1. - smoothstep(1., 12., distance(player, position));
        fade = (1. - smoothstep(35., 85., length(eye.xyz))) * smoothstep(.2, 1.2, length(eye.xyz));
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float time, night;
      varying vec3 tint;
      varying vec2 flow;
      varying float proximity, facing, fade;
      void main() {
        float x = flow.x - time * 3.2;
        float spark = pow(.5 + .5 * cos(x * 2.4), 25.);
        float thread = pow(.5 + .5 * cos(flow.y * 18.84956 + x), 10.);
        float core = smoothstep(.78, .99, facing);
        vec3 light = tint * (1.2 + night + proximity + thread) + vec3(spark + .24 * core);
        float opacity = .12 + .27 * core + .2 * thread + .45 * spark + .13 * proximity + .12 * night;
        #ifdef TRUNK
          float hoop = pow(.5 + .5 * cos(flow.x * 1.05), 80.);
          float ribs = pow(.5 + .5 * cos(flow.y * 50.2655), 32.);
          float pulse = pow(.5 + .5 * cos(flow.x * .55 - time * 4.), 12.);
          opacity = .035 + .09 * (1. - facing) + .36 * hoop + .25 * ribs + .17 * pulse;
          light = tint * (1.5 + night + pulse) + vec3(.42 * hoop + .22 * ribs);
        #endif
        gl_FragColor = vec4(light, fade * min(1., opacity));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = trunk ? 'intercity-tubes' : 'local-currents';
  return mesh;
}

export function buildLightways(world) {
  const { scene, assets, movement } = world;
  const updateCart = buildFlowerCart(world);
  const batch = new InstanceManager(assets, false);
  const flat = [Math.PI / 2, 0, 0];
  const gates = stations.filter(station => station.kind !== 'cart').map(station => {
    const { position: { x, y, z }, halo, color, kind } = station;
    const r = kind === 'hub' ? 1.18 : kind === 'local' ? .72 : .94;
    batch.add('platform', 0x225c65, x, y - .065, z, r, .13, r);
    batch.add('ring', color, x, y, z, r, r, .68, flat, 'glow');
    batch.add('ring', 0xffe5ab, x, y + .01, z, r * .72, r * .72, .42, flat, 'gold');
    batch.shapes.push({ x, z, extent: r, surface: (u, v) => Math.hypot(u, v) <= r ? y : -Infinity });
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      batch.add('leaf', color, x, y + .02, z, .21 * r, .68 * r, .15, [1.53, a, 0], 'glow');
      batch.add('bud', 0xfff1b4, x + r * Math.sin(a), y + .07, z + r * Math.cos(a), .07, .13, .07, flat, 'glow');
    }
    const gate = new T.Group();
    gate.position.copy(halo);
    batch.part(gate, 'ring', color, 0, 0, 0, .73, .73, .73, 'glow');
    batch.part(gate, 'ring', 0xffdea3, 0, 0, 0, .56, .56, .46, 'gold').rotation.x = .48;
    const gem = batch.part(gate, 'bud', color, 0, 0, 0, .19, .38, .19, 'glow');
    batch.root.add(gate);
    return { gate, gem, station, r };
  });
  batch.mount(world);
  scene.add(batch.root, currents(assets, movement.position, false), currents(assets, movement.position, true));
  return time => {
    updateCart();
    assets.rideDistance.value = movement.ride ? movement.distance : 0;
    for (const { gate, gem, station, r } of gates) {
      const d = movement.position.distanceTo(station.position);
      gate.visible = d < 55;
      if (!gate.visible) continue;
      gate.quaternion.copy(world.camera.quaternion);
      gate.scale.setScalar(r * (.76 + .3 * (1 - T.MathUtils.smoothstep(d, 1, 6))));
      gem.rotation.y = time * 1.6;
      gem.position.y = .09 * Math.sin(time * 2);
    }
  };
}
