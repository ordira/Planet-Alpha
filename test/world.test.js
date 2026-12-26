import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { Box3, Matrix4, Scene, Vector3, PerspectiveCamera } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { createNature, footstepSurface, mapMusic, natureMix } from '../engine/AudioManager.js';
import { ChunkManager } from '../engine/ChunkManager.js';
import { CollisionManager } from '../engine/CollisionManager.js';
import { InstanceManager } from '../engine/InstanceManager.js';
import { InteractionManager } from '../engine/InteractionManager.js';
import { Movement } from '../engine/Movement.js';
import { terrain } from '../generators/terrain.js';
import { landscape } from '../generators/botany.js';
import { makeSounds } from '../generators/sounds.js';
import { bridge, buildSettlement, house } from '../generators/architecture.js';
import { generateSettlement, generateSettlements, homes } from '../generators/settlement.js';
import { build as bloom } from '../regions/bloom.js';
import { build as heartwood } from '../regions/heartwood.js';
import { build as moonlight } from '../regions/moonlight.js';
import { build as lakes } from '../regions/lakes.js';
import { build as saguaro } from '../regions/saguaro.js';
import { build as orchard } from '../regions/orchard.js';
import { build as sun } from '../regions/sun.js';
import { build as valley } from '../regions/valley.js';
import { build as forest } from '../regions/wilds.js';
import { elfDialogue } from '../world/elfDialogue.js';
import { bank, bounds, canopyCouncil, cell, desert, desertStops, flowerValley, ground, key, moonlightVillage, regions, saguaroMesas, settlements, SIZE, sites, skyBridges, skyHub, skyMeditation, valleyTerraces, village, market, wilds, windleaf } from '../world/geography.js';

const assets = new AssetManager();

test('map music follows the five regions without restarting between nearby forest stops', () => {
  const track = site => mapMusic(new Vector3().fromArray(site.at));
  const zones = [village, moonlightVillage, settlements.find(s => s.id === 'saguaro'), skyHub, flowerValley];
  assert.equal(new Set(zones.map(track)).size, 5);
  const song = site => decodeURIComponent(track(site).split('/').at(-1));
  assert.equal(song(village), 'DragonMaster-Twilight tranquite.mp3');
  assert.equal(song(moonlightVillage), 'DragonMaster-Sunlight on the Rainbow Waterfall.mp3');
  assert.equal(song(zones[2]), 'Saguaro Village.mp3');
  assert.equal(song(flowerValley), 'Peach Blossom Valley.mp3');
  assert.equal(track(wilds), track(village));
  assert.equal(track(market), track(village));
  const [x, , z] = flowerValley.at;
  const edge = { x: x - 50, z };
  assert.equal(mapMusic(edge, track(flowerValley)), track(flowerValley));
  assert.equal(mapMusic(edge, track(village)), track(village));
});

test('the nature mix follows fire, river and elevated falls and releases unloaded emitters', () => {
  const { movement, chunk } = buildingScene(b => { forest(b); lakes(b); });
  const hear = (x, y, z) => {
    movement.position.set(x, y, z);
    return natureMix(movement, 0, [chunk]);
  };
  const nearby = hear(...wilds.at);
  assert.ok(nearby.fire > 0);
  assert.equal(hear(-35, 24, 6).fire, 0);
  assert.ok(hear(4, 1, 16).water > hear(4, 20, 16).water);
  assert.ok(hear(278, 22, 292).water > 0);
  chunk.dispose();
  assert.equal(hear(278, 22, 292).water, 0);
  assert.equal(hear(...wilds.at).fire, 0);
});

test('each C2–C5 plaza has one audible fire on its deck, even across chunk boundaries', () => {
  for (const id of ['moon', 'saguaro', 'sky', 'petal']) {
    const site = settlements.find(s => s.id === id);
    const { movement, chunk, collisions } = buildingScene(b => {
      const [x, , z] = site.at;
      for (let i = cell(x) - 1; i <= cell(x) + 1; i++) {
        for (let j = cell(z) - 1; j <= cell(z) + 1; j++) buildSettlement(b, site, key(i, j));
      }
    });
    assert.equal(chunk.sounds.filter(s => s.type === 'fire').length, 1, site.name);
    const { x, z } = site.campfire, y = site.at[1];
    assert.ok(collisions.blocked(x, y, z));
    const p = movement.position.set(x, y, z);
    const plaza = new Vector3(...site.at);
    p.lerp(plaza, 2 / p.distanceTo(plaza));
    assert.ok(!collisions.blocked(...p));
    assert.ok(natureMix(movement, 0, [chunk]).fire > .9);
    p.y += 15;
    assert.equal(natureMix(movement, 0, [chunk]).fire, 0);
    chunk.dispose();
    p.y = y;
    assert.equal(natureMix(movement, 0, [chunk]).fire, 0);
    assert.ok(!collisions.blocked(x, y, z));
  }
});

test('night brings out crickets and a lightway ride replaces the sound of wings', () => {
  const { movement, chunk } = buildingScene(() => {});
  movement.travel(wilds);
  const day = natureMix(movement, 0, []);
  movement.velocity.y = 4;
  const rising = natureMix(movement, 1, []);
  assert.equal(day.crickets, 0);
  assert.ok(rising.crickets > day.crickets);
  assert.ok(day.birds > 0 && rising.birds === 0);
  assert.ok(rising.flight > day.flight);
  assert.ok(rising.wind > day.wind);
  assert.equal(rising.lightway, 0);
  movement.ride = { route: { trunk: true } };
  movement.position.y = 35;
  const tubeRide = natureMix(movement, 1, []);
  assert.equal(tubeRide.flight, 0);
  assert.ok(tubeRide.lightway > 0 && tubeRide.lightway <= .5);
  movement.ride = { route: { trunk: false } };
  const railRide = natureMix(movement, 1, []);
  assert.ok(railRide.lightway > 0 && railRide.lightway < tubeRide.lightway);
  movement.ride = null;
  const highFlight = natureMix(movement, 1, []);
  assert.ok(tubeRide.wind < highFlight.wind && railRide.wind < highFlight.wind);
  chunk.dispose();
});

test('day has birds without crickets, dusk blends both, night has only crickets, and red rock has no birds', () => {
  const sounds = makeSounds({
    createBuffer: (_channels, length, sampleRate) => {
      const data = new Float32Array(length);
      return { length, sampleRate, getChannelData: () => data };
    }
  });
  const birdData = sounds.birds.getChannelData(0);
  let peak = 0;
  for (const sample of birdData) {
    assert.ok(Number.isFinite(sample));
    peak = Math.max(peak, Math.abs(sample));
  }
  assert.ok(peak > .04 && peak < .25);
  assert.equal(birdData[0], 0);
  assert.equal(birdData.at(-1), 0);

  const { movement, chunk, sync } = buildingScene(heartwood);
  const redRock = settlements.find(s => s.id === 'saguaro');
  for (const site of sites) {
    movement.travel(site);
    const day = natureMix(movement, 0, []);
    const dusk = natureMix(movement, .38, []);
    const night = natureMix(movement, 1, []);
    assert.equal(day.crickets, 0, site.name);
    assert.equal(night.birds, 0, site.name);
    if (site.id === redRock.id || desert(site.at[0], site.at[2]) > .5) {
      assert.equal(day.birds, 0, site.name);
      assert.equal(dusk.birds, 0, site.name);
    } else {
      assert.ok(day.birds > dusk.birds && dusk.birds > .4, site.name);
    }
    if (site.at[1] - Math.max(0, ground(site.at[0], site.at[2])) < 18) {
      assert.ok(night.crickets > dusk.crickets && dusk.crickets > 0, site.name);
    }
  }
  for (const stop of desertStops) {
    movement.travel(stop);
    assert.equal(natureMix(movement, 0, []).birds, 0, stop.name);
    assert.equal(natureMix(movement, .38, []).birds, 0, stop.name);
  }
  movement.travel(village);
  sync();
  const outside = natureMix(movement, 0, []).birds;
  const home = village.buildings[0];
  movement.position.set(home.x, home.y + .16, home.z);
  assert.ok(natureMix(movement, 0, []).birds < outside * .25);
  chunk.dispose();
});

test('footsteps stay light, follow actual stepping speed, rustle softly on grass and splash on water', () => {
  const { movement, chunk, collisions, sync } = buildingScene(b => {
    heartwood(b);
    lakes(b);
  });
  const surfaceAt = (x, z, feet = 8) => {
    movement.position.set(x, collisions.floor(x, z, feet), z);
    sync();
    return footstepSurface(movement);
  };
  assert.equal(surfaceAt(-35, 6), 'grass');
  assert.equal(surfaceAt(23, 31), 'grass');
  assert.equal(surfaceAt(39, 9), 'grass');
  assert.equal(surfaceAt(308, -80), 'grass');
  assert.equal(surfaceAt(5.9, 16, .2), 'water');
  assert.equal(surfaceAt(255, 255, .2), 'water');
  movement.position.set(280, 22, 287.8);
  assert.equal(footstepSurface(movement), 'water');
  assert.equal(surfaceAt(5, 18, 4), 'ground');
  assert.equal(surfaceAt(-14, 6.4, 5), 'ground');
  assert.equal(surfaceAt(-7, 18, 3), 'ground');
  assert.equal(surfaceAt(-290, 290, 8), 'ground');

  const played = [], loops = [];
  const context = {
    currentTime: 0,
    createBuffer: (_ch, length, sampleRate) => {
      const data = new Float32Array(length);
      return { length, sampleRate, getChannelData: () => data };
    },
    createGain() {
      const node = {
        gain: { value: 1, setTargetAtTime(v) { this.value = v; } },
        connect(dest) { node.dest = dest; }
      };
      return node;
    },
    createBufferSource() {
      const src = {
        buffer: null,
        loop: false,
        playbackRate: { value: 1, setTargetAtTime(v) { this.value = v; } },
        connect(dest) { src.dest = dest; },
        start() {
          if (src.loop) loops.push(src);
          else played.push({ buffer: src.buffer, rate: src.playbackRate.value, gain: src.dest.gain.value });
        }
      };
      return src;
    }
  };
  const sounds = makeSounds(context);
  for (const group of Object.values(sounds.steps)) {
    assert.equal(group.length, 3);
    for (const buf of group) {
      const peak = Math.max(...buf.getChannelData(0).map(Math.abs));
      assert.ok(peak > .15 && peak < .35);
    }
  }
  const wingPeak = Math.max(...sounds.flight.getChannelData(0).map(Math.abs));
  assert.ok(wingPeak > .25 && wingPeak < .42);

  const updateNature = createNature(context, {});
  const loaded = { loaded: new Map([['0,0', chunk]]) };
  const measureWalk = (x, z, feet, setup) => {
    played.length = 0;
    movement.travel({ at: [x, collisions.floor(x, z, feet), z], yaw: 0, pitch: 0 });
    movement.flying = false;
    movement.keys.clear();
    movement.stick = { x: 0, z: 0 };
    setup();
    updateNature({ movement, assets, chunks: loaded });
    for (let i = 0; i < 120; i++) {
      movement.update(1 / 60, i / 60);
      updateNature({ movement, assets, chunks: loaded });
    }
    return [...played];
  };

  const idle = measureWalk(-35, 6, 4, () => {});
  assert.equal(idle.length, 0);

  const creepGrass = measureWalk(-35, 6, 4, () => { movement.stick = { x: 0, z: -.35 }; });
  const walkGrass = measureWalk(-35, 6, 4, () => { movement.keys.add('KeyW'); });
  const runGrass = measureWalk(-35, 6, 4, () => { movement.keys.add('KeyW'); movement.keys.add('ShiftLeft'); });
  assert.ok(creepGrass.length > 0 && walkGrass.length > creepGrass.length && runGrass.length > walkGrass.length);
  assert.ok(runGrass.at(-1).gain > walkGrass.at(-1).gain && walkGrass.at(-1).gain > creepGrass.at(-1).gain);

  const walkPath = measureWalk(-14, 9, 5, () => { movement.keys.add('KeyW'); });
  assert.ok(walkGrass.at(-1).gain < walkPath.at(-1).gain);

  const walkWater = measureWalk(255, 255, .2, () => { movement.keys.add('KeyW'); });
  assert.ok(walkWater.length >= 4);
  const matchesPool = (pool, sample) => pool.some(b =>
    b.length === sample.length && b.getChannelData(0).every((v, i) => v === sample.getChannelData(0)[i]));
  assert.ok(matchesPool(sounds.steps.grass, walkGrass[0].buffer));
  assert.ok(matchesPool(sounds.steps.ground, walkPath[0].buffer));
  assert.ok(matchesPool(sounds.steps.water, walkWater[0].buffer));

  movement.travel({ at: [0, 20, 0], yaw: 0, pitch: 0 });
  updateNature({ movement, assets, chunks: loaded });
  const hoverWingRate = loops.find(s => s.buffer.length === sounds.flight.length).playbackRate.value;
  const hoverMix = natureMix(movement, 0, []);
  movement.velocity.set(0, 0, -6);
  updateNature({ movement, assets, chunks: loaded });
  const fastWingRate = loops.find(s => s.buffer.length === sounds.flight.length).playbackRate.value;
  const fastMix = natureMix(movement, 0, []);
  assert.ok(hoverMix.flight >= .2 && fastMix.flight <= .8 && fastMix.flight > hoverMix.flight);
  assert.ok(fastWingRate > hoverWingRate);
  chunk.dispose();
});

function buildingScene(build) {
  const chunk = new InstanceManager(assets, true);
  build(chunk);
  const collisions = new CollisionManager(), actions = new InteractionManager();
  const world = { collisions, interactions: actions, buildingStates: new Map() };
  chunk.mount(world);
  const movement = new Movement(new Scene(), new PerspectiveCamera(), assets, collisions, actions);
  const sync = () => chunk.updateBuildings(movement.position, world);
  function advance(frames) {
    for (let i = 0; i < frames; i++) {
      sync();
      movement.update(1 / 60, i / 60);
      chunk.animate(i / 60, movement.camera.position, movement.position, 1 / 60, collisions);
    }
  }
  return { chunk, collisions, actions, movement, advance, sync };
}

test('outward doors let a walker enter and leave rotated homes without removing the walls', () => {
  for (const recipe of [...village.buildings, ...market.buildings, ...wilds.buildings, ...moonlightVillage.buildings]) {
    const { name, depth, width, yaw = 0 } = recipe;
    const { chunk, collisions, actions, movement, advance, sync } = buildingScene(b =>
      house(b, { ...recipe, x: 0, y: 0, z: -10 }));
    const local = (u, v) => new Vector3(u * Math.cos(yaw) + v * Math.sin(yaw), 0,
      -10 - u * Math.sin(yaw) + v * Math.cos(yaw));
    const start = local(0, depth / 2 + 1.5);
    movement.travel({ at: start.toArray(), pitch: 0, yaw });
    sync();
    movement.flying = false;
    const p = movement.position;
    const door = actions.nearest(p);
    assert.equal(door.label, `Open ${name}`);
    movement.keys.add('KeyW');
    advance(55);
    assert.equal(collisions.indoors(p), false, name);
    actions.activate(p);
    advance(40);
    const pivot = chunk.root.getObjectByName(`${name}:door:1`);
    const panel = pivot.children[0].getWorldPosition(new Vector3()).sub(pivot.position);
    assert.ok(panel.dot(new Vector3(Math.sin(yaw), 0, Math.cos(yaw))) > .3, name);
    assert.ok(collisions.blocked(...local(width / 2, 0)), name);
    assert.ok(collisions.blocked(...local(0, -depth / 2)), name);
    movement.keys.add('KeyW');
    advance(72);
    movement.keys.clear();
    advance(20);
    assert.ok(collisions.indoors(p), name);
    assert.equal(p.y, .16);
    assert.equal(actions.nearest(p).label, 'Turn off pendant');
    actions.activate(p);
    assert.equal(actions.nearest(p).label, 'Turn on pendant');
    movement.keys.add('KeyS');
    advance(78);
    assert.equal(collisions.indoors(p), false, name);
    chunk.dispose();
    assert.equal(actions.actions.size, 0);
  }
});

test('closing on a player reopens the door; a clear doorway can be closed again', () => {
  const { chunk, actions, movement, collisions, advance, sync } = buildingScene(heartwood);
  movement.travel({ at: [-14, 4, 6.3], pitch: 0 });
  sync();
  const p = movement.position;
  actions.activate(p);
  advance(40);
  p.z = 4.36;
  actions.activate(p);
  advance(70);
  assert.ok(!collisions.blocked(...p));
  assert.equal(actions.nearest(p).label, 'Close Dewdrop House');
  p.z = 3.75;
  actions.activate(p);
  advance(40);
  assert.ok(collisions.blocked(-14, 4, 4.36));
  assert.equal(actions.nearest(p).label, 'Open Dewdrop House');
  chunk.dispose();
});

test('flying above a house releases layers independently and restores the door and lamp', () => {
  const recipe = village.buildings[0];
  const { chunk, movement, collisions, actions, sync, advance } = buildingScene(b => house(b, recipe));
  const p = movement.position;
  movement.travel(village);
  sync();
  assert.equal(actions.nearest(p).label, 'Open Dewdrop House');
  actions.activate(p);
  advance(40);
  p.set(recipe.x, recipe.y + .16, recipe.z);
  actions.activate(p);
  assert.equal(actions.nearest(p).label, 'Turn on pendant');
  const interior = chunk.root.getObjectByName('dew-house:interior');
  let released = false;
  interior.children.find(child => child.isInstancedMesh).addEventListener('dispose', () => { released = true; });
  const flyAbove = distance => {
    p.y = recipe.y + recipe.height + distance;
    sync();
  };
  flyAbove(12);
  assert.equal(released, false);
  flyAbove(14);
  assert.equal(released, true);
  assert.equal(interior.parent, null);
  assert.equal(actions.actions.size, 1);
  assert.ok(collisions.blocked(-14, 4, -.5));
  flyAbove(35);
  assert.equal(collisions.cells.size, 0);
  assert.equal(actions.actions.size, 0);
  const outline = chunk.root.getObjectByName('dew-house:outline');
  assert.ok(outline.children.length > 0);
  flyAbove(31);
  assert.equal(outline.parent, chunk.root);
  flyAbove(29);
  assert.equal(outline.parent, null);
  assert.equal(actions.actions.size, 1);
  assert.ok(!collisions.blocked(-14, 4, 4.35));
  flyAbove(11);
  assert.equal(actions.actions.size, 1);
  p.y = recipe.y + .16;
  sync();
  assert.equal(actions.nearest(p).label, 'Turn on pendant');
  assert.deepEqual([...actions.actions].map(a => a.label).sort(),
    ['Close Dewdrop House', 'Open book on shelf', 'Sit on window seat', 'Turn on pendant']);
  chunk.dispose();
  assert.equal(collisions.cells.size, 0);
  assert.equal(actions.actions.size, 0);
});

test('seeded lots keep their identities across layouts and reject occupied or unsafe space', () => {
  const options = {
    id: 'sample', name: 'Sample', center: [-36, 8, 32], radius: 11, seed: 18, layout: 'scatter',
    housing: [{ group: 'drop', recipe: homes.dew, count: 3 }]
  };
  const scatter = generateSettlement(options);
  assert.deepEqual(scatter, generateSettlement(options));
  assert.notDeepEqual(scatter.buildings, generateSettlement({ ...options, seed: 19 }).buildings);
  const cluster = generateSettlement({ ...options, layout: 'cluster' });
  const ids = s => s.buildings.map(b => b.id).sort();
  assert.deepEqual(ids(scatter), ids(cluster));
  assert.equal(new Set(ids(scatter)).size, 7);
  assert.throws(() => generateSettlements([options, options]), /Duplicate settlement/);
  assert.throws(() => generateSettlements([options], scatter.buildings), /reserved landmark/);
  assert.throws(() => generateSettlement({ ...options, center: [0, 8, -10], radius: 3 }), /water/);
  assert.throws(() => generateSettlement({ ...options, center: [-36, 8, 18], radius: 4 }), /road/);
  assert.throws(() => generateSettlement({ ...options, center: [-36, 1, 32] }), /terrain/);
  assert.throws(() => generateSettlement({ ...options, water: 'missing-basin' }), /unknown waterway/);
  assert.throws(() => generateSettlement({ ...options, campfire: [0, 0] }), /unsafe campfire/);
  const lot = scatter.buildings[0];
  const path = [(lot.x - options.center[0]) / 2, (lot.z - options.center[2]) / 2];
  assert.throws(() => generateSettlement({ ...options, campfire: path }), /unsafe campfire/);
  const small = generateSettlement({ ...options, radius: 5 });
  assert.equal(small.buildings.length, 0);
  assert.equal(small.unplaced.length, 7);
  assert.ok(small.unplaced.every(lot => lot.reason && Number.isFinite(lot.x + lot.z)));
});

test('a square straddling a cell boundary builds each house and its supporting terrace only once', () => {
  const site = generateSettlement({
    id: 'edge', name: 'Edge', center: [-60, 19, 36], radius: 12, seed: 8, layout: 'scatter',
    housing: [{ group: 'drop', recipe: homes.dew, count: 3 }]
  });
  const chunks = ['-1,1', '-2,1'].map(key => {
    const chunk = new InstanceManager(assets, true);
    buildSettlement(chunk, site, key);
    assert.ok(chunk.buildings.length);
    return chunk;
  });
  const ids = chunks.flatMap(chunk => chunk.buildings.map(b => b.room.id));
  assert.deepEqual(ids.sort(), site.buildings.map(b => b.id).sort());
  assert.equal(chunks.flatMap(c => c.shapes).filter(s => s.surface).length, 1);
  for (const chunk of chunks) chunk.dispose();
});

test('generated squares and islands have walkable plazas and clear outward swing at every entrance', () => {
  for (const site of settlements) {
    assert.deepEqual(site.unplaced, []);
    if (!site.floating) {
      assert.deepEqual(site.buildings.filter(b => b.role !== 'home').map(b => b.role).sort(),
        ['greenhouse', 'hall', 'library', 'market']);
      assert.equal(site.buildings.filter(b => b.role === 'home').length, ['saguaro', 'petal'].includes(site.id) ? 4 : 3);
    }
    const { movement, chunk, advance, actions, collisions, sync } = buildingScene(b => {
      if (site.id === 'dew') heartwood(b);
      if (site.id === 'moon') moonlight(b);
      if (site.id === 'saguaro') saguaro(b);
      for (const id of new Set([site.chunk, ...site.buildings.map(plot => plot.chunk)])) buildSettlement(b, site, id);
    });
    movement.travel(site);
    sync();
    const p = movement.position;
    function walk(from, to) {
      const steps = Math.ceil(from.distanceTo(to) * 20);
      let feet = from.y;
      for (let i = 0; i <= steps; i++) {
        p.lerpVectors(from, to, i / steps);
        p.y = collisions.floor(p.x, p.z, feet);
        assert.ok(Math.abs(p.y - feet) < .42, `step at ${p.toArray()}`);
        assert.ok(!collisions.blocked(...p), `blocked at ${p.toArray()}`);
        feet = p.y;
      }
    }
    const plaza = new Vector3(...site.at);
    if (site.bridge) {
      const start = new Vector3(...site.bridge.start);
      if (site.id === 'dew' || site.id === 'moon') {
        const [x, , z] = (site.id === 'dew' ? village : moonlightVillage).at;
        walk(new Vector3(x, collisions.floor(x, z, start.y), z), start);
      }
      walk(start, plaza);
      walk(plaza, start);
    }
    for (const recipe of site.buildings) {
      const { room } = chunk.buildings.find(b => b.room.id === recipe.id);
      const outside = room.pos(0, 0, room.front + room.half + .65);
      walk(plaza, outside);
      if (room.kind === 'bower') {
        assert.equal(room.role, 'market');
        walk(outside, room.pos(0, room.sill, 0));
        assert.equal(actions.nearest(p).label, 'Turn off pendant');
        continue;
      }
      if (room.kind === 'prism') {
        assert.ok(!room.inside(room.pos(.8 * room.rx, .16, .6 * room.front)));
        assert.ok(collisions.blocked(...room.pos(.75 * room.rx, .16, -.5 * room.front)));
      }
      assert.equal(actions.nearest(p).label, `Open ${recipe.name}`);
      actions.activate(p);
      advance(40);
      const threshold = room.pos(0, room.sill, room.front - .55);
      walk(outside, threshold);
      assert.ok(room.inside(p));
      if (room.role === 'library' || room.role === 'hall') {
        const spot = room.role === 'library' ? room.pos(-.87, room.sill, -.3) : room.pos(1.5, room.sill, .65);
        assert.ok(!collisions.blocked(...spot));
        assert.equal(actions.nearest(spot).label, room.role === 'library' ? 'Open book on shelf' : 'Join the council');
      }
      walk(threshold, plaza);
    }
    chunk.dispose();
    assert.equal(actions.actions.size, 0);
  }
});

test('Sky Lakes keeps public buildings on connected large islands and homes on separate small islands', () => {
  const floating = settlements.filter(s => s.floating);
  const homes = floating.filter(s => s.buildings.some(b => b.role === 'home'));
  assert.deepEqual(homes.map(s => s.buildings.length).sort(), [3, 4, 5]);
  assert.ok(homes.every(s => s.radius < skyHub.radius && s.buildings.every(b => b.role === 'home')));
  const civic = floating.filter(s => !homes.includes(s));
  assert.equal(civic.length, 3);
  assert.deepEqual(civic.flatMap(s => s.buildings.map(b => b.role)).sort(), ['greenhouse', 'hall', 'library', 'market']);
  const { chunk, movement, collisions, sync } = buildingScene(b => {
    lakes(b);
    for (const site of floating) buildSettlement(b, site, site.chunk);
  });
  movement.travel(skyHub);
  sync();
  assert.equal(skyBridges.length, 2);
  for (const { start, end } of skyBridges) {
    let feet = start[1];
    for (let i = 0; i <= 240; i++) {
      const t = 1 - Math.abs(120 - i) / 120;
      const x = start[0] + (end[0] - start[0]) * t, z = start[2];
      const y = collisions.floor(x, z, feet);
      assert.ok(Math.abs(y - feet) < .42 && !collisions.blocked(x, y, z));
      feet = y;
    }
  }
  chunk.dispose();
});

test('residential shelves, lamps and seats work independently and restore only their own room state', async t => {
  globalThis.requestAnimationFrame = setImmediate;
  t.after(() => { delete globalThis.requestAnimationFrame; });
  const actions = new InteractionManager(), collisions = new CollisionManager();
  const chunks = new ChunkManager(new Scene(), assets, collisions, actions);
  for (const site of settlements.filter(s => s.buildings.some(b => b.role === 'home'))) {
    const plaza = new Vector3(...site.at);
    await chunks.follow(plaza);
    const rooms = () => [...chunks.loaded.values()].flatMap(c => c.buildings.map(b => b.room))
      .filter(r => site.buildings.some(plot => plot.id === r.id));
    assert.equal(rooms().length, site.buildings.length);
    const [room, neighbour] = rooms().filter(r => r.role === 'home');
    const shelf = r => r.pos(-r.rx * .47, r.sill, -r.rz * .2);
    const chair = room.pos(room.rx * .47, room.sill, -room.rz * .2);
    const lamp = room.pos(0, room.sill, -room.rz * .2);
    for (const p of [chair, lamp, shelf(room)]) assert.ok(!collisions.blocked(...p));
    assert.equal(actions.nearest(shelf(room)).label, 'Open book on shelf');
    actions.activate(shelf(room));
    assert.equal(actions.nearest(shelf(neighbour)).label, 'Open book on shelf');
    assert.equal(actions.nearest(lamp).label, 'Turn off pendant');
    actions.activate(lamp);
    actions.activate(chair);
    assert.ok(room.inside(actions.focused.seat));
    actions.activate(chair);
    assert.equal(actions.focused, null);
    const door = room.pos(0, 0, room.front + 1.5);
    actions.activate(door);
    await chunks.follow(new Vector3(110, 20, 110));
    assert.equal(rooms().length, 0);
    await chunks.follow(plaza);
    assert.equal(actions.nearest(door).label, `Close ${room.name}`);
    assert.equal(actions.nearest(lamp).label, 'Turn on pendant');
    assert.equal(actions.nearest(shelf(room)).label, 'Return book to shelf');
    assert.equal(actions.nearest(shelf(neighbour)).label, 'Open book on shelf');
  }
});

test('the hall has independent lighting, a pausable orrery and a releasable stargazing seat', () => {
  const { chunk, movement, actions, advance, sync } = buildingScene(orchard);
  movement.travel(windleaf);
  sync();
  movement.flying = false;
  const p = movement.position;
  actions.activate(p);
  advance(36);
  movement.keys.add('KeyW');
  advance(110);
  movement.keys.clear();
  advance(20);
  assert.equal(actions.nearest(p).label, 'Pause orrery');
  actions.activate(p);
  const system = chunk.root.getObjectByName('orrery');
  const stopped = system.rotation.y;
  advance(10);
  assert.equal(system.rotation.y, stopped);
  actions.activate(p);
  advance(10);
  assert.ok(system.rotation.y > stopped);
  p.set(26, 15.16, -13);
  const lamp = chunk.root.getObjectByProperty('isPointLight', true);
  actions.activate(p);
  assert.equal(lamp.intensity, 0);
  actions.activate(p);
  assert.ok(lamp.intensity > 0);
  p.set(26.45, 15.16, -16.7);
  const standing = p.clone();
  actions.activate(p);
  movement.keys.add('KeyW');
  advance(12);
  assert.deepEqual(p, standing);
  assert.equal(actions.focused.returnLabel, 'Stand up');
  assert.ok(movement.avatar.root.visible);
  const { camera } = movement;
  const initial = camera.getWorldDirection(new Vector3());
  const { eye, target } = actions.focused;
  assert.ok(initial.distanceTo(target.clone().sub(eye).normalize()) < 1e-6);
  const pose = movement.avatar.root.position.clone();
  const { yaw, pitch, zoom } = movement;
  movement.dragView(230, -150);
  movement.zoomView(-2);
  advance(10);
  const turned = camera.getWorldDirection(new Vector3());
  assert.ok(turned.y > initial.y && turned.dot(initial) < .8);
  assert.ok(camera.zoom > 1);
  assert.deepEqual(camera.position, eye);
  assert.deepEqual(movement.avatar.root.position, pose);
  assert.deepEqual(p, standing);
  movement.focusHero();
  advance(1);
  assert.ok(actions.focused.seat);
  assert.ok(movement.avatar.root.visible);
  assert.deepEqual(movement.avatar.root.position, pose);
  assert.equal(camera.zoom, 1);
  assert.ok(camera.getWorldDirection(new Vector3()).dot(movement.avatar.root.getWorldDirection(new Vector3())) > .98);
  actions.activate(p);
  advance(10);
  assert.equal(camera.zoom, 1);
  assert.deepEqual([movement.yaw, movement.pitch, movement.zoom], [yaw, pitch, zoom]);
  assert.ok(p.z < standing.z);
  movement.travel(village);
  sync();
  assert.ok(!system.parent && !lamp.parent);
  assert.equal(actions.actions.size, 0);
  chunk.dispose();
});

test('terrain edges match even when the adjacent chunk has half the resolution', () => {
  const a = new InstanceManager(assets, true), b = new InstanceManager(assets, false);
  terrain(a, -SIZE, 0);
  terrain(b, 0, 0);
  const fine = a.root.children[0].geometry.attributes.position;
  const coarse = b.root.children[0].geometry.attributes.position;
  for (let j = 0; j < SIZE; j++) {
    const start = j * (SIZE + 1);
    const end = start + SIZE + 1;
    const i = j * 2 * (2 * SIZE + 1) + 2 * SIZE;
    assert.equal(fine.getY(i), coarse.getY(start));
    const midpoint = (coarse.getY(start) + coarse.getY(end)) / 2;
    assert.ok(Math.abs(fine.getY(i + 2 * SIZE + 1) - midpoint) < .00001);
  }
});

test('both guardrails follow an arched incline without closing the path above or below', () => {
  const { collisions, chunk } = buildingScene(b =>
    bridge(b, { start: [0, 8, 0], end: [12, 14, 0], arch: 2, width: 4 }));
  for (let i = 0; i <= 60; i++) {
    const x = i / 5, y = collisions.floor(x, 0, 16);
    assert.ok(!collisions.blocked(x, y, 0));
    for (const z of [-1.7, 1.7]) {
      assert.ok(collisions.blocked(x, y, z));
      assert.ok(!collisions.blocked(x, y - 2, z));
      assert.ok(!collisions.blocked(x, y + 1, z));
    }
  }
  chunk.dispose();
  assert.ok(!collisions.blocked(6, 13, 1.7));
});

test('the Starlight Hall bridge and its landings stay clear of branches and foliage', () => {
  const { chunk, movement, sync } = buildingScene(b => {
    heartwood(b);
    orchard(b);
  });
  movement.travel(windleaf);
  sync();
  const { start, end, width, arch } = windleaf.bridge;
  const lower = new Vector3(...start), upper = new Vector3(...end);
  const clearance = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const center = lower.clone().lerp(upper, t);
    center.y += arch * Math.sin(Math.PI * t) + 2;
    clearance.push(new Box3().setFromCenterAndSize(center, new Vector3(width + .5, 4, width + .5)));
  }
  const matrix = new Matrix4(), bounds = new Box3();
  chunk.root.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    const { wind, foliage, bark } = assets.materials;
    if (![wind, foliage, bark].includes(mesh.material) && mesh.geometry !== assets.shapes.crown) return;
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
      assert.ok(!clearance.some(box => box.intersectsBox(bounds)), `${mesh.name} overhangs the bridge`);
    }
  });
  chunk.dispose();
});

test('the Sun Garden to Canopy Council bridge passes cleanly between the Great Tree canopies', () => {
  const { chunk, collisions } = buildingScene(b => {
    heartwood(b);
    sun(b);
  });
  const start = new Vector3(-13, 27, -20), end = new Vector3(-5.5, 32, -8.5), arch = -.8, width = 2.6;
  const clearance = [];
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    const center = start.clone().lerp(end, t);
    center.y += arch * Math.sin(Math.PI * t) + 2;
    clearance.push(new Box3().setFromCenterAndSize(center, new Vector3(width + .5, 4, width + .5)));
  }
  const matrix = new Matrix4(), box = new Box3(), center = new Vector3();
  let swCrowns = 0, northCrowns = 0;
  chunk.root.traverse(mesh => {
    if (!mesh.isInstancedMesh || !['bough:bark', 'crown:canopy', 'sheet:foliage'].includes(mesh.name)) return;
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
      assert.ok(!clearance.some(c => c.intersectsBox(box)), `${mesh.name} intersects the Sun Garden bridge`);
      if (mesh.name === 'crown:canopy') {
        box.getCenter(center);
        if (center.x < -5 && center.z > -4 && center.y > 24) swCrowns++;
        if (center.z < -16 && center.y > 22) northCrowns++;
      }
    }
  });
  assert.ok(swCrowns >= 10, `expected lush SW canopy beside bridge, got ${swCrowns}`);
  assert.ok(northCrowns >= 10, `expected lush north canopy beside bridge, got ${northCrowns}`);
  let feet = start.y;
  for (let i = 0; i <= 160; i++) {
    const t = 1 - Math.abs(80 - i) / 80;
    const x = start.x + (end.x - start.x) * t, z = start.z + (end.z - start.z) * t;
    const y = collisions.floor(x, z, feet);
    assert.ok(Math.abs(y - feet) < .42, `step at ${x}, ${z}`);
    assert.ok(!collisions.blocked(x, y, z), `blocked at ${x}, ${z}`);
    feet = y;
  }
  chunk.dispose();
});

test('sprinting downhill and steering into either Starlight Hall railing stays on the bridge', () => {
  const { movement, chunk } = buildingScene(orchard);
  const { start, end } = windleaf.bridge;
  const yaw = Math.atan2(end[0] - start[0], end[2] - start[2]), dx = Math.sin(yaw), dz = Math.cos(yaw);
  for (const side of [-1, 1]) {
    movement.travel({ at: [end[0] + dx * .5 + dz * .6 * side, end[1], end[2] + dz * .5 - dx * .6 * side], yaw, pitch: 0 });
    movement.flying = false;
    movement.keys = new Set(['KeyW', 'ShiftLeft']);
    for (let i = 0; i < 50; i++) {
      if (i === 14) movement.keys.add(side > 0 ? 'KeyD' : 'KeyA');
      movement.move(.02);
      const { x, z } = movement.position;
      assert.ok(Math.abs((x - start[0]) * dz - (z - start[2]) * dx) < 1);
    }
    assert.ok(movement.position.y < 14, 'the upper landing must not block the descent');
  }
  chunk.dispose();
});

test('market ramp can be walked both ways without hitting pilings or stepping off a ledge', () => {
  const chunk = new InstanceManager(assets, true);
  heartwood(chunk);
  const collisions = new CollisionManager();
  collisions.register(chunk.shapes);
  let feet = 7;
  for (let i = 0; i <= 200; i++) {
    const t = 1 - Math.abs(100 - i) / 100, x = 15 + 3 * t, z = 10.6 + 8.4 * t;
    const y = collisions.floor(x, z, feet);
    assert.ok(Math.abs(y - feet) < .4);
    assert.ok(!collisions.blocked(x, y, z));
    feet = y;
  }
  assert.equal(feet, 7);
  const yaw = Math.atan2(3, 8.4);
  for (let d = 0; d <= .4; d += .02) {
    const x = 15 - .81 * Math.cos(yaw) - d * Math.sin(yaw);
    const z = 10.6 + .81 * Math.sin(yaw) - d * Math.cos(yaw);
    assert.equal(collisions.floor(x, z, 7), 7, 'gap at the outer corner of the market landing');
  }
  assert.ok(collisions.floor(15, 7, 0) < 2, 'underpass should not snap onto the market deck');
});

test('changing direction mid-stream evicts obsolete actions, obstacles and geometry', async t => {
  globalThis.requestAnimationFrame = setImmediate;
  t.after(() => { delete globalThis.requestAnimationFrame; });
  const scene = new Scene(), collisions = new CollisionManager(), actions = new InteractionManager();
  const chunks = new ChunkManager(scene, assets, collisions, actions);
  const entry = new Vector3(...village.at);
  await chunks.follow(entry);
  actions.activate(entry);
  assert.equal(actions.nearest(entry).label, 'Close Dewdrop House');
  const start = new Vector3(...sites[0].at);
  await chunks.follow(start);
  assert.ok(collisions.blocked(-14, 4, -.5));
  actions.activate(start);
  assert.ok(actions.focused);
  const initial = chunks.loaded.get('0,1');
  let released = false;
  initial.root.children[0].geometry.addEventListener('dispose', () => { released = true; });
  await Promise.all([chunks.follow({ x: 21, z: 21 }), chunks.follow({ x: -115, z: -115 })]);
  assert.ok(released);
  assert.equal(actions.focused, null);
  assert.equal(actions.actions.size, 0);
  assert.equal(collisions.blocked(-14, 4, -.5), false);
  assert.equal(scene.children.length, 25);
  assert.equal([...chunks.loaded.values()].filter(chunk => chunk.detailed).length, 9);
  await chunks.follow(start);
  assert.ok(actions.nearest(start));
  assert.ok(collisions.blocked(-14, 4, -.5));
  await chunks.follow(entry);
  assert.equal(actions.nearest(entry).label, 'Close Dewdrop House');
  assert.ok(!collisions.blocked(-14, 4, 4.35));
  assert.equal(actions.nearest(new Vector3(-16.25, 4, 7.2)).label, 'Open Pearl Dome');
});

test('settlement streams cross chunk seams with water, one waterfall per source and walkable bridges', async t => {
  globalThis.requestAnimationFrame = setImmediate;
  t.after(() => { delete globalThis.requestAnimationFrame; });
  const collisions = new CollisionManager();
  const chunks = new ChunkManager(new Scene(), assets, collisions, new InteractionManager());
  for (const id of ['moon', 'petal']) {
    const { at, water } = settlements.find(site => site.id === id);
    await chunks.follow(new Vector3(...(id === 'moon' ? moonlightVillage.at : at)));
    assert.ok(water.streams.length > 1 && water.falls.length >= 2 && water.bridges.length >= 2);
    for (const { points } of water.streams) {
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1], [bx, bz] = points[i];
        for (let step = 0; step <= 12; step++) {
          const x = ax + (bx - ax) * step / 12, z = az + (bz - az) * step / 12;
          assert.ok(bank(x, z) < 0 && ground(x, z) < 0, `dry stream at ${x}, ${z}`);
          const chunk = chunks.loaded.get(key(cell(x), cell(z)));
          assert.equal(chunk.root.children.filter(m => m.name === 'river-surface').length, 1);
        }
      }
    }
    for (const { x, z, run, height, chunk } of water.falls) {
      assert.ok(ground(x, z + run) < 0);
      const owner = chunks.loaded.get(chunk);
      const lip = new Vector3(x, 0, z);
      assert.equal(owner.root.children.filter(m => m.name === 'waterfall' && m.position.equals(lip)).length, 1);
      assert.ok(owner.sounds.some(s => s.type === 'water' && s.distance(new Vector3(x, height, z)) < .01));
    }
    for (const { start, end, toPlaza } of water.bridges) {
      let feet = start[1], overWater = false;
      const a = new Vector3(...start), target = new Vector3(...(toPlaza ? at : end));
      for (let i = 0; i <= 400; i++) {
        const p = a.clone().lerp(target, 1 - Math.abs(i - 200) / 200);
        p.y = collisions.floor(p.x, p.z, feet);
        assert.ok(!collisions.blocked(...p) && Math.abs(feet - p.y) < .42, `blocked crossing at ${p.toArray()}`);
        if (bank(p.x, p.z) < 0) {
          assert.ok(p.y > 0, `missing bridge at ${p.toArray()}`);
          overWater = true;
        }
        feet = p.y;
      }
      assert.ok(overWater);
    }
  }
  for (const chunk of chunks.loaded.values()) chunk.dispose();
  assert.equal(collisions.cells.size, 0);
});

test('Mushroom Village bridges are walkable both ways and its Mother Mooncap and spring seat work', () => {
  const moon = settlements.find(s => s.id === 'moon');
  const { chunk, collisions, actions, movement, advance, sync } = buildingScene(b => {
    moonlight(b);
    buildSettlement(b, moon, '-2,-2');
  });
  movement.travel(moonlightVillage);
  sync();
  for (const { start, end } of moonlightVillage.bridges) {
    let feet = start[1];
    for (let i = 0; i <= 160; i++) {
      const t = 1 - Math.abs(80 - i) / 80;
      const x = start[0] + (end[0] - start[0]) * t, z = start[2] + (end[2] - start[2]) * t;
      const y = collisions.floor(x, z, feet);
      assert.ok(Math.abs(y - feet) < .42);
      assert.ok(!collisions.blocked(x, y, z));
      feet = y;
    }
  }
  for (const [ax, az, bx, bz] of [[-72, -64.8, -66, -64.8], [-71, -64, -67, -66]]) {
    let feet = collisions.floor(ax, az, 2);
    for (let i = 0; i <= 80; i++) {
      const t = i / 80, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      const y = collisions.floor(x, z, feet);
      assert.ok(Math.abs(y - feet) < .42, `step at ${x}, ${z}`);
      assert.ok(!collisions.blocked(x, y, z), `blocked at ${x}, ${z}`);
      feet = y;
    }
  }

  const p = movement.position;
  movement.flying = false;
  p.set(-84.2, ground(-84.2, -69.5), -69.5);
  sync();
  assert.equal(actions.nearest(p).label, 'Calm mooncap spores');
  const spores = chunk.root.getObjectByName('mooncap-spores');
  assert.ok(spores.visible);
  actions.activate(p);
  assert.equal(spores.visible, false);
  assert.equal(actions.nearest(p).label, 'Awaken mooncap spores');
  movement.travel(village);
  sync();
  assert.equal(spores.parent, null);
  p.set(-84.2, ground(-84.2, -69.5), -69.5);
  sync();
  assert.equal(actions.nearest(p).label, 'Awaken mooncap spores');
  actions.activate(p);
  const restored = chunk.root.getObjectByName('mooncap-spores');
  const spin = restored.rotation.y;
  advance(10);
  assert.ok(restored.rotation.y > spin);

  p.set(-74.6, ground(-74.6, -66.8), -66.8);
  const standing = p.clone();
  assert.equal(actions.nearest(p).label, 'Sit by Moonlit Spring');
  actions.activate(p);
  movement.keys.add('KeyW');
  advance(10);
  assert.deepEqual(p, standing);
  assert.equal(actions.focused.returnLabel, 'Stand up');
  actions.activate(p);
  movement.keys.clear();
  chunk.dispose();
});

test('Q raises the explorer and E lowers it only in flight', () => {
  const movement = new Movement(new Scene(), new PerspectiveCamera(), assets, new CollisionManager(), new InteractionManager());
  for (const key of ['KeyQ', 'KeyE']) {
    movement.travel({ at: [0, 20, 0], pitch: 0 });
    movement.keys = new Set([key]);
    movement.move(.05);
    assert.ok(key === 'KeyQ' ? movement.position.y > 20 : movement.position.y < 20);
    movement.flying = false;
    movement.position.y = 0;
    movement.move(.05);
    assert.equal(movement.position.y, 0);
  }
});

test('camera-relative diagonal running is normalized and inspection freezes movement', () => {
  const interactions = new InteractionManager();
  const movement = new Movement(new Scene(), new PerspectiveCamera(), assets, new CollisionManager(), interactions);
  movement.travel({ at: [0, 20, 0], yaw: Math.PI / 2, pitch: 0 });
  movement.keys = new Set(['KeyW', 'KeyD', 'ShiftLeft']);
  for (let i = 0; i < 120; i++) movement.update(1 / 60, i / 60);
  assert.ok(Math.abs(movement.velocity.length() - 6) < .001);
  assert.ok(movement.position.x < 0 && movement.position.z < 0);
  const position = movement.position.clone();
  const eye = new Vector3(0, 24, 5);
  interactions.register([{ position, radius: 2, eye, target: new Vector3() }]);
  interactions.activate(position);
  movement.update(.05, 2);
  assert.deepEqual(movement.position, position);
  assert.deepEqual(movement.camera.position, eye);
});

test('Council Dome has four chairs, all buildings stay clear of exterior clutter, and residences allow collision-free center lying down', async () => {
  const verifyReclineBody = (room, collisions, focus) => {
    const fx = Math.sin(focus.yaw), fz = Math.cos(focus.yaw);
    const sx = Math.cos(focus.yaw), sz = -Math.sin(focus.yaw);
    for (const along of [-.92, -.58, -.24, .1, .44]) {
      for (const across of [-.42, 0, .42]) {
        const px = focus.seat.x + fx * along + sx * across;
        const pz = focus.seat.z + fz * along + sz * across;
        assert.ok(room.footprint(px - room.x, pz - room.z, -.1), `${room.name} body point outside footprint`);
        assert.ok(!collisions.blocked(px, focus.seat.y + .08, pz, .12, .5), `${room.name} body point blocked`);
      }
    }
    assert.ok(collisions.indoors(focus.eye), `${room.name} eye indoors`);
    assert.ok(!collisions.blocked(focus.eye.x, focus.eye.y - .35, focus.eye.z, .16, .6), `${room.name} eye unblocked`);
  };

  // 1. Council Dome chairs & pendant (civic building, not a residence -> cannot recline)
  {
    const { chunk, actions, collisions, movement, sync } = buildingScene(heartwood);
    const domeRecipe = canopyCouncil.buildings[0];
    movement.position.set(domeRecipe.x, domeRecipe.y + .16, domeRecipe.z);
    sync();
    const { room } = chunk.buildings.find(b => b.room.id === domeRecipe.id);
    const chairs = [...actions.actions].filter(a => a.label === 'Join the council' && room.inside(a.position));
    assert.equal(chairs.length, 4);
    for (const c of chairs) {
      assert.ok(room.inside(c.seat));
      assert.ok(room.inside(c.eye));
      assert.ok(!collisions.blocked(c.eye.x, c.eye.y - .35, c.eye.z, .16, .6));
      assert.ok(!collisions.blocked(c.seat.x, c.seat.y, c.seat.z + (c.seat.z > domeRecipe.z ? .9 : -.9), .15, .5)
        || !collisions.blocked(c.seat.x + (c.seat.x > domeRecipe.x ? .9 : -.9), c.seat.y, c.seat.z, .15, .5));
    }
    const lamps = [...actions.actions].filter(a => a.label === 'Turn off pendant' && room.inside(a.position));
    assert.equal(lamps.length, 1);

    movement.position.set(domeRecipe.x, domeRecipe.y + .16, domeRecipe.z + 2.6);
    movement.flying = false;
    movement.fallSpeed = 0;
    assert.equal(movement.canRecline(), false, 'Council Dome is civic, not residential');
    assert.equal(movement.recline(), false, 'Council Dome cannot recline');

    // 2. Residences (Dewdrop House & smallest world residence Peach Cottage) recline in open center even when standing by bench
    for (const r of [village.buildings[0], market.buildings[1]]) {
      const { room: homeRoom } = chunk.buildings.find(b => b.room.x === r.x && b.room.z === r.z);
      const nearBench = homeRoom.pos(0, homeRoom.sill, -homeRoom.rz * .66 + .62);
      movement.position.copy(nearBench);
      sync();
      movement.flying = true;
      movement.fallSpeed = 0;
      movement.interactions.focused = null;
      assert.equal(movement.canRecline(), false, `${r.name} flying`);
      movement.flying = false;
      assert.equal(movement.canRecline(), true, `${r.name} standing indoors`);
      assert.equal(movement.recline(), true, `${r.name} recline`);
      const focus = movement.interactions.focused;
      assert.equal(focus.recline, true);
      verifyReclineBody(homeRoom, collisions, focus);
      movement.update(1 / 60, 0);
      assert.equal(movement.avatar.root.rotation.x, -Math.PI / 2);
      actions.activate(movement.position);
      assert.equal(movement.interactions.focused, null);
      movement.update(1 / 60, 1 / 60);
      assert.equal(movement.avatar.root.rotation.x, 0);
    }

    // Outdoors cannot recline
    movement.position.set(-14, 4, 9);
    movement.flying = false;
    assert.equal(movement.canRecline(), false);
    assert.equal(movement.recline(), false);
    chunk.dispose();
  }

  // Generated home floor lie-down
  {
    const dewSite = settlements.find(s => s.id === 'dew');
    const homeRecipe = dewSite.buildings.find(b => b.role === 'home');
    const { chunk, actions, collisions, movement, sync } = buildingScene(b => buildSettlement(b, dewSite, homeRecipe.chunk));
    const { room } = chunk.buildings.find(b => b.room.id === homeRecipe.id);
    movement.position.copy(room.pos(0, room.sill, -room.rz * .66 + .62));
    sync();
    movement.flying = false;
    movement.fallSpeed = 0;
    assert.equal(movement.canRecline(), true, homeRecipe.name);
    assert.equal(movement.recline(), true, homeRecipe.name);
    verifyReclineBody(room, collisions, movement.interactions.focused);
    movement.update(1 / 60, 0);
    assert.equal(movement.avatar.root.rotation.x, -Math.PI / 2);
    actions.activate(movement.position);
    assert.equal(movement.interactions.focused, null);
    chunk.dispose();
  }

  // Tiny 2.4x2.4 drop still rotates sideways only if clear; blocked center or cramped sides cannot recline
  {
    const { chunk, movement, collisions, sync } = buildingScene(b =>
      house(b, { name: 'Tiny', kind: 'drop', x: 0, y: 0, z: 0, width: 2.4, depth: 2.4, height: 3.5 }));
    const { room } = chunk.buildings[0];
    movement.position.copy(room.pos(0, room.sill, .5));
    sync();
    movement.flying = false;
    movement.fallSpeed = 0;
    assert.equal(movement.canRecline(), true, 'tiny 2.4x2.4 drop sideways fits');
    assert.equal(movement.recline(), true, 'tiny 2.4x2.4 drop recline');
    verifyReclineBody(room, collisions, movement.interactions.focused);
    chunk.dispose();
  }
  for (const [label, recipe, blockers] of [
    ['blocked center Dewdrop', { name: 'Cluttered', kind: 'drop', x: 0, y: 0, z: 0, width: 4.2, depth: 4, height: 5.7 },
      [{ x: 0, z: .4, radius: .6, extent: .6, base: 0, top: 1 }]],
    ['cramped 2.4x2.4 with side clutter', { name: 'Cramped', kind: 'drop', x: 0, y: 0, z: 0, width: 2.4, depth: 2.4, height: 3.5 },
      [{ x: -.72, z: .2, radius: .28, extent: .28, base: 0, top: 1 }, { x: .72, z: .2, radius: .28, extent: .28, base: 0, top: 1 }]]
  ]) {
    const { chunk, movement, sync } = buildingScene(b => {
      house(b, recipe);
      for (const blocker of blockers) b.shapes.push(blocker);
    });
    const { room } = chunk.buildings[0];
    movement.position.copy(room.pos(0, room.sill, .8));
    sync();
    movement.flying = false;
    movement.fallSpeed = 0;
    assert.equal(movement.canRecline(), false, label);
    assert.equal(movement.recline(), false, label);
    chunk.dispose();
  }

  // 3. Zero intruding exterior clutter across all 71 buildings in fine & coarse chunks
  const clutterNames = new Set([
    'crown:canopy', 'sheet:foliage', 'grass:wind', 'leaf:wind', 'leaf:petal',
    'bud:glow', 'stone:solid', 'bough:bark', 'bough:solid', 'box:solid'
  ]);
  const world = { collisions: new CollisionManager(), interactions: new InteractionManager(), buildingStates: new Map() };
  const rooms = [], chunks = [], needed = new Set();
  for (let i = cell(bounds.west); i <= cell(bounds.east); i++) {
    for (let j = cell(bounds.north); j <= cell(bounds.south); j++) {
      const id = key(i, j);
      if (regions[id] || settlements.some(s => s.chunk === id || s.buildings.some(b => b.chunk === id))) {
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) needed.add(key(i + di, j + dj));
      }
    }
  }
  for (const id of needed) {
    const [i, j] = id.split(',').map(Number);
    for (const detailed of [true, false]) {
      const chunk = new InstanceManager(assets, detailed);
      terrain(chunk, i * SIZE, j * SIZE);
      landscape(chunk, i * SIZE, j * SIZE);
      if (detailed) {
        if (regions[id]) (await regions[id]()).build(chunk);
        for (const site of settlements) buildSettlement(chunk, site, id);
      }
      chunk.mount(world);
      if (detailed) for (const b of chunk.buildings) if (b.room.footprint) rooms.push(b.room);
      chunks.push({ id: `${id}:${detailed ? 'fine' : 'coarse'}`, chunk });
    }
  }
  assert.equal(rooms.length, 82);
  const matrix = new Matrix4(), box = new Box3(), hits = [];
  for (const { id, chunk } of chunks) {
    for (const child of chunk.root.children) {
      if (!child.isInstancedMesh || !clutterNames.has(child.name)) continue;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      for (let k = 0; k < child.count; k++) {
        child.getMatrixAt(k, matrix);
        box.copy(child.geometry.boundingBox);
        if (child.material === assets.materials.wind) {
          const sway = assets.windAmplitude * box.max.y;
          box.min.x -= sway;
          box.max.x += sway;
        }
        box.applyMatrix4(matrix);
        for (const room of rooms) {
          if (box.max.y <= room.y + .06 || box.min.y >= room.y + room.height) continue;
          const maxR = Math.hypot(room.rx, room.rz) + .4;
          const cx = Math.max(box.min.x, Math.min(room.x, box.max.x));
          const cz = Math.max(box.min.z, Math.min(room.z, box.max.z));
          if (Math.hypot(cx - room.x, cz - room.z) > maxR) continue;
          let inside = false;
          if (child.name.startsWith('bough:') || child.name === 'stone:solid') {
            // Check oriented volume inside the building so diagonal exterior AABBs don't false-positive.
            const inv = matrix.clone().invert();
            const probe = new Vector3();
            const isBough = child.name.startsWith('bough:');
            const x0 = Math.max(box.min.x, room.x - room.rx), x1 = Math.min(box.max.x, room.x + room.rx);
            const y0 = Math.max(box.min.y, room.y + .06), y1 = Math.min(box.max.y, room.y + room.height);
            const z0 = Math.max(box.min.z, room.z - room.rz), z1 = Math.min(box.max.z, room.z + room.rz);
            for (let u = 0; u <= 6 && !inside; u++) {
              for (let v = 0; v <= 6 && !inside; v++) {
                for (let w = 0; w <= 6 && !inside; w++) {
                  probe.set(x0 + (x1 - x0) * u / 6, y0 + (y1 - y0) * v / 6, z0 + (z1 - z0) * w / 6);
                  if (!room.footprint(probe.x - room.x, probe.z - room.z, 0)) continue;
                  probe.applyMatrix4(inv);
                  if (isBough ? Math.abs(probe.y) <= .5 && Math.hypot(probe.x, probe.z) <= 1 : probe.length() <= 1) {
                    inside = true;
                  }
                }
              }
            }
          } else {
            for (let u = 0; u <= 6 && !inside; u++) {
              for (let v = 0; v <= 6 && !inside; v++) {
                const px = box.min.x + (box.max.x - box.min.x) * u / 6;
                const pz = box.min.z + (box.max.z - box.min.z) * v / 6;
                if (room.footprint(px - room.x, pz - room.z, .04)) inside = true;
              }
            }
            if (!inside && room.x >= box.min.x && room.x <= box.max.x && room.z >= box.min.z && room.z <= box.max.z) inside = true;
          }
          if (inside) hits.push(`${room.name || room.id} [${room.id}] <- ${child.name} (${id})`);
        }
      }
    }
  }
  for (const { chunk } of chunks) chunk.dispose();
  assert.deepEqual(hits, []);
});

test('explorer can sit anywhere within 1 m of ground or bridge keeping exact facing, and cannot move or fly until standing up', () => {
  const { chunk, collisions, actions, movement, advance } = buildingScene(b => {
    heartwood(b);
  });

  // Dry ground at Dewdrop Village deck (x=-14, z=6.4, deck y=4)
  movement.travel({ at: [-14, 4, 6.4], yaw: .8, pitch: .1 });
  movement.avatar.root.rotation.y = 1.25;
  movement.flying = false;
  assert.equal(movement.canSit(), true);
  assert.equal(movement.sit(), true);
  assert.equal(actions.focused.spotSit, true);
  assert.equal(actions.focused.yaw, 1.25);
  assert.equal(actions.focused.seat.x, -14);
  assert.equal(actions.focused.seat.z, 6.4);
  assert.equal(movement.flying, false);

  // Walking keys and velocity do not move the seated explorer; camera orbit works freely.
  const seatedPos = movement.position.clone();
  const initialYaw = movement.seatView?.yaw ?? movement.yaw;
  movement.keys.add('KeyW');
  movement.keys.add('KeyD');
  movement.dragView(-120, 40);
  movement.zoomView(-1.5);
  advance(15);
  assert.deepEqual(movement.position, seatedPos);
  assert.equal(movement.avatar.root.rotation.y, 1.25);
  assert.equal(movement.flying, false);
  assert.notEqual(movement.seatView.yaw, initialYaw);
  const orbitedYaw = movement.seatView.yaw;
  const orbitedPitch = movement.seatView.pitch;

  // Standing up clears focus, keeps orbited camera angles, and restores normal WASD movement.
  assert.equal(movement.standUp(), true);
  assert.equal(actions.focused, null);
  assert.equal(movement.yaw, orbitedYaw);
  assert.equal(movement.pitch, orbitedPitch);
  movement.keys = new Set(['KeyW']);
  advance(20);
  assert.ok(movement.position.distanceTo(seatedPos) > .1);
  movement.keys.clear();

  // Hovering > 1 m above ground cannot sit.
  const groundY = collisions.floor(-35, 6, 10);
  movement.travel({ at: [-35, groundY + 1.5, 6], yaw: 0, pitch: 0 });
  assert.equal(movement.canSit(), false);
  assert.equal(movement.sit(), false);

  // Open water with no bridge cannot sit (Moondew Creek).
  assert.ok(bank(4, 16) < 0);
  movement.travel({ at: [4, .4, 16], yaw: 0, pitch: 0 });
  assert.equal(movement.canSit(), false);
  assert.equal(movement.sit(), false);

  // Hovering within 1 m above a bridge over water CAN sit and snaps onto the bridge deck.
  const bridgeChunk = new InstanceManager(assets, true);
  bridge(bridgeChunk, { start: [0, 2, 16], end: [8, 2, 16], arch: 0, width: 3 });
  const unregisterBridge = collisions.register(bridgeChunk.shapes);
  movement.travel({ at: [4, 2.75, 16], yaw: -.5, pitch: 0 });
  movement.avatar.root.rotation.y = Math.PI - .5;
  assert.equal(movement.canSit(), true);
  assert.equal(movement.sit(), true);
  assert.equal(movement.position.y, 2);
  assert.equal(actions.focused.yaw, Math.PI - .5);
  assert.equal(movement.standUp(), true);
  unregisterBridge();
  bridgeChunk.dispose();

  chunk.dispose();
});

test('all five regions have 15-30 talking elves with unique voices and clips, plus new mesas, terraces, waterfalls and meditation cushions', () => {
  // 1. All 106 unique natural voice mp3 files exist, are non-empty, timeless, and diverse per region.
  assert.equal(elfDialogue.length, 106);
  const seenIds = new Set(), seenText = new Set(), gendersByRegion = new Map();
  const avgRate = new Map();
  for (const entry of elfDialogue) {
    assert.ok(!seenIds.has(entry.id), `duplicate elf id ${entry.id}`);
    seenIds.add(entry.id);
    assert.ok(!seenText.has(entry.text), `duplicate elf text: ${entry.text}`);
    seenText.add(entry.text);
    assert.ok(entry.text.length > 10 && entry.text.length <= 96, entry.text);
    assert.ok(!/\bgood\s+(morning|afternoon|evening|night)\b|\bmorning!|\btonight\b/i.test(entry.text),
      `time-specific greeting: ${entry.text}`);
    const filePath = new URL(entry.file);
    assert.ok(existsSync(filePath), `missing voice clip ${entry.file}`);
    assert.ok(statSync(filePath).size > 2048, `voice clip too small ${entry.file}`);
    if (!gendersByRegion.has(entry.region)) gendersByRegion.set(entry.region, new Set());
    gendersByRegion.get(entry.region).add(entry.gender);
    const rate = parseFloat(entry.rate);
    const arr = avgRate.get(entry.region) ?? [];
    arr.push(rate);
    avgRate.set(entry.region, arr);
  }
  for (const region of ['forest', 'moon', 'desert', 'wetland', 'valley']) {
    const genders = gendersByRegion.get(region);
    assert.ok(genders.has('male') && genders.has('female') && genders.has('child'),
      `${region} should mix male/female/child voices, got ${[...genders]}`);
  }
  const mean = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
  assert.ok(mean(avgRate.get('wetland')) < mean(avgRate.get('desert')));
  assert.ok(mean(avgRate.get('desert')) < mean(avgRate.get('forest')));
  assert.ok(mean(avgRate.get('forest')) < mean(avgRate.get('moon')));
  assert.ok(mean(avgRate.get('moon')) < mean(avgRate.get('valley')));

  // 2. Soft chimes synthesized without errors.
  const sounds = makeSounds({
    createBuffer: (_channels, length, sampleRate) => {
      const data = new Float32Array(length);
      return { length, sampleRate, getChannelData: () => data };
    }
  });
  assert.equal(sounds.chimes.length, 3);

  // 3. Elf counts per region (15-30 each) with ZERO duplicate lines across the entire world.
  const worldLines = new Set();
  const countElves = buildFn => {
    const { chunk } = buildingScene(buildFn);
    const count = chunk.elves.length;
    for (const elf of chunk.elves) {
      const info = elf.userData.elf;
      assert.ok(info?.name && info?.text && info?.file);
      assert.ok(!worldLines.has(info.text), `duplicate world elf text: ${info.text}`);
      worldLines.add(info.text);
    }
    chunk.dispose();
    return count;
  };
  const dewCount = countElves(b => { heartwood(b); orchard(b); sun(b); forest(b); bloom(b); });
  const moonCount = countElves(moonlight);
  const saguaroCount = countElves(saguaro);
  const skyCount = countElves(lakes);
  const valleyCount = countElves(valley);
  assert.ok(dewCount >= 25 && dewCount <= 30, `Dewdrop elf count ${dewCount}`);
  assert.ok(moonCount >= 15 && moonCount <= 30, `Moonlight elf count ${moonCount}`);
  assert.ok(saguaroCount >= 15 && saguaroCount <= 30, `Saguaro elf count ${saguaroCount}`);
  assert.ok(skyCount >= 15 && skyCount <= 30, `Sky Lakes elf count ${skyCount}`);
  assert.ok(valleyCount >= 15 && valleyCount <= 30, `Flower Valley elf count ${valleyCount}`);
  assert.equal(worldLines.size, 106);

  // 4. Sky Lakes: 4 meditation pavilions with 3 unblocked cushions each + 6 waterfalls.
  {
    const { chunk, actions, collisions, movement, sync } = buildingScene(lakes);
    assert.equal(chunk.root.children.filter(m => m.name === 'waterfall').length, 6);
    for (const recipe of skyMeditation) {
      movement.position.set(recipe.x, recipe.y + .16, recipe.z);
      sync();
      const { room } = chunk.buildings.find(b => b.room.id === recipe.id);
      const cushions = [...actions.actions].filter(a => a.label === 'Meditate on flower cushion' && room.inside(a.position));
      assert.equal(cushions.length, 3, recipe.name);
      for (const c of cushions) {
        assert.ok(room.inside(c.seat), `${recipe.name} seat inside`);
        assert.ok(room.inside(c.eye), `${recipe.name} eye inside`);
        assert.ok(!collisions.blocked(c.eye.x, c.eye.y - .35, c.eye.z, .16, .6), `${recipe.name} eye clear`);
      }
    }
    chunk.dispose();
  }

  // 5. Saguaro: Mesa Sun Garden inspect action + Red Rock Council with 4 chairs + walkable bridge.
  {
    const { chunk, actions, collisions, movement, sync } = buildingScene(saguaro);
    assert.ok([...actions.actions].some(a => a.label === 'Inspect Mesa Sun'));
    const council = saguaroMesas.buildings[0];
    movement.position.set(council.x, council.y + .16, council.z);
    sync();
    const { room } = chunk.buildings.find(b => b.room.id === council.id);
    const chairs = [...actions.actions].filter(a => a.label === 'Join the council' && room.inside(a.position));
    assert.equal(chairs.length, 4);
    for (const c of chairs) {
      assert.ok(room.inside(c.seat) && room.inside(c.eye));
    }
    const { start, end } = saguaroMesas.bridge;
    let feet = start[1];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80, x = start[0] + (end[0] - start[0]) * t, z = start[2] + (end[2] - start[2]) * t;
      const y = collisions.floor(x, z, feet);
      assert.ok(Math.abs(y - feet) < .42 && !collisions.blocked(x, y, z));
      feet = y;
    }
    chunk.dispose();
  }

  // 6. Flower Valley: Blossom Assembly Hall (4 chairs) & Starbloom Performance Hall (4 seats).
  {
    const { chunk, actions, collisions, movement, sync } = buildingScene(valley);
    const assembly = valleyTerraces.assembly.buildings[0];
    movement.position.set(assembly.x, assembly.y + .16, assembly.z);
    sync();
    const aRoom = chunk.buildings.find(b => b.room.id === assembly.id).room;
    assert.equal([...actions.actions].filter(a => a.label === 'Join the council' && aRoom.inside(a.position)).length, 4);

    const perf = valleyTerraces.performance.buildings[0];
    movement.position.set(perf.x, perf.y + .16, perf.z);
    sync();
    const pRoom = chunk.buildings.find(b => b.room.id === perf.id).room;
    const seats = [...actions.actions].filter(a => a.label === 'Watch performance' && pRoom.inside(a.position));
    assert.equal(seats.length, 4);
    for (const c of seats) {
      assert.ok(pRoom.inside(c.seat) && pRoom.inside(c.eye));
      assert.ok(!collisions.blocked(c.eye.x, c.eye.y - .35, c.eye.z, .16, .6));
    }
    chunk.dispose();
  }
});
