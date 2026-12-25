import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { random, tau } from '../world/geography.js';

function map(paint) {
  const data = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const [shade, alpha = 1] = paint(x / 256, y / 256);
      const i = (x + y * 256) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.min(255, shade * 255);
      data[i + 3] = alpha * 255;
    }
  }
  const texture = new DataTexture(data, 256, 256);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function surfaces() {
  const rand = random(42389);
  const bark = map((u, v) => {
    const a = u * tau + .07 * Math.sin(v * tau * 2 + 3 * Math.sin(u * tau));
    const line = Math.sin(a * 18 + 1.4 * Math.cos(a * 9));
    return [.73 + .13 * line + .1 * Math.sin(a * 39) + rand() * .1 - .27 * line ** 14];
  });
  const turf = map((u, v) => [.71 + .04 * Math.cos(5 * tau * u + Math.sin(v * tau) * 6) + .25 * rand()]);
  turf.repeat.set(9, 9);
  const shade = map((u, v) => [1, .76 * Math.max(0, 1 - Math.hypot(u - .5, v - .5) * 2) ** 1.45]);
  const foliage = map(() => [0, 0]);
  const pixels = foliage.image.data;
  for (let i = 0; i < 550; i++) {
    const a = rand() * tau, radius = Math.sqrt(rand()) * 109;
    const x = Math.round(128 + radius * Math.sin(a)), y = Math.round(128 + radius * Math.cos(a));
    const c = Math.cos(a + .5), s = Math.sin(a + .5);
    const shade = 110 + rand() * 144;
    for (let dx = -14; dx <= 14; dx++) {
      for (let dy = -14; dy <= 14; dy++) {
        if (((dx * c - dy * s) / 6) ** 2 + ((dy * c + dx * s) / 14) ** 2 > 1) continue;
        const idx = ((y + dy) * 256 + x + dx) * 4;
        pixels[idx] = shade * .88;
        pixels[idx + 1] = shade;
        pixels[idx + 2] = shade * .73;
        pixels[idx + 3] = 255;
      }
    }
  }
  return { bark, turf, shade, foliage };
}
