import { mkdir, writeFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// GLTFExporter uses the browser FileReader API even for an untextured binary.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

function sunHeart(detailed) {
  const group = new T.Group();
  const gold = new T.MeshStandardMaterial({ color: 0xffaf36, metalness: .48, roughness: .32, emissive: 0x934408 });
  const jade = new T.MeshStandardMaterial({ color: 0x54ffb2, emissive: 0x17ed8d, emissiveIntensity: 1.3 });
  const amber = new T.MeshStandardMaterial({ color: 0xffea91, emissive: 0xff9911 });
  const stone = new T.OctahedronGeometry(.54, detailed ? 2 : 0);
  stone.scale(1, 1.8, 1);
  group.add(new T.Mesh(stone, jade));
  const petals = [], hoops = [];
  for (let i = 0; i < 3; i++) {
    const hoop = new T.TorusGeometry(1.19, .033, detailed ? 10 : 4, detailed ? 96 : 24);
    hoops.push(hoop.rotateX(.42).rotateY(i * Math.PI / 3));
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const leaf = new T.SphereGeometry(1, detailed ? 20 : 6, detailed ? 12 : 4);
    petals.push(leaf.scale(.17, .07, .6).rotateX(.54).translate(0, -.89, .61).rotateY(a));
    if (detailed) {
      const bead = new T.SphereGeometry(.052, 10, 8);
      petals.push(bead.translate(0, 0, 1.3).rotateY(a));
      const curl = new T.CatmullRomCurve3([
        new T.Vector3(0, -1.3, 0), new T.Vector3(.1, -.96, .86),
        new T.Vector3(.2, -.52, 1.18), new T.Vector3(0, -.37, 1.03)
      ]);
      hoops.push(new T.TubeGeometry(curl, 22, .021, 6).rotateY(a));
    }
  }
  group.add(new T.Mesh(mergeGeometries(petals), amber), new T.Mesh(mergeGeometries(hoops), gold));
  return group;
}

const dir = new URL('../public/models/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const detailed of [false, true]) {
  const data = await new GLTFExporter().parseAsync(sunHeart(detailed), { binary: true });
  await writeFile(new URL(detailed ? 'sun-heart.glb' : 'sun-heart.lod.glb', dir), new Uint8Array(data));
}
