import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from 'three';
import { AssetManager } from '../engine/AssetManager.js';
import { CollisionManager } from '../engine/CollisionManager.js';
import { InteractionManager } from '../engine/InteractionManager.js';
import { Movement } from '../engine/Movement.js';
import { MobileEngine, isMobileDevice } from '../engine/mobile.js';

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
  const env = createEnv(envOptions);
  const calls = { action: 0, board: 0, stop: 0 };
  const mobile = new MobileEngine({
    movement,
    interactions,
    stick,
    vertical,
    action,
    board,
    stop,
    onAction: () => { calls.action++; },
    onBoard: () => { calls.board++; },
    onStop: () => { calls.stop++; },
    root,
    env
  });
  return { collisions, interactions, movement, root, stick, up, down, vertical, action, board, stop, env, calls, mobile };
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
  const { action, board, stop, calls, mobile } = createHarness();
  assert.equal(mobile.formatActionPrompt('Open Dewdrop House'), 'Open Dewdrop House  ·  Tap');
  assert.equal(mobile.formatBoardPrompt('Lightway', 'C1 Dewdrop Village', false), 'Lightway · C1 Dewdrop Village · Tap');
  assert.equal(mobile.formatStopPrompt(), 'Stop next · Tap');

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
});
