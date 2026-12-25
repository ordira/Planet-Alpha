import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AssetManager } from './AssetManager.js';
import { ChunkManager } from './ChunkManager.js';
import { CollisionManager } from './CollisionManager.js';
import { InteractionManager } from './InteractionManager.js';
import { LightingManager } from './LightingManager.js';
import { Movement } from './Movement.js';
import { buildLightways } from '../generators/lightways.js';

export class GameEngine {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(60, 1, .055, 210);
  assets = new AssetManager();
  lighting = new LightingManager(this.scene, this.assets);
  collisions = new CollisionManager();
  interactions = new InteractionManager();
  movement = new Movement(this.scene, this.camera, this.assets, this.collisions, this.interactions);
  chunks = new ChunkManager(this.scene, this.assets, this.collisions, this.interactions);
  animateLightways = buildLightways(this);

  constructor(canvas) {
    const renderer = this.renderer = new T.WebGLRenderer({ canvas, antialias: true });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .86;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new T.Vector2(1, 1), .32, .52, 1.08));
    this.composer.addPass(new OutputPass());
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const { renderer, composer, camera, quality } = this;
    const ratio = Math.min(devicePixelRatio, { low: .8, medium: 1.25, high: 1.75 }[quality]);
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.shadowMap.enabled = quality === 'high';
    composer.setPixelRatio(ratio);
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }

  async travel(site) {
    this.movement.travel(site);
    await this.chunks.follow(this.movement.position);
  }

  async start(onFrame) {
    this.resize();
    await this.renderer.compileAsync(this.scene, this.camera);
    const clock = new T.Clock();
    this.renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), .08);
      const time = this.assets.time.value += dt;
      this.movement.update(dt, time);
      this.animateLightways(time);
      this.chunks.follow(this.movement.position);
      this.chunks.animate(time, this.camera.position, this.movement.position, dt);
      this.lighting.update(dt, this.movement.position, this.camera.position);
      onFrame();
      if (this.quality === 'low') this.renderer.render(this.scene, this.camera);
      else this.composer.render();
    });
  }
}
