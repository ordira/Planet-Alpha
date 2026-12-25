import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tau } from '../world/geography.js';
import { surfaces } from './textures.js';

function profile(points, segments = 32) {
  return new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), segments);
}

function blade(across = 2, along = 5) {
  const g = new T.PlaneGeometry(2, 1, across, along);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), t = p.getY(i) + .5;
    p.setXYZ(i, u * Math.sin(t * Math.PI) ** .7, t, .22 * t * t + .1 * Math.abs(u));
  }
  g.computeVertexNormals();
  return g;
}

function tuft() {
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const g = new T.PlaneGeometry(.13, 1);
    g.attributes.position.setX(0, 0);
    g.attributes.position.setX(1, 0);
    g.translate(0, .5, .08).rotateX(.18 + i * .12).rotateY(i * 2.4);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

export class AssetManager {
  async loadModel(url) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { scene } = await new GLTFLoader().loadAsync(url);
    return scene;
  }

  time = { value: 0 };
  night = { value: 0 };
  windAmplitude = .16;
  rideDistance = { value: 0 };
  shapes = {
    ball: new T.SphereGeometry(1, 12, 8),
    bud: new T.IcosahedronGeometry(1, 0),
    stone: new T.DodecahedronGeometry(1, 0),
    crown: new T.IcosahedronGeometry(1, 1),
    post: new T.CylinderGeometry(1, 1, 1, 9),
    bough: new T.CylinderGeometry(.68, 1, 1, 9),
    box: new T.BoxGeometry(),
    ring: new T.TorusGeometry(1, .048, 6, 36),
    sheet: new T.PlaneGeometry(2, 2),
    platform: new T.CylinderGeometry(1, 1, 1, 48),
    hex: new T.CylinderGeometry(1, 1, 1, 6, 1, false, Math.PI / 6),
    hexRoof: new T.CylinderGeometry(.3, 1, 1, 6, 1, false, Math.PI / 6),
    leaf: blade(),
    floret: blade(1, 3),
    grass: tuft(),
    dome: new T.SphereGeometry(1, 32, 16, 0, tau, 0, Math.PI / 2),
    outlineDome: new T.SphereGeometry(1, 10, 4, 0, tau, 0, Math.PI / 2),
    outlineDrop: profile([[1, 0], [.9, .28], [.33, .73], [0, 1]], 10),
    outlineRoof: profile([[1, 0], [.58, .36], [0, 1]], 10),
    outlineCap: profile([[.2, 0], [1, .16], [.76, .62], [0, 1]], 10),
    drop: profile([[1, 0], [.98, .12], [.88, .3], [.72, .46], [.44, .63], [.22, .79], [.06, .94], [0, 1]]),
    roof: profile([[0, 0], [1, 0], [.99, .07], [.74, .23], [.52, .43], [.23, .85], [0, 1]]),
    cap: profile([[.18, 0], [.96, .07], [1.02, .16], [.94, .36], [.76, .62], [.46, .86], [.18, .97], [0, 1]])
  };
  materials = {
    solid: new T.MeshStandardMaterial({ roughness: .83 }),
    gold: new T.MeshStandardMaterial({ metalness: .36, roughness: .38 }),
    glow: new T.MeshBasicMaterial({ color: new T.Color(2, 2, 2) }),
    glass: new T.MeshStandardMaterial({
      roughness: .16, transparent: true, opacity: .56, depthWrite: false,
      emissive: 0x13684c, side: T.DoubleSide
    }),
    crystal: new T.MeshStandardMaterial({
      color: 0xcdedff, emissive: 0x93eaff, emissiveIntensity: .12, roughness: .1,
      transparent: true, opacity: .84, depthWrite: false, flatShading: true
    }),
    skylight: new T.MeshStandardMaterial({
      roughness: .24, transparent: true, opacity: .74, depthWrite: false,
      emissive: 0x0e1439, side: T.DoubleSide
    }),
    wind: new T.MeshLambertMaterial({ side: T.DoubleSide }),
    earth: new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  };

  constructor() {
    const { bark, turf, shade, foliage } = surfaces();
    this.materials.earth.map = turf;
    this.materials.bark = new T.MeshStandardMaterial({ map: bark, roughness: .86 });
    this.materials.turf = new T.MeshStandardMaterial({ map: turf });
    this.materials.shade = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false });
    this.materials.foliage = new T.MeshLambertMaterial({ map: foliage, alphaTest: .42, side: T.DoubleSide });
    this.materials.canopy = this.materials.solid.clone();
    this.materials.petal = this.materials.wind;
    // A freely orbiting camera can look through leaves outside the cleared corridor.
    const clearView = shader => {
      shader.uniforms.rideDistance = this.rideDistance;
      shader.fragmentShader = 'uniform float rideDistance;\n' + shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        if (rideDistance > 0. && vViewPosition.z < rideDistance + 1. &&
            length(vViewPosition.xy) < 1.6 + .08 * vViewPosition.z) discard;
      `);
    };
    this.materials.canopy.onBeforeCompile = clearView;
    this.materials.foliage.onBeforeCompile = clearView;
    this.materials.wind.onBeforeCompile = shader => {
      clearView(shader);
      shader.uniforms.time = this.time;
      shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = dot(instanceMatrix[3].xz, vec2(.54,.32));
        transformed.x += ${this.windAmplitude} * position.y * sin(phase + time*1.5);
      `);
    };
  }
}
