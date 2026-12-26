import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { CollisionManager } from '../engine/CollisionManager.js';
import { InteractionManager } from '../engine/InteractionManager.js';
import { Movement } from '../engine/Movement.js';
import { createPlacesMenu, resolveActiveStation } from '../engine/PlacesMenu.js';
import { flowerStops } from '../world/flowerRail.js';
import { cities, departures, hubs, stations, stationTarget } from '../world/lightways.js';

const assets = new AssetManager();

function makeMovement() {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const collisions = new CollisionManager();
  const interactions = new InteractionManager();
  return new Movement(scene, camera, assets, collisions, interactions);
}

function makeDocStub() {
  const makeNode = (tag) => {
    const attrs = new Map();
    const props = new Map();
    return {
      tagName: tag.toUpperCase(),
      className: '',
      type: '',
      textContent: '',
      hidden: false,
      dataset: {},
      children: [],
      onclick: null,
      scrolled: 0,
      style: {
        setProperty(k, v) { props.set(k, v); },
        getPropertyValue(k) { return props.get(k) ?? ''; }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k); },
      append(...items) { this.children.push(...items); },
      replaceChildren(...items) { this.children = [...items]; },
      scrollIntoView() { this.scrolled++; }
    };
  };
  return { createElement: makeNode };
}

function makeMenuHarness() {
  const doc = makeDocStub();
  const places = doc.createElement('nav');
  places.hidden = true;
  const travel = doc.createElement('button');
  const placeLabel = doc.createElement('span');
  const selected = [];
  const menu = createPlacesMenu({
    places,
    travel,
    placeLabel,
    onSelect: (station, target) => selected.push({ station, target }),
    doc
  });
  return { places, travel, placeLabel, selected, menu };
}

test('cities cover C1-C5 hubs first and contain all 33 stations without duplicates or omissions', () => {
  assert.equal(cities.length, 5);
  assert.deepEqual(cities.map(c => c.code), ['C1', 'C2', 'C3', 'C4', 'C5']);
  cities.forEach((city, i) => {
    assert.equal(city.hub, hubs[i]);
    assert.equal(city.stations[0], city.hub);
  });

  const flattened = cities.flatMap(c => c.stations);
  assert.equal(flattened.length, 33);
  assert.equal(new Set(flattened).size, flattened.length);
  assert.equal(stations.length, 33);
  assert.deepEqual(new Set(flattened), new Set(stations));
  for (const stop of flowerStops) {
    assert.ok(cities[4].stations.includes(stop), `Flower stop missing from C5: ${stop.name}`);
  }
});

test('stationTarget resolves valid destinations near every station', () => {
  const movement = makeMovement();
  for (const station of stations) {
    const target = stationTarget(station);
    assert.ok(target, station.name);
    assert.equal(target.at.length, 3, station.name);
    assert.ok(target.at.every(Number.isFinite), station.name);
    assert.ok(Number.isFinite(target.yaw), station.name);
    assert.ok(Number.isFinite(target.pitch), station.name);

    movement.travel(target);
    assert.equal(movement.nearbyStation(), station, `nearbyStation mismatch for ${station.name}`);
    assert.equal(resolveActiveStation(movement.position, null), station, `resolveActiveStation mismatch for ${station.name}`);
  }
});

test('createPlacesMenu renders city dropdowns, enforces accordion toggling, and selects stations', () => {
  const { places, travel, placeLabel, selected, menu } = makeMenuHarness();
  assert.equal(places.children.length, 5);
  const allButtons = places.children.flatMap(section => section.children[1].children);
  assert.equal(allButtons.length, 33);
  assert.ok(places.children.every(section => section.children[1].hidden === true));

  // Verify flower stop numeric color was formatted as CSS hex.
  const valleyList = places.children[4].children[1];
  const flowerDot = valleyList.children[1].children[0];
  assert.match(flowerDot.style.getPropertyValue('--dot'), /^#[0-9a-f]{6}$/i);

  // Clicking C1 expands it; clicking C2 expands C2 and collapses C1; clicking C2 again collapses it.
  const dewToggle = places.children[0].children[0];
  const dewList = places.children[0].children[1];
  const moonToggle = places.children[1].children[0];
  const moonList = places.children[1].children[1];

  dewToggle.onclick();
  assert.equal(dewToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(dewList.hidden, false);

  moonToggle.onclick();
  assert.equal(dewToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(dewList.hidden, true);
  assert.equal(moonToggle.getAttribute('aria-expanded'), 'true');
  assert.equal(moonList.hidden, false);

  moonToggle.onclick();
  assert.equal(moonToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(moonList.hidden, true);

  // Sync to a C1 station, then open the menu -> auto-expands C1 and updates label/active flags.
  const bloom = cities[0].stations.find(s => s.name === 'First Bloom');
  menu.sync(bloom.position, null);
  assert.equal(placeLabel.textContent, 'First Bloom');
  assert.equal(places.children[0].dataset.active, 'true');

  // Collapse C1 manually, then reopen menu -> C1 should auto-expand and scroll active button into view.
  dewToggle.onclick();
  assert.equal(dewList.hidden, true);
  menu.setOpen(true);
  assert.equal(places.hidden, false);
  assert.equal(travel.getAttribute('aria-expanded'), 'true');
  assert.equal(dewList.hidden, false);
  const bloomBtn = dewList.children[1];
  assert.equal(bloomBtn.getAttribute('aria-current'), 'true');
  assert.equal(bloomBtn.scrolled, 1);

  // Clicking a station closes the menu and calls onSelect with (station, stationTarget(station)).
  const skyBtn = places.children[3].children[1].children[0];
  skyBtn.onclick();
  assert.equal(places.hidden, true);
  assert.equal(travel.getAttribute('aria-expanded'), 'false');
  assert.equal(selected.length, 1);
  assert.equal(selected[0].station, cities[3].hub);
  assert.deepEqual(selected[0].target, stationTarget(cities[3].hub));
});

test('placesMenu tracks arrived stations across L, C, V, flower cart rides, and mid-ride release', () => {
  const movement = makeMovement();
  const { places, placeLabel, menu } = makeMenuHarness();

  const stepRide = (cb) => {
    for (let i = 0; movement.ride && i < 1200; i++) {
      movement.update(.05, i * .05);
      menu.sync(movement.position, movement.ride);
      cb?.();
    }
    menu.sync(movement.position, movement.ride);
  };

  // 1. Multi-leg L1 ride: Dewdrop Village -> Leaf Market -> Amber Orchard
  const dew = cities[0].hub;
  movement.travel(stationTarget(dew));
  menu.sync(movement.position, movement.ride);
  const l1 = departures(dew).find(({ route, legs }) =>
    route.id === 'L1' && legs.at(-1).to.name === 'Amber Orchard');
  assert.ok(movement.board(l1, 1));
  const l1Seen = [];
  stepRide(() => {
    if (l1Seen.at(-1) !== menu.current.name) l1Seen.push(menu.current.name);
  });
  assert.deepEqual(l1Seen, ['Dewdrop Village', 'Leaf Market', 'Amber Orchard']);
  assert.equal(movement.ride, null);
  assert.equal(menu.current.name, 'Amber Orchard');
  assert.equal(placeLabel.textContent, 'Amber Orchard');

  // 2. Intercity C trunk ride: C1 Dewdrop Village -> C4 Sky Lakes
  movement.travel(stationTarget(dew));
  menu.sync(movement.position, movement.ride);
  assert.equal(places.children[0].dataset.active, 'true');
  const trunk = departures(dew).find(d => d.route.id === 'C4');
  assert.ok(movement.board(trunk, 0));
  const cSeen = [];
  let sawLanding = false;
  stepRide(() => {
    if (movement.ride?.landing && !sawLanding) {
      sawLanding = true;
      assert.equal(menu.current.name, 'Sky Lakes');
    }
    if (cSeen.at(-1) !== menu.current.name) cSeen.push(menu.current.name);
  });
  assert.deepEqual(cSeen, ['Dewdrop Village', 'Sky Lakes']);
  assert.equal(places.children[0].dataset.active, 'false');
  assert.equal(places.children[3].dataset.active, 'true');
  assert.equal(places.children[3].children[1].hidden, false);
  assert.equal(places.children[0].children[1].hidden, true);

  // 3. Local V2 loop ride: Mushroom Village -> Mother Mooncap -> Mooncap Homes
  const spring = cities[1].hub;
  movement.travel(stationTarget(spring));
  menu.sync(movement.position, movement.ride);
  const v2 = departures(spring).find(({ route, legs }) =>
    route.id === 'V2' && legs[0].to.name === 'Mother Mooncap');
  assert.ok(movement.board(v2, 1));
  const vSeen = [];
  stepRide(() => {
    if (vSeen.at(-1) !== menu.current.name) vSeen.push(menu.current.name);
  });
  assert.deepEqual(vSeen, ['Mushroom Village', 'Mother Mooncap', 'Mooncap Homes']);
  assert.equal(places.children[1].dataset.active, 'true');

  // 4. Flower Cart ride: Flower Market -> Peach Grove -> Cherry Grove
  const market = flowerStops[0];
  movement.travel(stationTarget(market));
  menu.sync(movement.position, movement.ride);
  const cart = departures(market)[0];
  assert.ok(movement.board(cart, 1));
  const cartSeen = [];
  stepRide(() => {
    if (cartSeen.at(-1) !== menu.current.name) cartSeen.push(menu.current.name);
  });
  assert.deepEqual(cartSeen, ['Flower Market', 'Peach Grove', 'Cherry Grove']);
  assert.equal(places.children[4].dataset.active, 'true');

  // 5. Mid-ride release falls back cleanly to nearest station.
  movement.travel(stationTarget(dew));
  menu.sync(movement.position, movement.ride);
  const l1Short = departures(dew).find(({ route, legs }) =>
    route.id === 'L1' && legs[0].to.name === 'Leaf Market');
  assert.ok(movement.board(l1Short, 0));
  for (let i = 0; i < 40; i++) movement.update(.05, i * .05);
  assert.ok(movement.ride);
  movement.position.copy(cities[0].stations.find(s => s.name === 'Leaf Market').position);
  movement.ride = null;
  menu.sync(movement.position, movement.ride);
  assert.equal(menu.current.name, 'Leaf Market');
});
