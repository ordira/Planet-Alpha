import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { bindChannel, createMusic } from '../engine/AudioManager.js';
import { CollisionManager } from '../engine/CollisionManager.js';
import { InteractionManager } from '../engine/InteractionManager.js';
import { Movement } from '../engine/Movement.js';
import { MOBILE_LOAD_DEFAULTS, MobileEngine, isMobileDevice } from '../engine/mobile.js';
import { flowerValley, moonlightVillage, settlements, skyHub, village } from '../world/geography.js';

const assets = new AssetManager();

function createEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn, capture = false) {
      const key = `${type}:${Boolean(capture)}`;
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
    },
    removeEventListener(type, fn, capture = false) {
      listeners.get(`${type}:${Boolean(capture)}`)?.delete(fn);
    },
    dispatch(type, event = {}) {
      let stopped = false;
      const e = {
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() {},
        stopImmediatePropagation() { stopped = true; },
        ...event
      };
      for (const capture of [true, false]) {
        for (const fn of [...(listeners.get(`${type}:${capture}`) ?? [])]) {
          if (stopped) break;
          fn(e);
        }
      }
      return e;
    }
  };
}

function createElement({ rect = { left: 0, top: 0, width: 112, height: 112 }, children = {} } = {}) {
  const classes = new Set();
  const el = {
    ...createEventTarget(),
    hidden: false,
    disabled: false,
    textContent: '',
    style: {},
    firstElementChild: { style: {} },
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
      toggle(name, force) {
        const next = force === undefined ? !classes.has(name) : Boolean(force);
        if (next) classes.add(name);
        else classes.delete(name);
        return next;
      }
    },
    getBoundingClientRect() { return rect; },
    setPointerCapture() {},
    querySelector(selector) {
      for (const [key, value] of Object.entries(children)) {
        if (selector.includes(key)) return value;
      }
      return null;
    }
  };
  return el;
}

function createEnv({ userAgent = '', platform = '', maxTouchPoints = 0, mobileHint, coarse = false, hoverNone = false } = {}) {
  const media = new Map();
  const env = {
    ...createEventTarget(),
    navigator: {
      userAgent,
      platform,
      maxTouchPoints,
      userAgentData: mobileHint === undefined ? undefined : { mobile: mobileHint }
    },
    document: { ...createEventTarget(), hidden: false },
    matchMedia(query) {
      if (!media.has(query)) {
        const matches = query === '(pointer: coarse)' ? coarse
          : query === '(any-pointer: coarse)' ? coarse
            : query === '(hover: none)' ? hoverNone : false;
        media.set(query, { ...createEventTarget(), matches });
      }
      return media.get(query);
    },
    setCoarse(next) {
      const m = env.matchMedia('(pointer: coarse)');
      m.matches = next;
      m.dispatch('change', { matches: next });
    }
  };
  return env;
}

function createHarness(envOptions = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', coarse: true }) {
  const collisions = new CollisionManager();
  const interactions = new InteractionManager();
  const movement = new Movement(new Scene(), new PerspectiveCamera(), assets, collisions, interactions);
  const root = createElement();
  const stick = createElement();
  const up = createElement();
  const down = createElement();
  const vertical = createElement({ children: { up, down } });
  const action = createElement();
  const board = createElement();
  const stop = createElement();
  const lie = createElement();
  const env = createEnv(envOptions);
  const calls = { action: 0, board: 0, stop: 0, lie: 0 };
  const mobile = new MobileEngine({
    movement,
    interactions,
    stick,
    vertical,
    action,
    board,
    stop,
    lie,
    onAction: () => { calls.action++; },
    onBoard: () => { calls.board++; },
    onStop: () => { calls.stop++; },
    onLie: () => { calls.lie++; },
    root,
    env
  });
  return { collisions, interactions, movement, root, stick, up, down, vertical, action, board, stop, lie, env, calls, mobile };
}

test('isMobileDevice detects phones, iPads and coarse touch screens but excludes desktops', () => {
  assert.equal(isMobileDevice(createEnv({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })), true);
  assert.equal(isMobileDevice(createEnv({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Mobile' })), true);
  assert.equal(isMobileDevice(createEnv({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X)' })), true);
  assert.equal(isMobileDevice(createEnv({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    platform: 'MacIntel',
    maxTouchPoints: 5
  })), true);
  assert.equal(isMobileDevice(createEnv({ mobileHint: true })), true);
  assert.equal(isMobileDevice(createEnv({ coarse: true })), true);
  assert.equal(isMobileDevice(createEnv({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0',
    platform: 'Win32',
    maxTouchPoints: 10,
    coarse: false,
    hoverNone: false
  })), false);
  assert.equal(isMobileDevice(createEnv({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    platform: 'MacIntel',
    maxTouchPoints: 0
  })), false);
});

test('joystick and vertical controls appear only in mobile environments and drive movement cleanly', () => {
  const desktop = createHarness({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    platform: 'Win32',
    coarse: false
  });
  assert.equal(desktop.mobile.active, false);
  assert.equal(desktop.root.classList.contains('mobile'), false);
  assert.equal(desktop.stick.hidden, true);
  assert.equal(desktop.vertical.hidden, true);

  desktop.env.setCoarse(true);
  assert.equal(desktop.mobile.active, true);
  assert.equal(desktop.root.classList.contains('mobile'), true);
  assert.equal(desktop.stick.hidden, false);
  assert.equal(desktop.vertical.hidden, false);

  const { movement, stick } = desktop;
  movement.travel({ at: [0, 10, 0], yaw: 0, pitch: 0 });
  // Small movement inside deadzone does not drift.
  stick.dispatch('pointerdown', { pointerId: 1, clientX: 57, clientY: 56 });
  assert.deepEqual(movement.stick, { x: 0, z: 0 });

  // Push stick right; a second finger on the stick must be ignored.
  stick.dispatch('pointermove', { pointerId: 1, clientX: 112, clientY: 56 });
  stick.dispatch('pointerdown', { pointerId: 2, clientX: 0, clientY: 56 });
  assert.ok(movement.stick.x > 0.99 && Math.abs(movement.stick.z) < 1e-6);
  assert.ok(stick.firstElementChild.style.transform.includes('translate('));
  const beforeX = movement.position.x;
  movement.move(0.1);
  assert.ok(movement.position.x > beforeX);

  stick.dispatch('pointerup', { pointerId: 1 });
  assert.deepEqual(movement.stick, { x: 0, z: 0 });
  assert.equal(stick.firstElementChild.style.transform, '');
});

test('mobile up button takes off into flight and down button auto-lands to walking at ground level', () => {
  const { movement, up, down, mobile, collisions } = createHarness();
  movement.travel({ at: [0, 20, 0], pitch: 0 });
  const groundY = collisions.support(0, 0, 0).y;

  // Start walking on the ground.
  movement.flying = false;
  movement.position.y = groundY;
  mobile.update();
  assert.equal(down.disabled, true);
  assert.equal(mobile.vertical.hidden, false);

  // Press up while walking -> automatically enters flight and climbs.
  up.dispatch('pointerdown', { pointerId: 10 });
  assert.equal(movement.flying, true);
  assert.equal(movement.keys.has('KeyQ'), true);
  for (let i = 0; i < 20; i++) {
    movement.move(0.05);
    mobile.update();
  }
  assert.ok(movement.position.y > groundY + 1);
  assert.equal(down.disabled, false);

  // Release up, then hold down until reaching the ground -> automatically switches to walking.
  up.dispatch('pointerup', { pointerId: 10 });
  assert.equal(movement.keys.has('KeyQ'), false);
  down.dispatch('pointerdown', { pointerId: 11 });
  assert.equal(movement.keys.has('KeyE'), true);
  for (let i = 0; i < 120 && movement.flying; i++) {
    movement.move(0.05);
    mobile.update();
  }
  assert.equal(movement.flying, false);
  assert.equal(movement.position.y, groundY);
  assert.equal(movement.keys.has('KeyE'), false);
  assert.equal(down.disabled, true);
  down.dispatch('pointerup', { pointerId: 11 });

  // Descending when already hovering right at floor immediately switches to walking.
  movement.flying = true;
  movement.position.y = groundY;
  mobile.update();
  down.dispatch('pointerdown', { pointerId: 12 });
  assert.equal(movement.flying, false);
  assert.equal(movement.position.y, groundY);
});

test('tapping F prompts directly triggers actions on mobile without double-firing click', () => {
  const { action, board, stop, lie, calls, mobile } = createHarness();
  assert.equal(mobile.formatActionPrompt('Open Dewdrop House'), 'Open Dewdrop House  ·  Tap');
  assert.equal(mobile.formatBoardPrompt('Lightway', 'C1 Dewdrop Village', false), 'Lightway · C1 Dewdrop Village · Tap');
  assert.equal(mobile.formatStopPrompt(), 'Stop next · Tap');
  assert.equal(mobile.formatLiePrompt(), 'Lie down · Tap');

  // Touch tap on #action triggers onAction and suppresses synthetic follow-up click.
  action.dispatch('pointerdown', { pointerId: 21, pointerType: 'touch', clientX: 100, clientY: 200 });
  assert.equal(action.classList.contains('pressed'), true);
  action.dispatch('pointerup', { pointerId: 21, pointerType: 'touch', clientX: 106, clientY: 204 });
  assert.equal(action.classList.contains('pressed'), false);
  assert.equal(calls.action, 1);

  let clickFallbackRan = false;
  action.addEventListener('click', () => { clickFallbackRan = true; });
  action.dispatch('click', {});
  assert.equal(clickFallbackRan, false);

  // Dragging beyond slop cancels the tap.
  action.dispatch('pointerdown', { pointerId: 22, pointerType: 'touch', clientX: 100, clientY: 200 });
  action.dispatch('pointerup', { pointerId: 22, pointerType: 'touch', clientX: 160, clientY: 200 });
  assert.equal(calls.action, 1);

  // Tapping #board and #stop works the same way.
  board.dispatch('pointerdown', { pointerId: 23, pointerType: 'touch', clientX: 50, clientY: 50 });
  board.dispatch('pointerup', { pointerId: 23, pointerType: 'touch', clientX: 50, clientY: 50 });
  assert.equal(calls.board, 1);

  stop.dispatch('pointerdown', { pointerId: 24, pointerType: 'touch', clientX: 50, clientY: 50 });
  stop.dispatch('pointerup', { pointerId: 24, pointerType: 'touch', clientX: 50, clientY: 50 });
  assert.equal(calls.stop, 1);

  lie.dispatch('pointerdown', { pointerId: 25, pointerType: 'touch', clientX: 50, clientY: 50 });
  assert.equal(lie.classList.contains('pressed'), true);
  lie.dispatch('pointerup', { pointerId: 25, pointerType: 'touch', clientX: 50, clientY: 50 });
  assert.equal(lie.classList.contains('pressed'), false);
  assert.equal(calls.lie, 1);

  let lieClickRan = false;
  lie.addEventListener('click', () => { lieClickRan = true; });
  lie.dispatch('click', {});
  assert.equal(lieClickRan, false);
});

test('Lightway flight hides the riding banner on mobile while keeping Flower Cart and desktop prompts', () => {
  const { mobile, env } = createHarness();
  const lightwayRide = { route: { id: 'V3', cart: false }, legs: [{ to: { name: 'Yucca Gardens' } }] };
  const cartRide = { route: { id: 'Cart', cart: true }, legs: [{ to: { name: 'Rose Garden' } }] };

  assert.equal(mobile.shouldShowRidePrompt(null), false);
  assert.equal(mobile.shouldShowRidePrompt(lightwayRide), false);
  assert.equal(mobile.shouldShowRidePrompt(cartRide), true);

  const desktop = createHarness({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    platform: 'Win32',
    coarse: false
  });
  assert.equal(desktop.mobile.shouldShowRidePrompt(lightwayRide), true);
  assert.equal(desktop.mobile.shouldShowRidePrompt(cartRide), true);
  env.setCoarse(true);
});

test('mobile load defaults set Medium graphics, 16% map music and 40% nature sound', () => {
  const { mobile } = createHarness();
  assert.deepEqual(mobile.loadDefaults, { quality: 'medium', musicVolume: 16, natureVolume: 40 });
  assert.equal(MOBILE_LOAD_DEFAULTS.quality, 'medium');

  const desktop = createHarness({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    platform: 'Win32',
    coarse: false
  });
  assert.equal(desktop.mobile.loadDefaults, null);

  const makeChannelDom = () => {
    const elements = {
      music: { checked: true },
      'music-volume': { value: '16', nextElementSibling: { value: '16%' } },
      nature: { checked: true },
      'nature-volume': { value: '40', nextElementSibling: { value: '40%' } }
    };
    return {
      elements,
      doc: { getElementById: id => elements[id] }
    };
  };
  const store = new Map([
    ['planet-alpha:music', 'off'],
    ['planet-alpha:music:volume', '21'],
    ['planet-alpha:nature:volume', '30']
  ]);
  const storage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v)
  };

  // Mobile load overrides stale storage with 16% music and 40% nature, enabled by default.
  const mobileDom = makeChannelDom();
  const musicVol = bindChannel('music', () => {}, mobile.loadDefaults.musicVolume, mobileDom.doc, storage);
  const natureVol = bindChannel('nature', () => {}, mobile.loadDefaults.natureVolume, mobileDom.doc, storage);
  assert.equal(musicVol(), 0.16);
  assert.equal(natureVol(), 0.4);
  assert.equal(mobileDom.elements['music-volume'].nextElementSibling.value, '16%');
  assert.equal(mobileDom.elements['nature-volume'].nextElementSibling.value, '40%');

  // Desktop load without preset restores saved localStorage values.
  const desktopDom = makeChannelDom();
  const desktopMusic = bindChannel('music', () => {}, undefined, desktopDom.doc, storage);
  const desktopNature = bindChannel('nature', () => {}, undefined, desktopDom.doc, storage);
  assert.equal(desktopMusic(), 0);
  assert.equal(desktopNature(), 0.3);
});

test('Web Audio city BGM switcher plays across all regions without per-track gesture blocks and resumes offset', async () => {
  const started = [];
  const context = {
    currentTime: 0,
    createGain() {
      return {
        gain: {
          value: 0,
          targets: [],
          setTargetAtTime(v, t, c) {
            this.value = v;
            this.targets.push([v, t, c]);
          }
        },
        connect() {},
        disconnect() {}
      };
    },
    createBufferSource() {
      const node = {
        buffer: null,
        loop: false,
        stopped: false,
        disconnected: false,
        startOffset: 0,
        connect() {},
        disconnect() { this.disconnected = true; },
        start(_when, offset = 0) {
          this.startOffset = offset;
          started.push(this);
        },
        stop() { this.stopped = true; }
      };
      return node;
    }
  };

  const errors = [];
  let cleared = 0;
  let failNext = false;
  const loadedUrls = [];
  const music = createMusic(context, {}, (name, err) => errors.push(`${name}: ${err.message}`), {
    clear: () => { cleared++; },
    maxCached: 2,
    loader: async url => {
      loadedUrls.push(url);
      if (failNext) {
        failNext = false;
        throw new Error('Network offline');
      }
      return { duration: 100, url };
    }
  });

  const pos = site => ({ x: site.at[0], z: site.at[2] });
  const saguaro = settlements.find(s => s.id === 'saguaro');

  // Start in Dewdrop Village (forest BGM), then travel across cities asynchronously.
  music(pos(village));
  await new Promise(r => setTimeout(r, 10));
  assert.equal(started.length, 1);
  assert.equal(started[0].startOffset, 0);

  // Rapidly pass through Mushroom Village to Saguaro Village: stale intermediate load must not start.
  music(pos(moonlightVillage));
  music(pos(saguaro));
  await new Promise(r => setTimeout(r, 10));
  assert.equal(started.length, 2);
  assert.ok(decodeURIComponent(started[1].buffer.url).endsWith('Saguaro Village.mp3'));

  // Advance playback clock by 37s, pause (e.g. background tab), then resume in Saguaro Village at 37s offset.
  context.currentTime = 37;
  music(null);
  await new Promise(r => setTimeout(r, 280));
  assert.equal(started[1].stopped, true);

  music(pos(saguaro));
  await new Promise(r => setTimeout(r, 10));
  assert.equal(started.length, 3);
  assert.equal(started[2].startOffset, 37);

  // Visit Sky Lakes with a transient failure, then force-retry on user tap and clear the error.
  failNext = true;
  music(pos(skyHub));
  await new Promise(r => setTimeout(r, 10));
  assert.equal(errors.length, 1);

  music(pos(skyHub), true);
  await new Promise(r => setTimeout(r, 10));
  assert.equal(started.length, 4);
  assert.ok(decodeURIComponent(started[3].buffer.url).endsWith('CrystalWorld.mp3'));
  assert.ok(cleared > 0);

  // Visit Flower Fairy Valley as the 5th region.
  music(pos(flowerValley));
  await new Promise(r => setTimeout(r, 10));
  assert.equal(started.length, 5);
  assert.ok(decodeURIComponent(started[4].buffer.url).endsWith('Peach Blossom Valley.mp3'));

  // Cleanup active fade-out timers so the test exits immediately.
  music(null);
  await new Promise(r => setTimeout(r, 280));
});
