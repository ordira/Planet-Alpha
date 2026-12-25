import * as T from 'three';
import { random, tau } from '../world/geography.js';

const palettes = {
  day: [0xbcebdc, 0x479ce2, 0xffe5ac, 2.35, 1.85, 0],
  dusk: [0xffc59c, 0x6756bb, 0xffa065, 1.95, 1.23, .38],
  night: [0x294662, 0x0b1235, 0xadcaff, .68, .52, 1]
};

export function localTimeMode(date = new Date()) {
  const hours = date.getHours() + date.getMinutes() / 60;
  if (hours >= 7 && hours < 17) return 'day';
  if ((hours >= 5.5 && hours < 7) || (hours >= 17 && hours < 19.5)) return 'dusk';
  return 'night';
}

export class LightingManager {
  auto = true;
  sun = new T.DirectionalLight();
  ambient = new T.HemisphereLight(0xe5f8ff, 0xb1b78f);
  lamp = new T.PointLight(0xffaf4e, 0, 10);
  skyTop = new T.Color();
  #clockCheck = 0;

  constructor(scene, assets, now = () => new Date()) {
    this.assets = assets;
    this.now = now;
    this.mode = localTimeMode(this.now());
    const sun = this.sun;
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -43, right: 43, top: 43, bottom: -43, far: 160 });
    sun.shadow.mapSize.setScalar(2048);
    sun.shadow.normalBias = .055;
    sun.shadow.bias = -.0003;
    scene.add(sun, sun.target, this.ambient, this.lamp);
    scene.fog = new T.FogExp2(0xbcebdc, .011);
    this.haze = scene.fog.color;
    this.sky = new T.Mesh(new T.SphereGeometry(185, 48, 32), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { topColor: { value: this.skyTop }, haze: { value: this.haze }, night: assets.night },
      vertexShader: `
        varying vec3 ray;
        void main(){
          ray=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 ray;
        uniform vec3 haze,topColor;
        uniform float night;
        void main(){
          vec3 d=normalize(ray);
          vec3 c=mix(haze,topColor,smoothstep(.0,.7,d.y));
          float sun=max(0.,dot(d,normalize(vec3(-.47,.38,-1.))));
          c+=vec3(1.,.76,.39)*(pow(sun,19.)*.6+pow(sun,405.)+smoothstep(.998,.999,sun))*(1.-night);
          vec3 p=d*190.;
          float star=fract(sin(dot(floor(p),vec3(53.1,91.3,84.2)))*29103.);
          c+=night*step(.979,star)*(1.-smoothstep(.02,.28,length(fract(p)-.5)));
          float moon=distance(d,normalize(vec3(-.4,.33,-1.)));
          c+=night*vec3(.8,1.,1.)*(1.-smoothstep(.067,.069,moon)+.42*exp(-moon*9.));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    this.sky.renderOrder = -10;
    scene.add(this.sky);
    const planet = new T.Group();
    planet.position.set(58, 47, -114);
    planet.rotation.z = .36;
    const sphere = new T.Mesh(new T.SphereGeometry(15, 48, 24), new T.MeshStandardMaterial({
      color: 0xd2aeef, emissive: 0x634c92, fog: false
    }));
    const rings = new T.Mesh(new T.RingGeometry(19, 30, 96),
      new T.MeshBasicMaterial({ color: 0xffdfbe, fog: false, side: T.DoubleSide, transparent: true, opacity: .64 }));
    rings.rotation.x = 1.64;
    planet.add(sphere, rings);
    this.sky.add(planet);
    const rand = random(259);
    const dust = new T.BufferGeometry();
    const points = [];
    for (let i = 0; i < 1100; i++) {
      points.push(rand() * 74 - 37, rand() ** 2 * 30, rand() * 74 - 37);
    }
    dust.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    this.pollen = new T.Points(dust, new T.PointsMaterial({
      size: .073, color: new T.Color(3, 2.5, .7), transparent: true, depthWrite: false, blending: T.AdditiveBlending
    }));
    scene.add(this.pollen);
    this.update(Infinity, new T.Vector3(), new T.Vector3());
  }

  setMode(mode) {
    this.auto = false;
    this.mode = mode;
  }

  syncLocalTime() {
    if (!this.auto) return false;
    const next = localTimeMode(this.now());
    if (next === this.mode) return false;
    this.mode = next;
    return true;
  }

  update(dt, position, camera) {
    if (this.auto && Number.isFinite(dt)) {
      this.#clockCheck += dt;
      if (this.#clockCheck >= 15) {
        this.#clockCheck = 0;
        this.syncLocalTime();
      }
    }
    const [fog, sky, light, key, fill, night] = palettes[this.mode];
    const t = Number.isFinite(dt) ? 1 - Math.exp(-dt * 5) : 1;
    this.sky.position.copy(camera);
    this.haze.lerp(new T.Color(fog), t);
    this.skyTop.lerp(new T.Color(sky), t);
    this.sun.color.lerp(new T.Color(light), t);
    this.sun.intensity = T.MathUtils.lerp(this.sun.intensity, key, t);
    this.ambient.intensity = T.MathUtils.lerp(this.ambient.intensity, fill, t);
    this.sun.target.position.copy(position);
    this.sun.position.set(position.x - 35, position.y + 61, position.z + 27);
    const dark = this.assets.night;
    dark.value = T.MathUtils.lerp(dark.value, night, t);
    this.lamp.position.copy(position);
    this.lamp.position.y += 2;
    this.lamp.intensity = dark.value * 17;
    this.assets.materials.glow.color.setScalar(1.72 + dark.value * 1.6);
    this.pollen.position.y = .55 + .5 * Math.sin(this.assets.time.value);
    this.pollen.rotation.y = this.assets.time.value * .003 % tau;
  }
}
