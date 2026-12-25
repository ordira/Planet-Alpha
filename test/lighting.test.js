import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { LightingManager, localTimeMode } from '../engine/LightingManager.js';

const atLocal = (hour, minute = 0) => new Date(2026, 11, 24, hour, minute, 0);

test('localTimeMode maps machine local clock to day, dusk and night across the 24-hour cycle', () => {
  assert.equal(localTimeMode(atLocal(0, 0)), 'night');
  assert.equal(localTimeMode(atLocal(5, 29)), 'night');
  assert.equal(localTimeMode(atLocal(5, 30)), 'dusk');
  assert.equal(localTimeMode(atLocal(6, 59)), 'dusk');
  assert.equal(localTimeMode(atLocal(7, 0)), 'day');
  assert.equal(localTimeMode(atLocal(12, 30)), 'day');
  assert.equal(localTimeMode(atLocal(16, 59)), 'day');
  assert.equal(localTimeMode(atLocal(17, 0)), 'dusk');
  assert.equal(localTimeMode(atLocal(19, 29)), 'dusk');
  assert.equal(localTimeMode(atLocal(19, 30)), 'night');
  assert.equal(localTimeMode(atLocal(22, 55)), 'night');
});

test('LightingManager boots directly in local time mode, follows clock transitions, and respects manual override', () => {
  let clock = atLocal(22, 55);
  const assets = new AssetManager();
  const lighting = new LightingManager(new Scene(), assets, () => clock);

  // Frame 0 starts immediately in night palette without flashing daytime light.
  assert.equal(lighting.mode, 'night');
  assert.equal(lighting.auto, true);
  assert.equal(assets.night.value, 1);

  // Advancing local time into morning dawn and daytime updates mode automatically while auto is active.
  clock = atLocal(6, 15);
  lighting.update(15, new Vector3(), new Vector3());
  assert.equal(lighting.mode, 'dusk');

  clock = atLocal(10, 0);
  assert.equal(lighting.syncLocalTime(), true);
  assert.equal(lighting.mode, 'day');

  // Manual button selection locks the user's chosen lighting mode against clock updates.
  lighting.setMode('dusk');
  assert.equal(lighting.auto, false);
  assert.equal(lighting.mode, 'dusk');
  clock = atLocal(23, 0);
  lighting.update(20, new Vector3(), new Vector3());
  assert.equal(lighting.syncLocalTime(), false);
  assert.equal(lighting.mode, 'dusk');
});
