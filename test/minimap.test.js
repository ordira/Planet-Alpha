import test from 'node:test';
import assert from 'node:assert/strict';
import { projectPosition, unprojectPosition, zoomAt } from '../engine/Minimap.js';
import { bounds, moonlightVillage, sites } from '../world/geography.js';
import { CollisionManager } from '../engine/CollisionManager.js';

test('map tracks horizontal movement north-up and ignores flight height', () => {
  const start = projectPosition({ x: -3, y: 6, z: 25 });
  const moved = projectPosition({ x: 4, y: 6, z: 16 });
  assert.ok(moved.left > start.left && moved.top < start.top);
  assert.deepEqual(moved, projectPosition({ x: 4, y: 45, z: 16 }));
});

test('map clicks use the centre and scale of the transformed terrain canvas', () => {
  const rect = { left: -100.5, top: 10.5, width: 900, height: 600 };
  assert.deepEqual(unprojectPosition({ clientX: 349.5, clientY: 310.5 }, rect), { x: 0, z: 120 });
  const viewport = { left: rect.left + rect.width / 12, top: rect.top + rect.height / 12,
    width: rect.width / 1.2, height: rect.height / 1.2 };
  for (const { at: [x, , z] } of sites) {
    const { left, top } = projectPosition({ x, z }, true);
    const clientX = viewport.left + left * viewport.width / 100;
    const clientY = viewport.top + top * viewport.height / 100;
    const result = unprojectPosition({ clientX, clientY }, rect);
    assert.ok(Math.hypot(result.x - x, result.z - z) < 1e-9);
  }
});

test('zooming a panned map keeps the point under the cursor fixed', () => {
  const view = { x: -46, z: 138, scale: 2 };
  const cursor = { x: -105, z: 176 };
  const before = projectPosition(cursor, true, false, view);
  const closer = zoomAt(view, cursor, 2);
  const after = projectPosition(cursor, true, false, closer);
  assert.ok(Math.abs(after.left - before.left) < 1e-9);
  assert.ok(Math.abs(after.top - before.top) < 1e-9);
  assert.equal(after.unitX, before.unitX * 2);
  assert.equal(after.unitZ, before.unitZ * 2);
  assert.deepEqual(zoomAt(closer, cursor, .5), view);
});

test('zooming all the way out after panning fits every world edge exactly', () => {
  const view = { x: 0, z: 120, scale: 1 };
  const edge = { x: -420, z: 400 };
  const closer = zoomAt(view, edge, 100);
  const corner = projectPosition({ x: bounds.west, z: bounds.south }, true, false, closer);
  assert.ok(Math.abs(corner.left) < 1e-9 && Math.abs(corner.top - 100) < 1e-9);
  assert.deepEqual(zoomAt(closer, edge, 2), closer);
  assert.deepEqual(zoomAt(closer, { x: -300, z: 320 }, .01), view);
});

test('travelling to the world corners keeps the marker moving and inside the map', () => {
  const collisions = new CollisionManager();
  assert.equal(bounds.east - bounds.west, 720);
  assert.equal(bounds.south - bounds.north, 480);
  for (const x of [-360, 360]) for (const z of [-120, 360]) {
    assert.ok(!collisions.blocked(x, 10, z));
    assert.ok(collisions.blocked(x + Math.sign(x), 10, z));
    assert.ok(collisions.blocked(x, 10, z + Math.sign(z)));
    const mini = projectPosition({ x, z });
    assert.ok(mini.left > 7 && mini.left < 93 && mini.top > 7 && mini.top < 93);
    for (const local of [false, true]) {
      const { left, top } = projectPosition({ x, z }, true, local);
      assert.ok(Math.abs(left - (x === bounds.west ? 0 : 100)) < 1e-9);
      assert.ok(Math.abs(top - (z === bounds.north ? 0 : 100)) < 1e-9);
    }
  }
});

test('northwest Mushroom Village projects inside the upper-left quadrant of the enlarged map', () => {
  const [x, , z] = moonlightVillage.at;
  const { left, top } = projectPosition({ x, z }, true);
  assert.ok(left > 6 && left < 50);
  assert.ok(top > 6 && top < 50);
});
