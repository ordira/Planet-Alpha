import * as T from 'three';
import { overlapsBuilding } from '../world/geography.js';
import { overlapsLightway } from '../world/lightways.js';

const up = new T.Vector3(0, 1, 0);
const transform = new T.Object3D();
const plantBounds = new T.Box3();

export class InstanceManager {
  batches = new Map();
  root = new T.Group();
  shapes = [];
  actions = [];
  sounds = [];
  animations = [];
  releases = [];
  buildings = [];
  elves = [];
  animals = [];

  constructor(assets, detailed, isBuilding = false) {
    this.assets = assets;
    this.detailed = detailed;
    this.isBuilding = isBuilding;
  }

  part(parent, shape, color, x, y, z, w, h, d, style = 'solid') {
    const { shapes, materials } = this.assets;
    const id = `part:${style}:${color}`;
    if (!materials[id]) {
      materials[id] = materials[style].clone();
      materials[id].color.multiply(new T.Color(color));
    }
    const mesh = new T.Mesh(shapes[shape], materials[id]);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  add(shape, color, x, y, z, w, h = w, d = w, rotation = [0, 0, 0], style = 'solid') {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    if (rotation.isQuaternion) transform.quaternion.copy(rotation);
    else transform.rotation.set(...rotation, 'YXZ');
    transform.updateMatrix();
    if (shape === 'crown' || style === 'foliage' || style === 'wind' || style === 'petal') {
      const geometry = this.assets.shapes[shape];
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      plantBounds.copy(geometry.boundingBox);
      if (style === 'wind' || style === 'petal') {
        const sway = this.assets.windAmplitude * plantBounds.max.y;
        plantBounds.min.x -= sway;
        plantBounds.max.x += sway;
      }
      plantBounds.applyMatrix4(transform.matrix);
      if (overlapsLightway(plantBounds) || (!this.isBuilding && overlapsBuilding(plantBounds))) return false;
    }
    const id = `${shape}:${style}`;
    if (!this.batches.has(id)) this.batches.set(id, { shape, style, items: [] });
    this.batches.get(id).items.push({ matrix: transform.matrix.clone(), color });
    return true;
  }

  beam(a, b, radius, color, shape = 'bough', style = 'solid') {
    const dir = new T.Vector3().subVectors(b, a);
    const mid = a.clone().lerp(b, .5);
    const length = dir.length();
    this.add(shape, color, ...mid, radius, length * 1.035, radius,
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()), style);
  }

  finish() {
    const color = new T.Color();
    for (const [id, { shape, style, items }] of this.batches) {
      const mesh = new T.InstancedMesh(this.assets.shapes[shape], this.assets.materials[style], items.length);
      mesh.name = id;
      items.forEach((item, i) => {
        mesh.setMatrixAt(i, item.matrix);
        mesh.setColorAt(i, color.set(item.color));
      });
      mesh.castShadow = this.detailed && ['solid', 'gold', 'bark', 'turf'].includes(style);
      mesh.receiveShadow = style !== 'glow';
      this.root.add(mesh);
      this.releases.push(() => mesh.dispose());
    }
    this.batches.clear();
  }

  mount({ collisions, interactions }) {
    this.finish();
    if (this.shapes.length) this.releases.push(collisions.register(this.shapes));
    if (this.actions.length) this.releases.push(interactions.register(this.actions));
  }

  updateBuildings(player, world) {
    for (const building of this.buildings) building.update(this, player, world);
  }

  animate(time, camera, player, dt, collisions) {
    for (const fn of this.animations) fn(time, camera, player, dt, collisions);
    for (const building of this.buildings) building.animate(time, camera, player, dt, collisions);
  }

  dispose() {
    this.root.removeFromParent();
    for (const building of this.buildings) building.dispose();
    for (const release of this.releases) release();
    this.root.clear();
    this.buildings.length = this.releases.length = this.animations.length = 0;
    this.actions.length = this.shapes.length = this.sounds.length = this.elves.length = this.animals.length = 0;
  }
}
