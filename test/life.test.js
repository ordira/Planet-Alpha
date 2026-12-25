import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { swarm, winged } from '../generators/life.js';
import { InstanceManager } from '../engine/InstanceManager.js';

test('visiting elves match residents without recolouring other characters or losing their home colour', () => {
  const assets = new AssetManager(), batch = new InstanceManager(assets, true);
  const hero = winged(assets, true, 0xcaff91);
  const tint = root => root.getObjectByName('wing').children[1].material.color;
  const original = tint(hero.root).clone();
  swarm(batch, -302, 7, 304, 1, true);
  swarm(batch, 280, 24, 280, 1, true);
  hero.adapt(-302, 304);
  const yellow = tint(hero.root).clone();
  assert.ok(yellow.g > yellow.r && yellow.r > yellow.b);
  assert.ok(yellow.equals(tint(batch.root.children[0])));
  hero.adapt(280, 280);
  const blue = tint(hero.root);
  assert.ok(blue.b > blue.g && blue.g > blue.r);
  assert.ok(blue.equals(tint(batch.root.children[1])));
  swarm(batch, 280, 4, -80, 1, true);
  hero.adapt(280, -80);
  const pink = tint(hero.root);
  assert.ok(pink.r > pink.b && pink.b > pink.g);
  assert.ok(pink.equals(tint(batch.root.children[2])));
  assert.ok(yellow.equals(tint(batch.root.children[0])));
  hero.adapt(0, 0);
  assert.ok(original.equals(tint(hero.root)));
});

test('elf wings sweep behind the torso and fold closer together when walking', () => {
  const { root, flap } = winged(new AssetManager(), true, 0xcaff91);
  const wings = root.getObjectsByProperty('name', 'wing');
  assert.equal(wings.length, 2);
  function span(time, stride, walking) {
    flap(time, stride, walking);
    const bounds = wings.map(wing => new Box3().setFromObject(wing, true));
    for (const box of bounds) assert.ok(box.max.z < 0, 'wing crosses in front of the torso');
    assert.ok(bounds[0].max.x < bounds[1].min.x, 'wings cross each other');
    return bounds[1].max.x - bounds[0].min.x;
  }
  const flight = Array.from({ length: 32 }, (_, i) => span(i * Math.PI / 144, 0, false));
  assert.ok(Math.max(...flight) - Math.min(...flight) > .2);
  for (const stride of [-.83, 0, .83]) assert.ok(span(0, stride, true) < Math.min(...flight));
});
