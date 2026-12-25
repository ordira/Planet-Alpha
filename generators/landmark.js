import { Vector3 } from 'three';

function release(model) {
  model.removeFromParent();
  const resources = new Set();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    resources.add(mesh.geometry);
    resources.add(mesh.material);
    for (const value of Object.values(mesh.material)) {
      if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) resource.dispose();
}

export function landmark(chunk, { at, low, high, distance }) {
  const position = new Vector3(...at);
  let disposed = false, loading = false, near = false, coarse, fine;

  async function load(detailed) {
    loading = true;
    const model = await chunk.assets.loadModel(detailed ? high : low);
    loading = false;
    if (disposed || (detailed && !near)) {
      release(model);
      return;
    }
    if (detailed) fine = model;
    else coarse = model;
    model.position.copy(position);
    chunk.root.add(model);
  }

  chunk.animations.push((time, camera) => {
    near = camera.distanceTo(position) < distance * (near ? 1.4 : 1);
    if (!near && fine) {
      release(fine);
      fine = null;
    }
    if (!loading && (!coarse || (near && !fine))) load(Boolean(coarse));
    if (!coarse) return;
    coarse.visible = !fine;
    const visible = fine ?? coarse;
    visible.rotation.y = time * .44;
    visible.position.y = position.y + .17 * Math.sin(time * 1.6);
  });
  chunk.releases.push(() => {
    disposed = true;
    if (coarse) release(coarse);
    if (fine) release(fine);
  });
}
