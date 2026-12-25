import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { InteractionManager } from '../engine/InteractionManager.js';
import { createMinimap, projectPosition, resolveMapTarget, unprojectPosition, zoomAt } from '../engine/Minimap.js';
import { Movement } from '../engine/Movement.js';
import { bounds, ground, moonlightVillage, settlements, sites, skyHub, village, windleaf } from '../world/geography.js';
import { flowerStops, onRing } from '../world/flowerRail.js';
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

test('2D minimap collapses to the nearest phone edge and reopens with synced player position', t => {
  const makeNode = (extra = {}) => {
    const classes = new Set();
    const attrs = new Map();
    const props = new Map();
    return {
      hidden: false,
      textContent: '',
      title: '',
      dataset: {},
      children: [],
      offsetWidth: 142,
      offsetHeight: 142,
      clientHeight: 142,
      style: {
        left: '', right: '', top: '', bottom: '',
        setProperty(k, v) { props.set(k, v); },
        getPropertyValue(k) { return props.get(k) ?? ''; }
      },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); },
        toggle(c, force) {
          const next = force === undefined ? !classes.has(c) : Boolean(force);
          if (next) classes.add(c);
          else classes.delete(c);
          return next;
        }
      },
      setAttribute(k, v) { attrs.set(k, v); },
      getAttribute(k) { return attrs.get(k); },
      append(...items) { this.children.push(...items); },
      insertBefore(item) { this.children.push(item); },
      contains(target) { return target === this; },
      setPointerCapture() {},
      releasePointerCapture() {},
      getBoundingClientRect() { return { left: 16, top: 420, width: 142, height: 142 }; },
      ...extra
    };
  };

  let transitClears = 0;
  const makeCtx = onClear => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {},
    resetTransform() {},
    clearRect() { onClear?.(); },
    translate() {},
    scale() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    fillRect() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    strokeText() {},
    fillText() {}
  });
  const land = makeNode({ width: 36, height: 24, getContext: () => makeCtx() });
  const transit = makeNode({ width: 36, height: 24, hidden: false, getContext: () => makeCtx(() => { transitClears++; }) });
  const dot = makeNode();
  const coordinates = makeNode({ hidden: true });
  const restore = makeNode();
  const layers = makeNode();
  const legend = makeNode({ hidden: false });
  const zoom = makeNode();
  const collapse = makeNode({ offsetHeight: 46 });
  const panel = makeNode({
    querySelector(sel) {
      return { '#map-toggle': layers, '#map-legend': legend, '#map-zoom': zoom, '#map-collapse': collapse }[sel] ?? null;
    }
  });
  const map = makeNode({
    parentElement: panel,
    querySelector(sel) {
      return { canvas: land, '#map-transit': transit, '#map-player': dot, '#map-coordinates': coordinates, svg: restore }[sel] ?? null;
    }
  });

  const prevDoc = globalThis.document, prevWin = globalThis.window;
  const prevW = globalThis.innerWidth, prevH = globalThis.innerHeight;
  globalThis.innerWidth = 390;
  globalThis.innerHeight = 844;
  globalThis.document = {
    createElement: () => makeNode(),
    querySelector: () => null
  };
  globalThis.window = { addEventListener() {} };
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.innerWidth = prevW;
    globalThis.innerHeight = prevH;
  });

  let focused = 0;
  const updateMap = createMinimap(map, () => { focused++; }, () => {});
  assert.equal(transit.hidden, false);
  assert.equal(legend.hidden, false);
  assert.equal(layers.getAttribute('aria-pressed'), 'true');
  assert.equal(transitClears, 1);

  layers.onclick();
  assert.equal(transit.hidden, true);
  assert.equal(legend.hidden, true);
  assert.equal(layers.getAttribute('aria-pressed'), 'false');
  layers.onclick();
  assert.equal(transit.hidden, false);
  assert.equal(layers.getAttribute('aria-pressed'), 'true');
  assert.equal(transitClears, 2);

  // Default collapse tucks the map to the left edge of the phone.
  collapse.onclick({ stopPropagation() {} });
  assert.equal(panel.classList.contains('collapsed'), true);
  assert.equal(panel.dataset.side, 'left');
  assert.equal(collapse.getAttribute('aria-label'), 'Open map');
  assert.ok(focused >= 1);

  // Move player while collapsed, then reopen and confirm marker updates and label resets.
  const beforeLeft = dot.style.left;
  updateMap({ x: 180, z: 40 }, null);
  assert.equal(dot.style.left, beforeLeft);

  collapse.onclick({ stopPropagation() {} });
  assert.equal(panel.classList.contains('collapsed'), false);
  assert.equal(collapse.getAttribute('aria-label'), 'Collapse map');
  assert.notEqual(dot.style.left, beforeLeft);

  // Dragging minimap to the right side of the phone and collapsing docks it to the right edge.
  map.onpointerdown({ isPrimary: true, button: 0, pointerId: 1, clientX: 40, clientY: 450, target: map });
  map.onpointermove({ pointerId: 1, clientX: 250, clientY: 470 });
  assert.equal(panel.dataset.side, 'right');

  collapse.onclick({ stopPropagation() {} });
  assert.equal(panel.classList.contains('collapsed'), true);
  assert.equal(panel.dataset.side, 'right');
  assert.equal(panel.style.left, '');
  assert.ok(panel.style.top.endsWith('px'));
});

test('resolveMapTarget snaps to hub labels, zoomed landmarks, flower stops and safe terrain', () => {
  const rect = { left: 0, top: 0, width: 900, height: 600 };
  const saguaro = sites.find(s => s.id === 'saguaro');
  const lotus = settlements.find(s => s.id === 'lotus');

  const checkValid = target => {
    assert.ok(target);
    assert.equal(target.at.length, 3);
    assert.ok(target.at.every(Number.isFinite));
    assert.ok(Number.isFinite(target.yaw));
    assert.ok(Number.isFinite(target.pitch));
  };

  // Hub labels in overview mode map directly to their playable site coordinates.
  const skyTarget = resolveMapTarget(280, 252, rect, { overview: true });
  checkValid(skyTarget);
  assert.equal(skyTarget.name, skyHub.name);
  assert.equal(skyTarget.at[1], 24.4);

  const saguaroTarget = resolveMapTarget(-302, 282, rect, { overview: true });
  checkValid(saguaroTarget);
  assert.equal(saguaroTarget.name, saguaro.name);
  assert.deepEqual(saguaroTarget.at, saguaro.at);

  // Zoomed-in landmark labels (hidden in overview) snap accurately when overview is false.
  const hallTarget = resolveMapTarget(24, -25, rect, { overview: false });
  checkValid(hallTarget);
  assert.equal(hallTarget.name, windleaf.name);
  assert.equal(hallTarget.at[1], 15);

  const lotusTarget = resolveMapTarget(248, 286, rect, { overview: false });
  checkValid(lotusTarget);
  assert.equal(lotusTarget.name, lotus.name);
  assert.ok(lotusTarget.at[1] > 26);

  // Flower cart stop label snaps to that garden stop.
  const stop = flowerStops[0];
  const labelPos = onRing(stop.angle, 33, 1);
  const stopTarget = resolveMapTarget(labelPos.x, labelPos.z, rect, { overview: false });
  checkValid(stopTarget);
  assert.equal(stopTarget.name, stop.name);

  // Arbitrary terrain point returns safe height above ground; out-of-world returns null.
  const open = resolveMapTarget(-150, 120, rect, { overview: true });
  checkValid(open);
  assert.ok(open.at[1] >= Math.max(0, ground(-150, 120)) + 2.5);
  assert.equal(resolveMapTarget(-420, 420, rect, { overview: true }), null);

  // Point target snaps to Dewdrop Village even with a slight screen offset.
  const dewTarget = resolveMapTarget(village.at[0] + 2, village.at[2] - 2, rect, { overview: true });
  checkValid(dewTarget);
  assert.equal(dewTarget.name, village.name);
  assert.deepEqual(dewTarget.at, village.at);
});

test('enlarged map double-click travels directly to landmarks while single-click still opens station details', async t => {
  const makeNode = (extra = {}) => {
    const classes = new Set();
    const attrs = new Map();
    const props = new Map();
    return {
      hidden: false,
      textContent: '',
      title: '',
      dataset: {},
      children: [],
      offsetWidth: 142,
      offsetHeight: 142,
      clientHeight: 600,
      style: {
        left: '', right: '', top: '', bottom: '',
        setProperty(k, v) { props.set(k, v); },
        getPropertyValue(k) { return props.get(k) ?? ''; }
      },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); },
        toggle(c, force) {
          const next = force === undefined ? !classes.has(c) : Boolean(force);
          if (next) classes.add(c);
          else classes.delete(c);
          return next;
        }
      },
      setAttribute(k, v) { attrs.set(k, v); },
      getAttribute(k) { return attrs.get(k); },
      append(...items) { this.children.push(...items); },
      insertBefore(item) { this.children.push(item); },
      contains(target) { return target === this; },
      setPointerCapture() {},
      releasePointerCapture() {},
      getBoundingClientRect() { return { left: 0, top: 0, width: 900, height: 600 }; },
      ...extra
    };
  };

  const ctxStub = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {}, resetTransform() {}, clearRect() {}, translate() {}, scale() {},
    beginPath() {}, arc() {}, fill() {}, stroke() {}, fillRect() {}, moveTo() {}, lineTo() {},
    closePath() {}, strokeText() {}, fillText() {}
  };
  const land = makeNode({ width: 36, height: 24, getContext: () => ctxStub });
  const transit = makeNode({ width: 36, height: 24, hidden: false, getContext: () => ctxStub });
  const dot = makeNode();
  const coordinates = makeNode({ hidden: true });
  const restore = makeNode();
  const layers = makeNode();
  const legend = makeNode({ hidden: false });
  const zoom = makeNode();
  const collapse = makeNode({ offsetHeight: 46 });
  const panel = makeNode({
    querySelector(sel) {
      return { '#map-toggle': layers, '#map-legend': legend, '#map-zoom': zoom, '#map-collapse': collapse }[sel] ?? null;
    }
  });
  const map = makeNode({
    parentElement: panel,
    querySelector(sel) {
      return { canvas: land, '#map-transit': transit, '#map-player': dot, '#map-coordinates': coordinates, svg: restore }[sel] ?? null;
    }
  });

  const prevDoc = globalThis.document, prevWin = globalThis.window;
  const prevW = globalThis.innerWidth, prevH = globalThis.innerHeight;
  globalThis.innerWidth = 1024;
  globalThis.innerHeight = 768;
  globalThis.document = {
    createElement: () => makeNode(),
    querySelector: () => null
  };
  globalThis.window = { addEventListener() {} };
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.innerWidth = prevW;
    globalThis.innerHeight = prevH;
  });

  const shown = [];
  const travelled = [];
  createMinimap(map, () => {}, station => shown.push(station.name), target => travelled.push(target));

  // Helper to convert world (x, z) to client coords inside the 900x600 padded canvas rect.
  const worldToClient = (wx, wz) => ({
    clientX: (wx / (720 * 1.2) + 0.5) * 900,
    clientY: ((wz - 120) / (480 * 1.2) + 0.5) * 600
  });
  const dewPt = worldToClient(-15.6, 9);

  // Double-clicking the small map to enlarge must NOT trigger a stray teleport on the 2nd click.
  map.onclick({ detail: 1, target: map, ...dewPt });
  assert.equal(map.getAttribute('aria-expanded'), 'true');
  map.onclick({ detail: 2, target: map, ...dewPt });
  assert.equal(travelled.length, 0);
  await new Promise(r => setTimeout(r, 300));
  assert.equal(shown.length, 1);

  // Wait for double-tap window to expire, then double-click a hub station to teleport directly.
  await new Promise(r => setTimeout(r, 120));
  shown.length = 0;
  const skyPt = worldToClient(skyHub.at[0], skyHub.at[2]);
  map.onclick({ detail: 1, target: map, ...skyPt });
  map.onclick({ detail: 2, target: map, ...skyPt });
  await new Promise(r => setTimeout(r, 300));
  assert.equal(shown.length, 0);
  assert.equal(travelled.length, 1);
  assert.equal(travelled[0].name, skyHub.name);
  assert.equal(map.getAttribute('aria-expanded'), 'false');
});

test('north compass tracks camera heading, resets view to north without toggling map, and preserves #map-north', t => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const panelStart = html.indexOf('<div id="map-panel">');
  const panelEnd = html.indexOf('<header>');
  const panelHtml = html.slice(panelStart, panelEnd);
  assert.match(panelHtml, /<span id="map-north">N<\/span>/);
  assert.match(panelHtml, /<\/button>\s*<button id="map-toggle"/);
  assert.ok(panelHtml.includes('id="map-compass"'));
  assert.ok(panelHtml.indexOf('id="map-compass"') > panelHtml.indexOf('id="map-collapse"'));
  assert.ok(panelHtml.indexOf('id="map-compass"') < panelHtml.lastIndexOf('</div>'));

  const makeNode = (extra = {}) => {
    const classes = new Set();
    const attrs = new Map();
    const props = new Map();
    return {
      hidden: false,
      textContent: '',
      title: '',
      dataset: {},
      children: [],
      offsetWidth: 142,
      offsetHeight: 142,
      clientHeight: 142,
      style: {
        left: '', right: '', top: '', bottom: '',
        setProperty(k, v) { props.set(k, v); },
        getPropertyValue(k) { return props.get(k) ?? ''; }
      },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); },
        toggle(c, force) {
          const next = force === undefined ? !classes.has(c) : Boolean(force);
          if (next) classes.add(c);
          else classes.delete(c);
          return next;
        }
      },
      setAttribute(k, v) { attrs.set(k, v); },
      getAttribute(k) { return attrs.get(k); },
      append(...items) { this.children.push(...items); },
      insertBefore(item) { this.children.push(item); },
      contains(target) { return target === this; },
      setPointerCapture() {},
      releasePointerCapture() {},
      getBoundingClientRect() { return { left: 16, top: 420, width: 142, height: 142 }; },
      ...extra
    };
  };
  const ctxStub = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData() {}, resetTransform() {}, clearRect() {}, translate() {}, scale() {},
    beginPath() {}, arc() {}, fill() {}, stroke() {}, fillRect() {}, moveTo() {}, lineTo() {},
    closePath() {}, strokeText() {}, fillText() {}
  };
  const land = makeNode({ width: 36, height: 24, getContext: () => ctxStub });
  const transit = makeNode({ width: 36, height: 24, hidden: false, getContext: () => ctxStub });
  const dot = makeNode();
  const coordinates = makeNode({ hidden: true });
  const restore = makeNode();
  const layers = makeNode();
  const legend = makeNode({ hidden: false });
  const zoom = makeNode();
  const collapse = makeNode({ offsetHeight: 46 });
  const compass = makeNode();
  const panel = makeNode({
    querySelector(sel) {
      return {
        '#map-toggle': layers,
        '#map-legend': legend,
        '#map-zoom': zoom,
        '#map-collapse': collapse,
        '#map-compass': compass
      }[sel] ?? null;
    }
  });
  const map = makeNode({
    parentElement: panel,
    querySelector(sel) {
      return { canvas: land, '#map-transit': transit, '#map-player': dot, '#map-coordinates': coordinates, svg: restore }[sel] ?? null;
    }
  });

  const prevDoc = globalThis.document, prevWin = globalThis.window;
  const prevW = globalThis.innerWidth, prevH = globalThis.innerHeight;
  globalThis.innerWidth = 1024;
  globalThis.innerHeight = 768;
  globalThis.document = { createElement: () => makeNode(), querySelector: () => null };
  globalThis.window = { addEventListener() {} };
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.innerWidth = prevW;
    globalThis.innerHeight = prevH;
  });

  let focused = 0, resets = 0;
  const updateMap = createMinimap(map, () => { focused++; }, () => {}, null, () => { resets++; });
  assert.equal(compass.style.getPropertyValue('--heading'), '0rad');
  assert.equal(compass.dataset.aligned, 'true');

  // Rotating camera while standing still still updates the compass needle.
  updateMap({ x: 0, z: 0 }, null, Math.PI / 2);
  assert.equal(compass.style.getPropertyValue('--heading'), `${Math.PI / 2}rad`);
  assert.equal(compass.dataset.aligned, 'false');

  updateMap({ x: 0, z: 0 }, null, -Math.PI / 2);
  assert.equal(compass.style.getPropertyValue('--heading'), `${-Math.PI / 2}rad`);
  assert.equal(compass.dataset.aligned, 'false');

  updateMap({ x: 0, z: 0 }, null, Math.PI * 2);
  assert.equal(compass.style.getPropertyValue('--heading'), '0rad');
  assert.equal(compass.dataset.aligned, 'true');

  // Heading changes while collapsed sync upon reopening.
  collapse.onclick({ stopPropagation() {} });
  updateMap({ x: 0, z: 0 }, null, Math.PI / 4);
  assert.equal(compass.style.getPropertyValue('--heading'), '0rad');
  collapse.onclick({ stopPropagation() {} });
  assert.equal(compass.style.getPropertyValue('--heading'), `${Math.PI / 4}rad`);
  assert.equal(compass.dataset.aligned, 'false');

  // Clicking compass resets north, focuses world, and does not expand the minimap.
  let stopped = false;
  const focusBefore = focused;
  compass.onclick({ stopPropagation() { stopped = true; } });
  assert.equal(stopped, true);
  assert.equal(resets, 1);
  assert.equal(focused, focusBefore + 1);
  assert.equal(compass.style.getPropertyValue('--heading'), '0rad');
  assert.equal(compass.dataset.aligned, 'true');
  assert.equal(map.getAttribute('aria-expanded'), undefined);

  // Movement.headingYaw() and Movement.faceNorth() behavior across roaming, seated and riding states.
  const interactions = new InteractionManager();
  const movement = new Movement(new Scene(), new PerspectiveCamera(), new AssetManager(), new CollisionManager(), interactions);
  movement.travel({ at: [0, 10, 0], yaw: 0, pitch: 0 });
  movement.dragView(-150, 0);
  assert.notEqual(movement.headingYaw(), 0);
  assert.equal(movement.headingYaw(), movement.yaw);

  movement.faceNorth();
  assert.equal(movement.yaw, 0);
  assert.equal(movement.avatar.root.rotation.y, Math.PI);
  movement.keys.add('KeyW');
  const startPos = movement.position.clone();
  for (let i = 0; i < 15; i++) movement.move(1 / 60);
  assert.ok(movement.position.z < startPos.z);
  assert.ok(Math.abs(movement.position.x - startPos.x) < 1e-6);
  movement.keys.clear();

  // Seated state resets seatView.yaw while keeping the explorer seated.
  const seat = new Vector3(0, 10, 0);
  interactions.focused = {
    seat, yaw: 1.2,
    eye: new Vector3(2, 11, 2),
    target: new Vector3(0, 10, 0)
  };
  assert.ok(Math.abs(movement.headingYaw() - Math.atan2(2, 2)) < 1e-9);
  movement.faceNorth();
  assert.equal(interactions.focused.seat, seat);
  assert.equal(movement.seatView.yaw, 0);
  assert.equal(movement.headingYaw(), 0);

  // Riding state enables orbit override and aligns yaw north.
  interactions.focused = null;
  movement.ride = { orbit: false };
  movement.yaw = 1.1;
  movement.faceNorth();
  assert.equal(movement.ride.orbit, true);
  assert.equal(movement.yaw, 0);
});
