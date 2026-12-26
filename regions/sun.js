import { bridge, deck } from '../generators/architecture.js';
import { flower, vine } from '../generators/botany.js';
import { swarm } from '../generators/life.js';
import { landmark } from '../generators/landmark.js';
import { Vector3 } from 'three';

export function build(b) {
  deck(b, -18, 27, -24, 7, true);
  bridge(b, { start: [-13, 27, -20], end: [-5.5, 32, -8.5], arch: -.8 });
  for (let i = 0; i < 12; i++) {
    const x = -18 + Math.sin(i * .52) * 5, z = -24 + Math.cos(i * .52) * 5;
    flower(b, x, 27.35, z, 1.42, 0xffad27, 13);
    vine(b, x, 26, z, 6);
  }
  flower(b, -18, 27.4, -24, 2.4, 0xffce38, 17);
  const base = import.meta.env ? import.meta.env.BASE_URL : '/';
  landmark(b, { at: [-18, 29.55, -24], low: `${base}models/sun-heart.lod.glb`,
    high: `${base}models/sun-heart.glb`, distance: 16 });
  b.actions.push({ label: 'Inspect Sun Heart', position: new Vector3(-18, 27, -21), radius: 4,
    eye: new Vector3(-16, 30, -20), target: new Vector3(-18, 29.55, -24) });
  swarm(b, -18, 28, -24, 3, true, 'sun-garden');
}
