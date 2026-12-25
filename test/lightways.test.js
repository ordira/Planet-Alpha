import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { CollisionManager } from '../engine/CollisionManager.js';
import { InstanceManager } from '../engine/InstanceManager.js';
import { InteractionManager } from '../engine/InteractionManager.js';
import { Movement } from '../engine/Movement.js';
import { buildSettlement } from '../generators/architecture.js';
import { landscape } from '../generators/botany.js';
import { buildLightways } from '../generators/lightways.js';
import { ground, regions, settlements, sites, SIZE, village } from '../world/geography.js';
import { departures, hubs, lines, stations, trunkRadius } from '../world/lightways.js';
import { flowerRail, flowerStops } from '../world/flowerRail.js';
import { build as valley } from '../regions/valley.js';

const assets = new AssetManager();

function explorer() {
  const scene = new Scene(), camera = new PerspectiveCamera();
  const collisions = new CollisionManager(), interactions = new InteractionManager();
  const movement = new Movement(scene, camera, assets, collisions, interactions);
  const world = { scene, camera, collisions, interactions, movement, assets, buildingStates: new Map() };
  world.animate = buildLightways(world);
  return world;
}

test('both levels of foliage leave 1.5 m around every current, including wind extremes', async () => {
  const paths = lines.flatMap(route => route.legs.filter(leg => !route.trunk || leg.direction > 0).map(leg => {
    const points = leg.curve.getSpacedPoints(Math.ceil(leg.length * 10)).filter(p =>
      Math.abs(p.x + 20) < 108 && Math.abs(p.z + 20) < 108);
    return { points, bounds: new Box3().setFromPoints(points).expandByScalar(1.5), leg, route };
  }));
  const matrix = new Matrix4(), box = new Box3();
  function inspect(mesh) {
    if (!mesh.isInstancedMesh || !['crown:canopy', 'sheet:foliage', 'leaf:wind', 'grass:wind'].includes(mesh.name)) return;
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      box.copy(mesh.geometry.boundingBox);
      if (mesh.material === assets.materials.wind) {
        box.min.x -= assets.windAmplitude * box.max.y;
        box.max.x += assets.windAmplitude * box.max.y;
      }
      box.applyMatrix4(matrix);
      for (const { points, bounds, leg, route } of paths) {
        if (!bounds.intersectsBox(box)) continue;
        const hit = points.find(p => box.distanceToPoint(p) < 1.5);
        assert.ok(!hit, `${mesh.name} on ${route.id} from ${leg.from.name} at ${hit?.toArray()}`);
      }
    }
  }
  const world = explorer();
  for (const detailed of [false, true]) {
    for (let i = -2; i <= 1; i++) {
      for (let j = -2; j <= 1; j++) {
        const id = `${i},${j}`, chunk = new InstanceManager(assets, detailed);
        landscape(chunk, i * SIZE, j * SIZE);
        if (detailed) {
          if (regions[id]) (await regions[id]()).build(chunk);
          for (const site of settlements) buildSettlement(chunk, site, id);
        }
        chunk.mount(world);
        for (const building of chunk.buildings) building.update(chunk, building.room, world);
        chunk.root.traverse(inspect);
        chunk.dispose();
      }
    }
  }
});

test('both currents clear the landscape, guardrails and occupied buildings, with walkable stops', async () => {
  const world = explorer(), { collisions } = world;
  for (const i of [-9, -8, -7, -6, -2, -1, 0, 1, 6, 7, 8, 9]) {
    const rows = Math.abs(i) > 2 ? [6, 7, 8, 9] : [-2, -1, 0, 1];
    if (i >= 6 && i <= 8) rows.push(-3, -2, -1);
    for (const j of rows) {
      const id = `${i},${j}`, chunk = new InstanceManager(assets, true);
      landscape(chunk, i * SIZE, j * SIZE);
      if (regions[id]) (await regions[id]()).build(chunk);
      for (const site of settlements) buildSettlement(chunk, site, id);
      chunk.mount(world);
      for (const building of chunk.buildings) building.update(chunk, building.room, world);
    }
  }
  for (const { position: p, name } of stations) {
    assert.equal(collisions.floor(p.x, p.z, p.y), p.y, name);
    assert.ok(!collisions.blocked(...p), name);
  }
  for (const site of sites) {
    world.movement.travel(site);
    const station = world.movement.nearbyStation();
    assert.ok(station, site.name);
    for (const choice of departures(station)) {
      world.movement.travel(site);
      assert.ok(world.movement.board(choice, 0), `${site.name} -> ${choice.route.id}`);
    }
  }
  const blocked = [];
  for (const route of lines) {
    const drop = world.movement.rideOffset(route);
    for (const leg of route.legs) {
      for (const p of leg.curve.getSpacedPoints(Math.ceil(leg.length * 10))) {
        p.y -= drop;
        if (collisions.blocked(...p) || ground(p.x, p.z) > p.y) {
          blocked.push(`${route.id} from ${leg.from.name} at ${p.toArray().map(n => n.toFixed(1))}`);
          break;
        }
      }
    }
  }
  assert.deepEqual(blocked, []);
});

test('departures follow one direction without reversing or circling indefinitely', () => {
  for (const route of lines.filter(r => !r.trunk)) {
    for (const station of new Set(route.stops)) {
      const choices = departures(station).filter(choice => choice.route === route);
      const terminals = [route.stops[0], route.stops.at(-1)];
      assert.equal(choices.length, !route.loop && terminals.includes(station) ? 1 : 2);
      for (const { legs } of choices) {
        let current = station;
        for (const leg of legs) {
          assert.equal(leg.from, current);
          assert.equal(leg.direction, legs[0].direction);
          current = leg.to;
        }
        if (route.loop) assert.equal(new Set([station, ...legs.map(leg => leg.to)]).size, route.stops.length - 1);
        else assert.ok(terminals.includes(current));
      }
    }
  }
});

test('each hub has four direct C destinations and the rider stays inside the shared tube', () => {
  const { movement } = explorer();
  assert.deepEqual(hubs.map(h => h.code), ['C1', 'C2', 'C3', 'C4', 'C5']);
  assert.ok(trunkRadius > 1.3);
  for (const station of stations) {
    const direct = departures(station).filter(d => d.route.trunk);
    if (station.kind !== 'hub') {
      assert.equal(direct.length, 0);
      continue;
    }
    assert.deepEqual(direct.map(d => d.route.id), hubs.filter(h => h !== station).map(h => h.code));
    for (const trip of direct) {
      assert.equal(trip.legs.length, 1);
      const leg = trip.legs[0];
      assert.equal(leg.to.code, trip.route.id);
      movement.travel({ at: station.position.toArray(), pitch: .14 });
      assert.ok(movement.board(trip, 0));
      const samples = leg.curve.getSpacedPoints(Math.ceil(leg.length * 2));
      for (let frame = 0; movement.ride && frame < 650; frame++) {
        movement.update(.05, frame * .05);
        if (movement.ride && !movement.ride.approach) {
          assert.ok(samples.some(p => p.distanceTo(movement.avatar.root.position) < .95));
        }
      }
      assert.equal(movement.ride, null);
      assert.deepEqual(movement.position, leg.to.position);
    }
  }
});

test('C5 has only trunks; the six flower stops offer individual rides and a complete crystal loop', () => {
  const world = explorer(), { movement, collisions, animate, scene } = world;
  const chunk = new InstanceManager(assets, true);
  valley(chunk);
  chunk.mount(world);
  const hub = hubs.find(h => h.code === 'C5');
  assert.ok(departures(hub).every(({ route }) => route.trunk));
  const car = scene.getObjectByName('flower-cart');
  function ride(from, index, stopEarly = false) {
    movement.travel({ at: from.position.toArray(), pitch: .14 });
    const trips = departures(movement.nearbyStation());
    assert.equal(trips.length, 1);
    const [trip] = trips;
    assert.equal(trip.route, flowerRail);
    assert.equal(trip.legs.length, 6);
    assert.equal(trip.legs.at(-1).to, from);
    assert.ok(movement.board(trip, index));
    for (let frame = 0; frame < 720 && movement.ride; frame++) {
      movement.update(.05, frame * .05);
      animate(frame * .05);
      assert.ok(!collisions.blocked(...movement.position));
      if (movement.ride && !movement.ride.approach && !movement.ride.landing) {
        assert.ok(car.visible && car.position.distanceTo(movement.position) < .001);
        assert.ok(Math.abs(movement.avatar.root.position.y - car.position.y - .27) < .001);
      }
      if (stopEarly && frame === 40) movement.ride.legs.length = 1;
    }
    assert.equal(movement.ride, null);
    assert.equal(movement.flying, false);
    assert.equal(movement.nearbyStation(), trip.legs[stopEarly ? 0 : index].to);
  }
  for (const stop of flowerStops) ride(stop, 0);
  ride(flowerStops[0], 5);
  ride(flowerStops[3], 5, true);
  const crystal = chunk.root.getObjectByName('post:crystal').material;
  chunk.animate(0, world.camera.position, movement.position, .05, collisions);
  const day = crystal.emissiveIntensity;
  assets.night.value = 1;
  chunk.animate(1, world.camera.position, movement.position, .05, collisions);
  assert.ok(crystal.emissiveIntensity > day);
  assets.night.value = 0;
  chunk.dispose();
});

test('boarding is local, rides pass intermediate stations and travel cancels the ride', () => {
  const { movement } = explorer();
  movement.travel(village);
  const trip = departures(movement.nearbyStation()).find(({ route, legs }) =>
    route.id === 'L1' && legs.at(-1).to.name === 'Amber Orchard');
  assert.ok(movement.board(trip, 1));
  movement.keys.add('KeyW');
  const previous = new Vector3();
  for (let i = 0; movement.ride && i < 600; i++) {
    previous.copy(movement.position);
    movement.update(.05, i * .05);
    assert.ok(previous.distanceTo(movement.position) < .7);
  }
  assert.equal(movement.ride, null);
  assert.equal(movement.flying, false);
  assert.deepEqual(movement.position, trip.legs[1].to.position);
  assert.equal(movement.board(trip, 0), false);
  assert.ok(movement.board(departures(movement.nearbyStation())[0], 0));
  movement.travel(sites[0]);
  assert.equal(movement.ride, null);
  assert.equal(movement.flying, true);
  assert.deepEqual(movement.position.toArray(), sites[0].at);
});

test('focus hero resets the orbit behind the current heading without interrupting travel', () => {
  const { movement, camera, interactions } = explorer();
  const avatar = movement.avatar.root;
  function checkView() {
    const forward = avatar.getWorldDirection(new Vector3());
    const look = camera.getWorldDirection(new Vector3());
    look.y = 0;
    assert.ok(look.normalize().dot(forward) > .99999);
    assert.ok(camera.position.clone().sub(avatar.position).dot(forward) < 0);
  }
  movement.travel(village);
  avatar.rotation.y = 1.2;
  movement.dragView(300, 110);
  movement.zoomView(9);
  interactions.focused = { eye: new Vector3(0, 20, 0), target: new Vector3() };
  movement.focusHero();
  movement.update(0, 0);
  assert.equal(interactions.focused, null);
  assert.deepEqual(movement.position.toArray(), village.at);
  assert.equal(avatar.rotation.y, 1.2);
  checkView();
  assert.ok(movement.board(departures(movement.nearbyStation())[0], 0));
  for (let i = 0; i < 36; i++) movement.update(.05, i * .05);
  const ride = movement.ride, position = movement.position.clone();
  movement.dragView(600, -100);
  movement.focusHero();
  movement.update(0, 2);
  checkView();
  assert.equal(movement.ride, ride);
  movement.update(.05, 2.05);
  assert.ok(position.distanceTo(movement.position) > 0);
});

test('elf rides astride on top of L and V lightways while staying centred inside C light tubes', () => {
  const { movement } = explorer();
  const sampleClearance = choice => {
    movement.travel({ at: choice.legs[0].from.position.toArray(), pitch: .14 });
    assert.ok(movement.board(choice, 0));
    // Advance past the 0.85s approach into steady cruise.
    for (let i = 0; i < 24; i++) movement.update(.05, i * .05);
    assert.ok(movement.ride && !movement.ride.approach);
    const beamY = movement.position.y + movement.rideOffset(choice.route);
    return movement.avatar.root.position.y - beamY;
  };

  movement.travel(village);
  const station = movement.nearbyStation();
  const trunkChoice = departures(station).find(d => d.route.trunk);
  const railChoice = departures(station).find(d => d.route.id === 'L1');
  const loopChoice = departures(station).find(d => d.route.id === 'V1');

  const trunkDelta = sampleClearance(trunkChoice);
  assert.ok(Math.abs(trunkDelta) < .13, `expected trunk tube centred on body, got ${trunkDelta}`);

  for (const choice of [railChoice, loopChoice]) {
    const delta = sampleClearance(choice);
    assert.ok(delta > .22 && delta < .3, `expected ${choice.route.id} below torso centre at riding seat, got ${delta}`);
  }
});
