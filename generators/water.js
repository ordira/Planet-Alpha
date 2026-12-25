import * as T from 'three';
import { SIZE } from '../world/geography.js';
import { fern, flower } from './botany.js';

function waterMaterial(assets, fragment) {
  return new T.ShaderMaterial({
    uniforms: { time: assets.time, night: assets.night },
    vertexShader: `
      varying vec2 v;
      varying vec3 world;
      void main(){
        v=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      varying vec3 world;
      uniform float time, night;
      void main(){
        ${fragment}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, side: T.DoubleSide, depthWrite: false
  });
}

export function river(batch, cx, cz) {
  const { materials, shapes } = batch.assets;
  shapes.water ??= new T.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
  materials.water ??= waterMaterial(batch.assets, `
    vec2 p=world.xz;
    float a=sin(5.*p.x+sin(2.6*p.y-time)+time*.8);
    float r=sin(p.y*9.-time*2.6+a+.7*sin(p.x*3.))+.48*a;
    vec3 n=normalize(vec3(.12*a,1.,.12*r));
    vec3 eye=normalize(cameraPosition-world);
    float f=pow(1.-max(dot(eye,n),0.),3.);
    vec3 c=mix(vec3(.018,.46,.52),vec3(.53,.94,.98),f+.12*r);
    c+=smoothstep(1.29,1.47,r)*.65;
    c+=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.4,.5,-.7)))),60.);
    gl_FragColor=vec4(c*mix(1.,.24,night),.78+.2*f);`);
  const mesh = new T.Mesh(shapes.water, materials.water);
  mesh.name = 'river-surface';
  mesh.position.set(cx, 0, cz);
  mesh.renderOrder = -1;
  batch.root.add(mesh);
}

export function waterfall(batch, { x, z, height, width, drift = 0, run = 2 }) {
  batch.sounds.push({ type: 'water', radius: 14, distance(p) {
    const y = T.MathUtils.clamp(p.y, 0, height);
    const t = Math.sqrt(1 - y / height);
    return Math.hypot(p.x - x - drift * t, p.y - y, p.z - z - run * t);
  } });
  const { materials } = batch.assets;
  materials.fall ??= waterMaterial(batch.assets, `
    float thread=sin(67.*v.x+sin(15.*v.y+time*3.));
    float foam=sin(23.*v.y+time*7.+thread+v.x*23.);
    vec3 c=mix(vec3(.09,.68,.81),vec3(.92,1.,1.),.44+.28*thread+.2*foam);
    gl_FragColor=vec4(c*(1.-night*.54),.72+.18*foam);`);
  const geo = new T.PlaneGeometry(width, height, 32, 24);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = 1 - uv.getY(i);
    p.setXYZ(i, p.getX(i) + drift * Math.sqrt(t), height * (1 - t),
      run * Math.sqrt(t) + .08 * Math.sin(uv.getX(i) * 32));
  }
  const mesh = new T.Mesh(geo, materials.fall);
  mesh.name = 'waterfall';
  mesh.position.set(x, 0, z);
  batch.root.add(mesh);
  batch.releases.push(() => geo.dispose());
  for (let i = 0; i < 35; ++i) {
    batch.add('ball', 0xc8ffff, x + drift + (i / 34 - .5) * width, .04,
      z + run + Math.sin(i) * .34, .32, .09 + .14 * Math.cos(i) ** 2, .35, undefined, 'glow');
  }
  const spray = new T.InstancedMesh(batch.assets.shapes.bud, batch.assets.materials.glow, 65);
  spray.position.set(x + drift, 0, z + run);
  const particle = new T.Object3D();
  batch.root.add(spray);
  batch.animations.push(time => {
    for (let i = 0; i < spray.count; i++) {
      const t = (time * 1.2 + i * .618) % 1;
      particle.position.set(width * .54 * Math.sin(i * 5), (3 + Math.sin(i)) * t * (1 - t), t * Math.cos(i * 7));
      particle.scale.setScalar(.067 * (1 - t));
      particle.updateMatrix();
      spray.setMatrixAt(i, particle.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  });
  batch.releases.push(() => spray.dispose());
}

export function mountainSpring(b, fall, bloom) {
  const { x, z, height, width, run } = fall;
  const lip = height - .3;
  for (let i = -3; i <= 3; i++) {
    const edge = Math.abs(i);
    const px = x + i * width * .52;
    const pz = z - 1.75 + (edge > 1 ? (edge - 1) * 1.45 : 0);
    const h = lip * [1, 1.04, .83, .48][edge];
    const radius = width * .58;
    b.add('stone', i % 2 ? 0x557779 : 0x426366, px, h * .44, pz, radius, h * .62 + .38, 1.88,
      [0, i * .17, 0]);
    b.add('crown', 0x66994e, px, h, pz, radius * .94, .38, 1.45);
    b.shapes.push({ x: px, z: pz, radius, extent: radius, base: -1, top: h + .35 });
    if (edge) {
      fern(b, px, h + .15, pz + .52, .88);
      flower(b, px, h + .6, pz + .6, .49, bloom, 8);
    }
  }
  b.add('platform', 0x577f77, x, height - .46, z - .91, width * .86, .74, 1.28);
  b.add('platform', 0x50d5da, x, height - .05, z - .88, width * .7, .12, 1.02, undefined, 'glow');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const px = x + side * (width * .6 + .32 * i), pz = z + run * (.21 + i * .19);
      const h = height * (.46 - .1 * i);
      b.add('stone', i % 2 ? 0x72928a : 0x486a6c, px, h * .28, pz, 1.08, h * .8, 1.15);
      fern(b, px, h, pz, .64);
    }
  }
  waterfall(b, fall);
}
