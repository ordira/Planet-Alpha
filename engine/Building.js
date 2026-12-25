import { InstanceManager } from './InstanceManager.js';

// Each layer owns the models, colliders and actions created by its components.
export class Building {
  constructor(room, components) {
    this.room = room;
    this.components = components;
  }

  mount(chunk, world, layer) {
    const batch = new InstanceManager(chunk.assets, layer !== 'outline', true);
    batch.root.name = `${this.room.id}:${layer}`;
    for (const component of this.components[layer]) component(batch, this.room);
    batch.mount(world);
    chunk.root.add(batch.root);
    return batch;
  }

  update(chunk, player, world) {
    const { x, y, z, rx, rz, height, id } = this.room;
    const dy = (player.y ?? 0) - y;
    const distance = Math.hypot(
      Math.max(0, Math.hypot(player.x - x, player.z - z) - Math.hypot(rx, rz)),
      Math.max(0, -dy, dy - height)
    );
    const detailed = distance <= (this.exterior?.detailed ? 34 : 30);
    const furnished = distance <= (this.interior ? 13 : 10);
    if (this.exterior?.detailed === detailed && Boolean(this.interior) === furnished) return;

    if (!this.room.state) {
      this.room.state = world.buildingStates.get(id) ?? {};
      this.states = world.buildingStates;
    }
    if (this.exterior?.detailed !== detailed) {
      this.exterior?.dispose();
      this.exterior = this.mount(chunk, world, detailed ? 'exterior' : 'outline');
    }
    if (furnished && !this.interior) this.interior = this.mount(chunk, world, 'interior');
    if (!furnished && this.interior) {
      this.interior.dispose();
      this.interior = null;
    }
  }

  animate(time, camera, player, dt, collisions) {
    if (this.exterior?.detailed) this.exterior.animate(time, camera, player, dt, collisions);
    this.interior?.animate(time, camera, player, dt, collisions);
  }

  dispose() {
    this.exterior?.dispose();
    this.interior?.dispose();
    if (this.room.state && Object.keys(this.room.state).length) {
      this.states.set(this.room.id, this.room.state);
    }
    this.exterior = this.interior = null;
  }
}
