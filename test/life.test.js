import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { bindAudio, createNature } from '../engine/AudioManager.js';
import { cat, dragonfly, fireflies, fox, frog, rabbit, squirrel, swarm, turtle, winged } from '../generators/life.js';
import { makeSounds } from '../generators/sounds.js';
import { InstanceManager } from '../engine/InstanceManager.js';
import { bank, ground, overlapsBuildingPoint } from '../world/geography.js';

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

test('rabbits and turtles animate as grounded groups without instanced shader materials', () => {
  const assets = new AssetManager(), batch = new InstanceManager(assets, true);
  rabbit(batch, 22.2, 23.2, .72, 0xfff6d7);
  turtle(batch, 25.4, 25.0, 1.34);

  assert.equal(batch.animals.length, 2);
  const [bun, tur] = batch.animals;
  assert.equal(bun.userData.animal.kind, 'rabbit');
  assert.equal(tur.userData.animal.kind, 'turtle');
  assert.ok(tur.getObjectByName('turtle-flower'), 'turtle flower should be attached to the turtle group');

  for (const animal of batch.animals) {
    animal.traverse(obj => {
      if (obj.isMesh) {
        assert.notEqual(obj.material, assets.materials.wind, 'animal mesh must not use instanced wind material');
        assert.notEqual(obj.material, assets.materials.petal, 'animal mesh must not use instanced petal material');
      }
    });
  }

  const camera = { x: 23, z: 25 };
  const player = { x: 28, y: ground(28, 28), z: 28 };
  const dt = 0.05;
  let bunMaxLift = 0, bunDist = 0, turDist = 0;
  let prevBx = bun.position.x, prevBz = bun.position.z;
  let prevTx = tur.position.x, prevTz = tur.position.z;

  for (let i = 0; i < 240; i++) {
    const t = i * dt;
    batch.animate(t, camera, player, dt);
    const bg = ground(bun.position.x, bun.position.z);
    const tg = ground(tur.position.x, tur.position.z);
    bunMaxLift = Math.max(bunMaxLift, bun.position.y - bg);
    assert.ok(Math.abs(tur.position.y - tg) < 1e-4, 'turtle should hug the ground');
    assert.ok(bank(bun.position.x, bun.position.z) >= 0.85, 'rabbit should stay on dry land');
    assert.ok(bank(tur.position.x, tur.position.z) >= 0.85, 'turtle should stay on dry land');
    assert.ok(Math.hypot(bun.position.x - 22.2, bun.position.z - 23.2) <= 3.05, 'rabbit stays near home');
    assert.ok(Math.hypot(tur.position.x - 25.4, tur.position.z - 25.0) <= 2.65, 'turtle stays near home');
    assert.equal(overlapsBuildingPoint(bun.position.x, bg + .3, bun.position.z, .3), false);
    assert.equal(overlapsBuildingPoint(tur.position.x, tg + .3, tur.position.z, .3), false);
    if (i > 0) {
      bunDist += Math.hypot(bun.position.x - prevBx, bun.position.z - prevBz);
      turDist += Math.hypot(tur.position.x - prevTx, tur.position.z - prevTz);
    }
    prevBx = bun.position.x; prevBz = bun.position.z;
    prevTx = tur.position.x; prevTz = tur.position.z;
  }

  assert.ok(bunMaxLift > 0.18, `rabbit should hop vertically (got max lift ${bunMaxLift})`);
  assert.ok(bunDist > 0.8, `rabbit should move horizontally (got ${bunDist})`);
  assert.ok(turDist > 0.4, `turtle should crawl horizontally (got ${turDist})`);
  assert.ok(turDist < bunDist, 'turtle should move slower on average than rabbit');

  // Trigger click reaction: both turn toward player and rabbit hops in place.
  const reactStart = 12;
  const targetPlayer = { x: bun.position.x + 5, y: ground(bun.position.x + 5, bun.position.z), z: bun.position.z };
  bun.userData.reactStart = reactStart;
  bun.userData.reactUntil = reactStart + 1.8;
  tur.userData.reactStart = reactStart;
  tur.userData.reactUntil = reactStart + 1.8;
  const beforeBunX = bun.position.x, beforeBunZ = bun.position.z;
  const beforeTurX = tur.position.x, beforeTurZ = tur.position.z;
  let reactLift = 0;
  for (let i = 1; i <= 20; i++) {
    batch.animate(reactStart + i * 0.05, camera, targetPlayer, 0.05);
    reactLift = Math.max(reactLift, bun.position.y - ground(bun.position.x, bun.position.z));
  }
  assert.ok(reactLift > 0.16, 'clicked rabbit should bounce happily');
  assert.ok(Math.hypot(bun.position.x - beforeBunX, bun.position.z - beforeBunZ) < 1e-6);
  assert.ok(Math.hypot(tur.position.x - beforeTurX, tur.position.z - beforeTurZ) < 1e-6);
  const expectedBunYaw = Math.atan2(targetPlayer.x - bun.position.x, targetPlayer.z - bun.position.z);
  const expectedTurYaw = Math.atan2(targetPlayer.x - tur.position.x, targetPlayer.z - tur.position.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(expectedBunYaw - bun.rotation.y), Math.cos(expectedBunYaw - bun.rotation.y))) < 0.2);
  assert.ok(Math.abs(Math.atan2(Math.sin(expectedTurYaw - tur.rotation.y), Math.cos(expectedTurYaw - tur.rotation.y))) < 0.35);

  batch.dispose();
  assert.equal(batch.animals.length, 0);
});

test('animal sounds synthesize cleanly, do not loop in createNature, and respect mute settings', async () => {
  function fakeAudioContext() {
    const started = [];
    const target = new Map();
    const ctx = {
      state: 'running',
      currentTime: 0,
      destination: {},
      started,
      addEventListener(type, fn) {
        if (!target.has(type)) target.set(type, []);
        target.get(type).push(fn);
      },
      createBuffer(channels, length, sampleRate) {
        const arrays = Array.from({ length: channels }, () => new Float32Array(length));
        return { length, sampleRate, getChannelData: i => arrays[i] };
      },
      createGain() {
        return { gain: { value: 0, setTargetAtTime(v) { this.value = v; } }, connect() {} };
      },
      createBufferSource() {
        const node = {
          buffer: null,
          loop: false,
          playbackRate: { value: 1, setTargetAtTime(v) { this.value = v; } },
          connect() {},
          start() { started.push(node); }
        };
        return node;
      },
      resume() {
        ctx.state = 'running';
        return Promise.resolve();
      }
    };
    return ctx;
  }

  const ctx = fakeAudioContext();
  const sounds = makeSounds(ctx);
  const expectedCounts = { rabbit: 3, turtle: 2, fox: 2, squirrel: 2, cat: 2, frog: 2, dragonfly: 2 };
  for (const [kind, count] of Object.entries(expectedCounts)) {
    assert.equal(sounds.animals[kind].length, count, `${kind} sound count`);
    for (const buf of sounds.animals[kind]) {
      const data = buf.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < data.length; i++) {
        assert.ok(Number.isFinite(data[i]), `${kind} sample must be finite`);
        peak = Math.max(peak, Math.abs(data[i]));
      }
      assert.ok(peak > 0.05, `${kind} sound should not be silent (peak=${peak})`);
    }
  }

  const natureCtx = fakeAudioContext();
  const updateNature = createNature(natureCtx, {});
  for (const [kind, count] of Object.entries(expectedCounts)) {
    assert.equal(updateNature.animals[kind].length, count);
  }
  for (const node of natureCtx.started) {
    for (const kind of Object.keys(expectedCounts)) {
      assert.ok(!sounds.animals[kind].includes(node.buffer), `${kind} sound must not loop as ambient`);
    }
  }

  const makeTarget = () => {
    const map = new Map();
    return {
      addEventListener(type, fn) {
        if (!map.has(type)) map.set(type, []);
        map.get(type).push(fn);
      },
      dispatch(type) {
        for (const fn of map.get(type) ?? []) fn({ type });
      }
    };
  };
  const elements = {
    music: { checked: false, onchange: null },
    'music-volume': { value: '0', nextElementSibling: { value: 'Off' }, oninput: null },
    nature: { checked: true, onchange: null },
    'nature-volume': { value: '50', nextElementSibling: { value: '50%' }, oninput: null },
    'background-audio': { checked: false, onchange: null },
    'elf-voice': { checked: true, onchange: null },
    'audio-error': { hidden: true, textContent: '' }
  };
  const doc = { ...makeTarget(), hidden: false, getElementById: id => elements[id] ?? null };
  const win = makeTarget();
  const playCtx = fakeAudioContext();
  const engine = { movement: { position: { x: 0, y: 0, z: 0 } } };
  const updateAudio = bindAudio(engine, {
    doc,
    win,
    nav: {},
    storage: { getItem: () => null, setItem: () => {} },
    AudioCtx: function () { return playCtx; },
    musicFactory: () => () => {},
    natureFactory: (c, out) => createNature(c, out)
  });

  updateAudio.playAnimalSound('rabbit');
  await Promise.resolve();
  const afterRabbit = playCtx.started.length;
  const lastRabbit = playCtx.started.at(-1);
  assert.equal(lastRabbit.loop, false);
  assert.ok(lastRabbit.buffer.length > 0);

  updateAudio.playAnimalSound('turtle');
  await Promise.resolve();
  assert.equal(playCtx.started.length, afterRabbit + 1);
  assert.equal(playCtx.started.at(-1).loop, false);

  for (const kind of ['fox', 'squirrel', 'cat', 'frog', 'dragonfly']) {
    const before = playCtx.started.length;
    updateAudio.playAnimalSound(kind);
    await Promise.resolve();
    assert.equal(playCtx.started.length, before + 1, `${kind} click should play one sound`);
    assert.equal(playCtx.started.at(-1).loop, false);
  }

  // Mute both nature and elf-voice -> animal clicks stay silent.
  elements.nature.checked = false;
  elements.nature.onchange({ target: elements.nature });
  elements['elf-voice'].checked = false;
  elements['elf-voice'].onchange();
  const beforeMuted = playCtx.started.length;
  updateAudio.playAnimalSound('rabbit');
  updateAudio.playAnimalSound('turtle');
  await Promise.resolve();
  assert.equal(playCtx.started.length, beforeMuted);
});

test('new wildlife and insects animate cleanly, avoid water and buildings, and react on click', () => {
  const assets = new AssetManager(), batch = new InstanceManager(assets, true);
  fox(batch, -29.5, -2.5, 1.08, 0xe86a2c);
  squirrel(batch, -32.5, -9.5, 1.05, 0xb8622e);
  cat(batch, -8.5, 14.5, 1.05, 0xf2b574);
  frog(batch, 1.2, 14.5, 1.0, 0x57c454);
  dragonfly(batch, 5.6, 1.6, 14, 1.0, 0x2ad4c8);

  assert.equal(batch.animals.length, 5);
  assert.deepEqual(batch.animals.map(a => a.userData.animal.kind), ['fox', 'squirrel', 'cat', 'frog', 'dragonfly']);
  for (const animal of batch.animals) {
    assert.ok(animal.userData.animal.hitRadius > 0.5);
    animal.traverse(obj => {
      if (obj.isMesh) {
        assert.notEqual(obj.material, assets.materials.wind);
        assert.notEqual(obj.material, assets.materials.petal);
      }
    });
  }

  const prev = batch.animals.map(a => a.position.clone());
  const moved = batch.animals.map(() => 0);
  const camera = { x: -12, z: 4 };
  const dt = 0.05;
  for (let i = 0; i < 240; i++) {
    const t = i * dt;
    batch.animate(t, camera, { x: -12, y: 4, z: 4 }, dt);
    batch.animals.forEach((a, idx) => {
      const kind = a.userData.animal.kind;
      const g = ground(a.position.x, a.position.z);
      if (kind !== 'dragonfly') {
        assert.ok(bank(a.position.x, a.position.z) >= (kind === 'frog' ? 0.45 : 0.85), `${kind} stays above shoreline`);
        assert.equal(overlapsBuildingPoint(a.position.x, g + .3, a.position.z, .3), false, `${kind} avoids buildings`);
      } else {
        assert.ok(a.position.y >= Math.max(0.5, g + 0.5) - 0.1, 'dragonfly stays airborne');
      }
      if (i > 0) moved[idx] += a.position.distanceTo(prev[idx]);
      prev[idx].copy(a.position);
    });
  }
  batch.animals.forEach((a, idx) => {
    assert.ok(moved[idx] > 0.5, `${a.userData.animal.kind} should move (got ${moved[idx]})`);
  });

  // Click reaction keeps dragonfly twisting and land creatures facing player.
  const start = 12;
  const target = { x: 0, y: 2, z: 0 };
  for (const a of batch.animals) {
    a.userData.reactStart = start;
    a.userData.reactUntil = start + 1.5;
  }
  const beforeFly = batch.animals[4].position.clone();
  for (let i = 1; i <= 10; i++) batch.animate(start + i * 0.05, camera, target, 0.05);
  assert.ok(batch.animals[4].position.distanceTo(beforeFly) > 0.05, 'clicked dragonfly loops in place');
  batch.dispose();
});

test('waterside fireflies appear only at dusk and night and stay out of clickable animals', () => {
  const assets = new AssetManager(), batch = new InstanceManager(assets, true);
  fireflies(batch, 5.6, 1.1, 14, 10, 5);
  assert.equal(batch.animals.length, 0);
  const swarmGroup = batch.root.getObjectByName('fireflies');
  assert.ok(swarmGroup);

  const camera = { x: 6, z: 14 };
  assets.night.value = 0;
  batch.animate(1, camera, camera, 0.05);
  assert.equal(swarmGroup.visible, false);

  assets.night.value = 0.38;
  batch.animate(2, camera, camera, 0.05);
  assert.equal(swarmGroup.visible, true);

  assets.night.value = 1;
  batch.animate(3, camera, camera, 0.05);
  assert.equal(swarmGroup.visible, true);
  const posA = swarmGroup.children[0].position.clone();
  const scaleA = swarmGroup.children[0].scale.x;
  assert.ok(scaleA > 0.02);

  batch.animate(4.5, camera, camera, 0.05);
  assert.ok(swarmGroup.children[0].position.distanceTo(posA) > 0.05, 'fireflies drift at night');
  batch.dispose();
});
