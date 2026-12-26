const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile|Tablet|HarmonyOS|Silk|Kindle|PlayBook/i;
const DEADZONE = 0.08;
const GROUND_EPSILON = 0.02;
const TAP_SLOP = 28;
const CLICK_SUPPRESS_MS = 450;

export const MOBILE_LOAD_DEFAULTS = Object.freeze({
  quality: 'medium',
  musicVolume: 16,
  natureVolume: 40
});

export function isCompactLightway(route) {
  return Boolean(route && !route.trunk && !route.cart && (route.loop || /^[LV]\d/i.test(route.id ?? '')));
}

export function isMobileDevice(env = globalThis) {
  const nav = env?.navigator;
  if (nav?.userAgentData?.mobile === true) return true;
  const ua = nav?.userAgent ?? '';
  if (MOBILE_UA.test(ua)) return true;
  const maxTouch = nav?.maxTouchPoints ?? 0;
  if (maxTouch > 1 && (nav?.platform === 'MacIntel' || /Macintosh/i.test(ua))) return true;
  const match = typeof env?.matchMedia === 'function' ? query => Boolean(env.matchMedia(query)?.matches) : () => false;
  if (match('(pointer: coarse)')) return true;
  if (match('(any-pointer: coarse)') && match('(hover: none)')) return true;
  return false;
}

export class MobileEngine {
  active = false;
  verticalDir = 0;
  #stickPointer = null;
  #verticalPointer = null;
  #heldKey = null;
  #cleanups = [];

  constructor({
    movement,
    interactions,
    stick = null,
    vertical = null,
    action = null,
    board = null,
    stop = null,
    lie = null,
    sit = null,
    onAction = null,
    onBoard = null,
    onStop = null,
    onLie = null,
    onSit = null,
    root = globalThis.document?.documentElement ?? null,
    env = globalThis
  }) {
    Object.assign(this, { movement, interactions, stick, vertical, action, board, stop, lie, sit, root, env });
    this.ascendButton = vertical?.querySelector('[data-vertical="up"], [data-key="KeyQ"]') ?? null;
    this.descendButton = vertical?.querySelector('[data-vertical="down"], [data-key="KeyE"]') ?? null;
    this.onAction = onAction;
    this.onBoard = onBoard;
    this.onStop = onStop;
    this.onLie = onLie;
    this.onSit = onSit;
    this.refreshEnvironment();
    this.#bind();
  }

  refreshEnvironment() {
    const next = isMobileDevice(this.env);
    const changed = next !== this.active;
    this.active = next;
    this.root?.classList?.toggle('mobile', next);
    if (!next) this.resetControls();
    this.syncUI();
    return changed;
  }

  resetControls() {
    this.#releaseStick();
    this.setVertical(0);
    this.#verticalPointer = null;
  }

  setStickFromOffset(dx, dz, maxRadius = 36) {
    const limit = Math.max(1, maxRadius);
    const distance = Math.hypot(dx, dz);
    const normalized = Math.min(1, distance / limit);
    if (normalized <= DEADZONE) {
      this.movement.stick = { x: 0, z: 0 };
      this.#moveKnob(0, 0);
      return;
    }
    const magnitude = (normalized - DEADZONE) / (1 - DEADZONE);
    const ux = dx / distance;
    const uz = dz / distance;
    this.movement.stick = { x: ux * magnitude, z: uz * magnitude };
    this.#moveKnob(ux * normalized * limit, uz * normalized * limit);
  }

  setVertical(dir) {
    const next = dir > 0 ? 1 : dir < 0 ? -1 : 0;
    if (this.#heldKey) {
      this.movement.keys.delete(this.#heldKey);
      this.#heldKey = null;
    }
    this.verticalDir = next;
    this.#syncVerticalButtons();
    if (!next || this.movement.ride || this.interactions?.focused) return;

    if (next > 0) {
      // Pressing up while walking automatically takes off into flight.
      this.movement.flying = true;
      this.#heldKey = 'KeyQ';
      this.movement.keys.add('KeyQ');
      return;
    }

    // Pressing down while flying descends; touching the ground lands into walking.
    if (!this.movement.flying) {
      this.verticalDir = 0;
      this.#syncVerticalButtons();
      return;
    }
    if (this.landIfGrounded()) return;
    this.#heldKey = 'KeyE';
    this.movement.keys.add('KeyE');
  }

  landIfGrounded() {
    const { movement } = this;
    if (!movement.flying || movement.ride || this.interactions?.focused) return false;
    const p = movement.position;
    const { y: floor } = movement.collisions.support(p.x, p.z, p.y);
    if (p.y > floor + GROUND_EPSILON) return false;
    p.y = floor;
    movement.flying = false;
    movement.velocity.y = 0;
    movement.fallSpeed = 0;
    if (this.#heldKey === 'KeyE') {
      movement.keys.delete('KeyE');
      this.#heldKey = null;
    }
    this.verticalDir = 0;
    this.#verticalPointer = null;
    this.#syncVerticalButtons();
    return true;
  }

  formatActionPrompt(label) {
    if (!label) return '';
    return this.active ? `${label}  ·  Tap` : `${label}  ·  F`;
  }

  formatBoardPrompt(service, stationName, hasAction) {
    if (hasAction) return `${service} · ${stationName}`;
    return `${service} · ${stationName}${this.active ? ' · Tap' : ' · F'}`;
  }

  formatStopPrompt() {
    return this.active ? 'Stop next · Tap' : 'Stop next · F';
  }

  formatLiePrompt() {
    return this.active ? 'Lie down · Tap' : 'Lie down · L';
  }

  formatSitPrompt(seated = false) {
    const verb = seated ? 'Stand up' : 'Sit down';
    return this.active ? `${verb} · Tap` : `${verb} · X`;
  }

  shouldShowRidePrompt(ride) {
    if (!ride) return false;
    return !this.active || Boolean(ride.route?.cart);
  }

  ridePromptState(ride) {
    if (!ride) return { visible: false, compact: false, showTrip: false, showStop: false, text: '' };
    const next = ride.legs[0].to, end = ride.legs.at(-1).to;
    const showStop = next !== end;
    const compact = isCompactLightway(ride.route);
    const showTrip = !compact;
    const visible = this.shouldShowRidePrompt(ride) && (showTrip || showStop);
    const text = showTrip ? `${ride.route.id} · Next: ${next.name}${showStop ? ` → ${end.name}` : ''}` : '';
    return { visible, compact, showTrip, showStop, text };
  }

  get loadDefaults() {
    return this.active ? MOBILE_LOAD_DEFAULTS : null;
  }

  update() {
    if (!this.active) return;
    const locked = Boolean(this.movement.ride) || Boolean(this.interactions?.focused);
    if (locked) {
      if (this.#stickPointer !== null || this.movement.stick.x || this.movement.stick.z || this.verticalDir) {
        this.resetControls();
      }
    } else if (this.verticalDir < 0) {
      this.landIfGrounded();
    }
    this.syncUI();
  }

  syncUI() {
    const locked = Boolean(this.movement.ride) || Boolean(this.interactions?.focused);
    const visible = this.active && !locked;
    if (this.stick) this.stick.hidden = !visible;
    if (this.vertical) this.vertical.hidden = !visible;
    if (this.descendButton) this.descendButton.disabled = !this.movement.flying;
    if (this.stop) {
      const stopText = this.formatStopPrompt();
      if (this.stop.textContent !== stopText) this.stop.textContent = stopText;
    }
    this.#syncVerticalButtons();
  }

  dispose() {
    this.resetControls();
    for (const off of this.#cleanups.splice(0)) off();
  }

  #on(target, type, listener, options) {
    if (!target?.addEventListener) return;
    target.addEventListener(type, listener, options);
    this.#cleanups.push(() => target.removeEventListener(type, listener, options));
  }

  #moveKnob(x, z) {
    const knob = this.stick?.firstElementChild;
    if (!knob?.style) return;
    knob.style.transform = x || z ? `translate(${x}px,${z}px)` : '';
  }

  #releaseStick() {
    this.#stickPointer = null;
    this.movement.stick = { x: 0, z: 0 };
    this.#moveKnob(0, 0);
    this.stick?.classList?.remove('active');
  }

  #syncVerticalButtons() {
    this.ascendButton?.classList?.toggle('active', this.verticalDir > 0);
    this.descendButton?.classList?.toggle('active', this.verticalDir < 0);
  }

  #bind() {
    if (typeof this.env?.matchMedia === 'function') {
      const media = this.env.matchMedia('(pointer: coarse)');
      this.#on(media, 'change', () => this.refreshEnvironment());
    }
    this.#on(this.env, 'blur', () => this.resetControls());
    const doc = this.env?.document;
    this.#on(doc, 'visibilitychange', () => {
      if (doc?.hidden) this.resetControls();
    });

    if (this.stick) this.#bindStick(this.stick);
    if (this.ascendButton) this.#bindVerticalButton(this.ascendButton, 1);
    if (this.descendButton) this.#bindVerticalButton(this.descendButton, -1);
    if (this.action && this.onAction) this.#bindPromptTap(this.action, this.onAction);
    if (this.board && this.onBoard) this.#bindPromptTap(this.board, this.onBoard);
    if (this.stop && this.onStop) this.#bindPromptTap(this.stop, this.onStop);
    if (this.lie && this.onLie) this.#bindPromptTap(this.lie, this.onLie);
    if (this.sit && this.onSit) this.#bindPromptTap(this.sit, this.onSit);
  }

  #bindStick(stick) {
    const updateFromEvent = e => {
      const rect = stick.getBoundingClientRect();
      const maxRadius = Math.max(32, Math.min(rect.width, rect.height) * 0.34);
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dz = e.clientY - (rect.top + rect.height / 2);
      this.setStickFromOffset(dx, dz, maxRadius);
    };
    this.#on(stick, 'pointerdown', e => {
      if (!this.active || this.#stickPointer !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.#stickPointer = e.pointerId;
      stick.classList?.add('active');
      stick.setPointerCapture?.(e.pointerId);
      updateFromEvent(e);
    });
    this.#on(stick, 'pointermove', e => {
      if (e.pointerId !== this.#stickPointer) return;
      e.preventDefault();
      updateFromEvent(e);
    });
    const end = e => {
      if (e.pointerId !== this.#stickPointer) return;
      this.#releaseStick();
    };
    this.#on(stick, 'pointerup', end);
    this.#on(stick, 'pointercancel', end);
    this.#on(stick, 'lostpointercapture', end);
  }

  #bindVerticalButton(button, dir) {
    this.#on(button, 'pointerdown', e => {
      if (!this.active || button.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      this.#verticalPointer = e.pointerId;
      button.setPointerCapture?.(e.pointerId);
      this.setVertical(dir);
    });
    const end = e => {
      if (e.pointerId !== this.#verticalPointer) return;
      this.#verticalPointer = null;
      this.setVertical(0);
    };
    this.#on(button, 'pointerup', end);
    this.#on(button, 'pointercancel', end);
    this.#on(button, 'lostpointercapture', end);
  }

  #bindPromptTap(button, handler) {
    let activePointer = null;
    let startX = 0;
    let startY = 0;
    let lastTouchTap = 0;

    this.#on(button, 'pointerdown', e => {
      if (!this.active || e.pointerType === 'mouse' || button.hidden || button.disabled) return;
      e.stopPropagation();
      activePointer = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      button.classList?.add('pressed');
      button.setPointerCapture?.(e.pointerId);
    });

    this.#on(button, 'pointerup', e => {
      if (e.pointerId !== activePointer) return;
      activePointer = null;
      button.classList?.remove('pressed');
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > TAP_SLOP) return;
      e.preventDefault();
      e.stopPropagation();
      lastTouchTap = Date.now();
      handler();
    });

    const cancel = e => {
      if (e.pointerId !== activePointer) return;
      activePointer = null;
      button.classList?.remove('pressed');
    };
    this.#on(button, 'pointercancel', cancel);
    this.#on(button, 'lostpointercapture', cancel);

    // Suppress duplicate synthetic click immediately following a handled touch tap.
    this.#on(button, 'click', e => {
      if (Date.now() - lastTouchTap < CLICK_SUPPRESS_MS) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);
  }
}
