import { cell, key, regions, settlements, SIZE } from '../world/geography.js';
import { buildSettlement } from '../generators/architecture.js';
import { terrain } from '../generators/terrain.js';
import { river } from '../generators/water.js';
import { landscape } from '../generators/botany.js';
import { InstanceManager } from './InstanceManager.js';

export function neighbourhood(x, z) {
  const wanted = new Map();
  for (let ring = 0; ring <= 2; ring++) {
    for (let u = -ring; u <= ring; u++) {
      for (let v = -ring; v <= ring; v++) {
        if (Math.max(Math.abs(u), Math.abs(v)) !== ring) continue;
        const i = cell(x) + u, j = cell(z) + v;
        wanted.set(key(i, j), { i, j, detailed: ring < 2 });
      }
    }
  }
  return wanted;
}

export class ChunkManager {
  loaded = new Map();
  buildingStates = new Map();
  constructor(scene, assets, collisions, interactions) {
    Object.assign(this, { scene, assets, collisions, interactions });
  }

  follow(player) {
    this.player = player;
    const { x, z } = player;
    const center = key(cell(x), cell(z));
    if (this.center === center) {
      for (const chunk of this.loaded.values()) chunk.updateBuildings(player, this);
      return this.pending;
    }
    this.center = center;
    const wanted = this.wanted = neighbourhood(x, z);
    for (const [id, chunk] of this.loaded) {
      if (wanted.has(id)) {
        chunk.updateBuildings(player, this);
        continue;
      }
      chunk.dispose();
      this.loaded.delete(id);
    }
    this.pending = this.stream(wanted);
    return this.pending;
  }

  async stream(wanted) {
    for (const [id, { i, j, detailed }] of wanted) {
      const previous = this.loaded.get(id);
      if (previous?.detailed === detailed) continue;
      const region = detailed && regions[id] ? await regions[id]() : null;
      if (wanted !== this.wanted) return;
      const chunk = new InstanceManager(this.assets, detailed);
      chunk.root.name = `chunk:${id}`;
      if (terrain(chunk, i * SIZE, j * SIZE)) {
        river(chunk, i * SIZE, j * SIZE);
      }
      landscape(chunk, i * SIZE, j * SIZE);
      region?.build(chunk);
      if (detailed) {
        for (const site of settlements) buildSettlement(chunk, site, id);
      }
      previous?.dispose();
      chunk.mount(this);
      chunk.updateBuildings(this.player, this);
      this.loaded.set(id, chunk);
      this.scene.add(chunk.root);
      if (detailed) await new Promise(requestAnimationFrame);
      if (wanted !== this.wanted) return;
    }
  }

  animate(time, camera, player, dt) {
    for (const chunk of this.loaded.values()) {
      chunk.animate(time, camera, player, dt, this.collisions);
    }
  }
}
