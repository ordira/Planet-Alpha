import { MathUtils } from 'three';
import { makeSounds } from '../generators/sounds.js';
import { elfDialogue } from '../world/elfDialogue.js';
import { bank, desert, FLIGHT_CEILING, ground, moonSquare, path, trackRadius, valleyDistance, wetland } from '../world/land.js';

const forest = new URL('../asset/bgm/DragonMaster-Twilight tranquite.mp3', import.meta.url).href;
const moon = new URL('../asset/bgm/DragonMaster-Sunlight on the Rainbow Waterfall.mp3', import.meta.url).href;
const valley = new URL('../asset/bgm/Peach Blossom Valley.mp3', import.meta.url).href;
const sands = new URL('../asset/bgm/Saguaro Village.mp3', import.meta.url).href;
const lakes = new URL('../asset/bgm/CrystalWorld.mp3', import.meta.url).href;

const TRACK_TITLES = new Map([
  [forest, 'Twilight Tranquility'],
  [moon, 'Sunlight on the Rainbow Waterfall'],
  [valley, 'Peach Blossom Valley'],
  [sands, 'Saguaro Village'],
  [lakes, 'Crystal World']
]);

let cachedSilentWavUrl = null;

export function createSilentWavDataUrl(sampleRate = 8000, seconds = 1) {
  if (sampleRate === 8000 && seconds === 1 && cachedSilentWavUrl) return cachedSilentWavUrl;
  const dataSize = Math.max(1, Math.round(sampleRate * seconds));
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeAscii = (offset, text) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);
  new Uint8Array(buffer, 44).fill(0x80);
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const url = `data:audio/wav;base64,${btoa(binary)}`;
  if (sampleRate === 8000 && seconds === 1) cachedSilentWavUrl = url;
  return url;
}

export function mapMusic({ x, z }, current) {
  // Overlap the boundaries so small movements cannot keep restarting a fade.
  if (valleyDistance(x, z) < (current === valley ? 53 : 48)) return valley;
  if (desert(x, z) > (current === sands ? .4 : .55)) return sands;
  if (wetland(x, z) > (current === lakes ? .4 : .55)) return lakes;
  if (Math.hypot(x - moonSquare[0], z - moonSquare[2] + 19) < (current === moon ? 42 : 37)) return moon;
  return forest;
}

export function natureMix(movement, night, chunks) {
  const { flying, ride, velocity, interactions, collisions } = movement;
  const p = interactions.focused?.seat ?? movement.position;
  const { x, y, z } = p;
  const outside = collisions.indoors(p) ? .16 : 1;
  const altitude = MathUtils.smoothstep(y - Math.max(0, ground(x, z)), 1, 19);
  const speed = Math.min(1, velocity.length() / 6);
  const flight = flying && !ride && !interactions.focused ? .22 + .56 * speed : 0;
  const ridingLight = Boolean(ride && !ride.route.cart);
  const lightway = ridingLight ? (ride.route.trunk ? .45 : .34) : 0;
  const shore = Math.hypot(Math.max(0, bank(x, z)), y);
  const day = 1 - MathUtils.smoothstep(night, .15, .85);
  const evening = MathUtils.smoothstep(night, .05, .68);
  const lush = 1 - MathUtils.smoothstep(desert(x, z), .15, .5);
  const mix = {
    wind: outside * (.24 + .44 * altitude * (ridingLight ? .28 : 1) + .31 * flight + .08 * lightway),
    birds: outside * day * lush * (1 - .4 * MathUtils.smoothstep(y, 34, FLIGHT_CEILING)) * (1 - .25 * lightway),
    crickets: outside * evening * (1 - altitude) * (1 - .8 * desert(x, z)),
    water: .8 * (1 - MathUtils.smoothstep(shore, 1, 11)),
    fire: 0, flight, lightway
  };
  for (const chunk of chunks) {
    for (const sound of chunk.sounds) {
      const volume = 1 - MathUtils.smoothstep(sound.distance(p), 1, sound.radius);
      mix[sound.type] = Math.max(mix[sound.type], volume);
    }
  }
  mix.water *= outside;
  mix.fire *= outside;
  return mix;
}

export function footstepSurface({ position: { x, y, z }, collisions }) {
  for (const [cx, cy] of [[248, 26], [280, 22], [312, 28]]) {
    if (Math.abs(y - cy) < .25 && ((x - cx) / 3.4) ** 2 + ((z - 287.8) / 2.6) ** 2 <= 1) return 'water';
  }
  const support = collisions.support?.(x, z, y);
  const onStructure = support ? Boolean(support.surface) : y > Math.max(0, ground(x, z)) + .08;
  if (onStructure) return 'ground';
  if (ground(x, z) <= .06 || bank(x, z) <= .08) return 'water';
  if (desert(x, z) > .45 || path(x, z) < 1.25 || bank(x, z) < .85
      || (valleyDistance(x, z) < 48 && Math.abs(valleyDistance(x, z) - trackRadius) < 1.6)) {
    return 'ground';
  }
  return 'grass';
}

function gain(context, output) {
  const node = context.createGain();
  node.gain.value = 0;
  node.connect(output);
  return node;
}

export function createNature(context, output) {
  const { step: _legacyStep, steps, chimes = [], animals = {}, ...loops } = makeSounds(context);
  const levels = {}, sources = {};
  for (const [name, buffer] of Object.entries(loops)) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = gain(context, output);
    levels[name] = level.gain;
    sources[name] = source;
    source.connect(level);
    source.start();
  }
  let lastStep;
  const update = ({ movement, assets, chunks }) => {
    const mix = natureMix(movement, assets.night.value, chunks.loaded.values());
    for (const name in levels) {
      levels[name].setTargetAtTime(mix[name], context.currentTime, name === 'flight' ? .1 : .28);
    }
    const airSpeed = Math.min(1, movement.velocity.length() / 6);
    sources.flight.playbackRate.setTargetAtTime(.94 + .18 * airSpeed, context.currentTime, .12);
    const { velocity, stride } = movement;
    const phase = Math.floor((stride + Math.PI / 2) / Math.PI);
    if (movement.flying || movement.fallSpeed || movement.ride || movement.interactions.focused
        || lastStep === undefined || phase < lastStep) {
      lastStep = phase;
    } else if (phase > lastStep) {
      lastStep = phase;
      const kind = footstepSurface(movement);
      const pool = steps[kind];
      const pace = Math.min(1, Math.hypot(velocity.x, velocity.z) / 6);
      const source = context.createBufferSource();
      source.buffer = pool[phase % pool.length];
      source.playbackRate.value = (phase & 1 ? 1.03 : .97) * (.92 + .18 * pace);
      const level = context.createGain();
      level.gain.value = kind === 'grass' ? .58 + .44 * pace
        : kind === 'water' ? .78 + .52 * pace : .68 + .48 * pace;
      source.connect(level);
      level.connect(output);
      source.start();
    }
  };
  update.chimes = chimes;
  update.animals = animals;
  return update;
}

function decodeAudio(context, data) {
  return new Promise((resolve, reject) => {
    const pending = context.decodeAudioData(data, resolve, reject);
    if (pending?.then) pending.then(resolve, reject);
  });
}

async function fetchAudioBuffer(url, context) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return decodeAudio(context, await response.arrayBuffer());
}

export function createMusic(context, output, report, {
  clear = () => {},
  loader = fetchAudioBuffer,
  maxCached = 2
} = {}) {
  const cache = new Map();
  const loading = new Map();
  const active = new Map();
  const offsets = new Map();
  let current = null;
  let failedUrl = null;
  let retryAt = 0;

  function currentOffset(entry) {
    if (!(entry.buffer?.duration > 0)) return 0;
    const elapsed = Math.max(0, context.currentTime - entry.startedAt);
    return (entry.offset + elapsed) % entry.buffer.duration;
  }

  function evict() {
    for (const key of cache.keys()) {
      if (cache.size <= maxCached) break;
      if (key !== current && !active.has(key)) cache.delete(key);
    }
  }

  function stopEntry(url, entry, fadeTime, delayMs) {
    clearTimeout(entry.stopTimer);
    entry.level.gain.setTargetAtTime(0, context.currentTime, fadeTime);
    entry.stopTimer = setTimeout(() => {
      offsets.set(url, currentOffset(entry));
      try { entry.source.stop(); } catch {}
      entry.source.disconnect();
      entry.level.disconnect();
      if (active.get(url) === entry) active.delete(url);
      evict();
    }, delayMs);
  }

  function load(url) {
    if (cache.has(url)) {
      const buffer = cache.get(url);
      cache.delete(url);
      cache.set(url, buffer);
      return Promise.resolve(buffer);
    }
    if (loading.has(url)) return loading.get(url);
    const task = Promise.resolve().then(() => loader(url, context)).then(buffer => {
      loading.delete(url);
      cache.delete(url);
      cache.set(url, buffer);
      evict();
      return buffer;
    }, error => {
      loading.delete(url);
      throw error;
    });
    loading.set(url, task);
    return task;
  }

  function focusTrack(url) {
    for (const [otherUrl, entry] of active) {
      if (otherUrl !== url) stopEntry(otherUrl, entry, .55, 3500);
    }
  }

  return (position, forceRetry = false) => {
    const now = performance.now();
    if (forceRetry) retryAt = 0;
    const url = position ? mapMusic(position, current) : null;
    if (url === current) {
      if (!url || active.has(url) || loading.has(url)) return;
      if (failedUrl === url && now < retryAt) return;
    }
    current = url;
    if (!url) {
      for (const [activeUrl, entry] of active) stopEntry(activeUrl, entry, .06, 250);
      return;
    }
    if (active.has(url)) {
      failedUrl = null;
      retryAt = 0;
      clear('Map music');
      const keep = active.get(url);
      clearTimeout(keep.stopTimer);
      keep.stopTimer = null;
      keep.level.gain.setTargetAtTime(1, context.currentTime, .55);
      focusTrack(url);
      return;
    }
    load(url).then(buffer => {
      if (current !== url) return;
      failedUrl = null;
      retryAt = 0;
      clear('Map music');
      if (active.has(url)) {
        const keep = active.get(url);
        clearTimeout(keep.stopTimer);
        keep.stopTimer = null;
        keep.level.gain.setTargetAtTime(1, context.currentTime, .55);
      } else {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const level = gain(context, output);
        source.connect(level);
        const offset = buffer.duration > 0 ? (offsets.get(url) ?? 0) % buffer.duration : 0;
        source.start(0, offset);
        level.gain.setTargetAtTime(1, context.currentTime, .55);
        active.set(url, { source, level, buffer, startedAt: context.currentTime, offset, stopTimer: null });
      }
      focusTrack(url);
    }).catch(error => {
      if (current !== url) return;
      failedUrl = url;
      retryAt = performance.now() + 4000;
      report('Map music', error);
    });
  };
}

export function bindChannel(id, change, presetVolume, doc = document, storage = globalThis.localStorage) {
  const toggle = doc.getElementById(id), slider = doc.getElementById(`${id}-volume`);
  const output = slider.nextElementSibling;
  const key = `planet-alpha:${id}`;
  if (presetVolume !== undefined) {
    toggle.checked = true;
    slider.value = String(presetVolume);
  } else {
    try {
      toggle.checked = storage?.getItem(key) !== 'off';
      slider.value = storage?.getItem(`${key}:volume`) ?? slider.value;
    } catch (error) {
      console.warn('Could not read sound settings', error);
    }
  }
  const volume = () => toggle.checked ? Number(slider.value) / 100 : 0;
  const display = () => { output.value = toggle.checked ? `${slider.value}%` : 'Off'; };
  display();
  slider.oninput = toggle.onchange = event => {
    if (event.target === slider) toggle.checked = true;
    display();
    change(volume());
    try {
      storage?.setItem(key, toggle.checked ? 'on' : 'off');
      storage?.setItem(`${key}:volume`, slider.value);
    } catch (error) {
      console.warn('Could not save sound settings', error);
    }
  };
  return volume;
}

export function bindToggle(id, change, defaultChecked = true, doc = document, storage = globalThis.localStorage) {
  const toggle = doc.getElementById(id);
  if (!toggle) return () => defaultChecked;
  const key = `planet-alpha:${id}`;
  try {
    const saved = storage?.getItem(key);
    toggle.checked = saved === 'on' ? true : saved === 'off' ? false : defaultChecked;
  } catch (error) {
    console.warn('Could not read toggle setting', error);
    toggle.checked = defaultChecked;
  }
  toggle.onchange = () => {
    const checked = Boolean(toggle.checked);
    change(checked);
    try {
      storage?.setItem(key, checked ? 'on' : 'off');
    } catch (error) {
      console.warn('Could not save toggle setting', error);
    }
  };
  return () => Boolean(toggle.checked);
}

export function bindAudio(engine, {
  musicPreset,
  naturePreset,
  doc = document,
  win = window,
  nav = globalThis.navigator,
  storage = globalThis.localStorage,
  AudioCtx,
  AudioElement = globalThis.Audio,
  musicFactory = createMusic,
  natureFactory = createNature
} = {}) {
  let context, music, nature, updateMusic, updateNature, errorSource, keepalive;
  let pausedByMediaSession = false;
  let lastTrackUrl = null;
  let lastMediaTitle = null;
  let retryingResume = false;
  let mediaActionsBound = false;

  function report(name, error) {
    console.error(name, error);
    errorSource = name;
    const message = doc.getElementById('audio-error');
    if (message) {
      message.textContent = `${name} unavailable: ${error.message}`;
      message.hidden = false;
    }
  }
  function clear(name) {
    if (errorSource && name && errorSource !== name) return;
    errorSource = null;
    const message = doc.getElementById('audio-error');
    if (message) message.hidden = true;
  }
  function hasActiveAudio() {
    return Boolean(musicVolume() || natureVolume());
  }
  function pauseKeepalive() {
    if (keepalive && !keepalive.paused) keepalive.pause();
  }
  function ensureKeepalive() {
    if (keepalive || typeof AudioElement !== 'function') return keepalive;
    try {
      const el = new AudioElement(createSilentWavDataUrl());
      el.loop = true;
      el.playsInline = true;
      el.preload = 'auto';
      el.volume = 1;
      el.muted = false;
      el.setAttribute?.('playsinline', '');
      keepalive = el;
    } catch (error) {
      console.warn('Could not initialize background audio keepalive', error);
    }
    return keepalive;
  }
  function syncKeepalive({ fromGesture = false } = {}) {
    const wantKeepalive = backgroundAudio() && !pausedByMediaSession && hasActiveAudio()
      && (fromGesture || context?.state === 'running');
    if (!wantKeepalive) {
      pauseKeepalive();
      return;
    }
    const el = ensureKeepalive();
    if (el && el.paused) {
      Promise.resolve(el.play()).catch(() => {});
    }
  }
  function syncMediaSession() {
    const mediaSession = nav?.mediaSession;
    if (!mediaSession) return;
    const playing = context?.state === 'running' && !pausedByMediaSession && hasActiveAudio();
    try {
      mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch {}
    let title;
    if (musicVolume()) {
      lastTrackUrl = mapMusic(engine.movement.position, lastTrackUrl);
      title = TRACK_TITLES.get(lastTrackUrl) ?? 'Planet Alpha';
    } else if (natureVolume()) {
      title = 'Nature & motion';
    } else {
      title = 'Planet Alpha';
    }
    if (title !== lastMediaTitle) {
      lastMediaTitle = title;
      const info = { title, artist: 'Planet Alpha', album: 'Planet Alpha' };
      try {
        mediaSession.metadata = typeof globalThis.MediaMetadata === 'function'
          ? new globalThis.MediaMetadata(info)
          : info;
      } catch {}
    }
  }
  function bindMediaActions() {
    const mediaSession = nav?.mediaSession;
    if (mediaActionsBound || !mediaSession?.setActionHandler) return;
    mediaActionsBound = true;
    try {
      mediaSession.setActionHandler('pause', () => {
        pausedByMediaSession = true;
        updateMusic?.(null);
        context?.suspend?.().catch(() => {});
        pauseKeepalive();
        syncMediaSession();
      });
      mediaSession.setActionHandler('play', () => {
        pausedByMediaSession = false;
        retryingResume = false;
        start();
        syncKeepalive({ fromGesture: true });
        syncMediaSession();
      });
    } catch {}
  }

  const musicVolume = bindChannel('music', value => {
    if (music && context) music.gain.setTargetAtTime(value, context.currentTime, .035);
    updateMusic?.(value ? engine.movement.position : null, Boolean(value));
    syncKeepalive({ fromGesture: true });
    syncMediaSession();
  }, musicPreset, doc, storage);
  const natureVolume = bindChannel('nature', value => {
    if (nature && context) nature.gain.setTargetAtTime(value, context.currentTime, .035);
    syncKeepalive({ fromGesture: true });
    syncMediaSession();
  }, naturePreset, doc, storage);
  const backgroundAudio = bindToggle('background-audio', enabled => {
    if (enabled) syncKeepalive({ fromGesture: true });
    else pauseKeepalive();
    syncMediaSession();
  }, true, doc, storage);
  const elfVoice = bindToggle('elf-voice', () => {}, true, doc, storage);
  const voiceCache = new Map();
  let activeVoice = null;
  let activeVoiceToken = 0;

  function stopVoice() {
    activeVoiceToken++;
    if (activeVoice) {
      try { activeVoice.stop(); } catch {}
      try { activeVoice.disconnect(); } catch {}
      activeVoice = null;
    }
  }

  function speakElf(lineId) {
    const entry = elfDialogue[lineId];
    if (!entry) return;
    start({ type: 'click' });
    if (!context) return;
    stopVoice();
    const token = activeVoiceToken;
    // Soft fairy chime immediately on tap.
    const chimes = updateNature?.chimes ?? [];
    if (chimes.length && (natureVolume() > 0 || elfVoice())) {
      try {
        const chimeSrc = context.createBufferSource();
        chimeSrc.buffer = chimes[lineId % chimes.length];
        const chimeGain = context.createGain();
        chimeGain.gain.value = Math.max(.26, natureVolume() * .75);
        chimeSrc.connect(chimeGain);
        chimeGain.connect(context.destination);
        chimeSrc.start();
      } catch {}
    }
    if (!elfVoice()) return;
    const load = voiceCache.has(entry.file)
      ? Promise.resolve(voiceCache.get(entry.file))
      : fetchAudioBuffer(entry.file, context).then(buf => {
        voiceCache.set(entry.file, buf);
        return buf;
      });
    load.then(buf => {
      if (token !== activeVoiceToken || !context || context.state !== 'running') return;
      const src = context.createBufferSource();
      src.buffer = buf;
      const level = context.createGain();
      level.gain.value = .88;
      src.connect(level);
      level.connect(context.destination);
      src.onended = () => {
        if (activeVoice === src) activeVoice = null;
        try { level.disconnect(); } catch {}
      };
      activeVoice = src;
      src.start(context.currentTime + .12);
    }).catch(() => {});
  }
  update.speakElf = speakElf;

  let animalPlayIndex = 0;
  function playAnimalSound(kind) {
    start({ type: 'click' });
    if (!context || (natureVolume() <= 0 && !elfVoice())) return;
    const trigger = () => {
      const pool = updateNature?.animals?.[kind];
      if (!pool?.length || !context) return;
      try {
        const src = context.createBufferSource();
        src.buffer = pool[animalPlayIndex++ % pool.length];
        if (src.playbackRate) src.playbackRate.value = .94 + Math.random() * .14;
        const level = context.createGain();
        level.gain.value = Math.max(.42, Math.min(.88, natureVolume() * 1.15));
        src.connect(level);
        level.connect(context.destination);
        src.start();
      } catch {}
    };
    if (context.state === 'running') trigger();
    else context.resume?.().then(() => { if (context.state === 'running') trigger(); }).catch(() => {});
  }
  update.playAnimalSound = playAnimalSound;

  function update() {
    if (context?.state !== 'running' || !updateNature) return;
    if (musicVolume() && !pausedByMediaSession) updateMusic(engine.movement.position);
    updateNature(engine);
    syncMediaSession();
  }
  function start(event) {
    if (event?.type === 'pointerdown' && event.pointerType && event.pointerType !== 'mouse') return;
    if (event) {
      pausedByMediaSession = false;
      retryingResume = false;
    }
    bindMediaActions();
    if (context?.state === 'running') {
      syncKeepalive({ fromGesture: Boolean(event) });
      syncMediaSession();
      if (!pausedByMediaSession && musicVolume()) updateMusic?.(engine.movement.position, Boolean(event));
      return;
    }
    if (!context) {
      const ResolvedCtx = AudioCtx ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
      try {
        context = new ResolvedCtx();
        music = gain(context, context.destination);
        nature = gain(context, context.destination);
        music.gain.value = musicVolume();
        nature.gain.value = natureVolume();
        updateMusic = musicFactory(context, music, report, { clear });
        updateNature = natureFactory(context, nature);
        context.addEventListener?.('statechange', () => {
          if (context.state === 'running') {
            retryingResume = false;
            syncKeepalive();
            syncMediaSession();
            if (!pausedByMediaSession && musicVolume() && (!doc.hidden || backgroundAudio())) {
              updateMusic?.(engine.movement.position, false);
            }
          } else if (doc.hidden && backgroundAudio() && !pausedByMediaSession && hasActiveAudio()
              && (context.state === 'suspended' || context.state === 'interrupted') && !retryingResume) {
            retryingResume = true;
            context.resume().catch(() => {});
          }
        });
      } catch (error) {
        report('Audio', error);
        return;
      }
    }
    syncKeepalive({ fromGesture: Boolean(event) });
    if (event && context.state !== 'running') {
      try {
        const silent = context.createBufferSource();
        silent.buffer = context.createBuffer(1, 1, 22050);
        silent.connect(context.destination);
        silent.start(0);
      } catch {}
    }
    if (context.state !== 'running') {
      context.resume().then(() => {
        clear('Audio');
        syncKeepalive();
        syncMediaSession();
        if ((!doc.hidden || backgroundAudio()) && !pausedByMediaSession && musicVolume()) {
          updateMusic?.(engine.movement.position, true);
        }
      }).catch(error => {
        if (event) report('Audio', error);
      });
    } else {
      syncMediaSession();
    }
    if (!pausedByMediaSession && musicVolume()) updateMusic?.(engine.movement.position, Boolean(event));
  }
  const gestureOptions = { capture: true, passive: true };
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    win.addEventListener(type, start, gestureOptions);
  }
  doc.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (doc.hidden) {
      if (backgroundAudio() && !pausedByMediaSession && hasActiveAudio()) {
        syncKeepalive();
        if (context.state !== 'running') context.resume().catch(() => {});
        syncMediaSession();
        return;
      }
      updateMusic?.(null);
      context.suspend().catch(() => {});
      pauseKeepalive();
      syncMediaSession();
    } else {
      retryingResume = false;
      if (!pausedByMediaSession) start();
    }
  });
  return update;
}
