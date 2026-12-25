import { MathUtils } from 'three';
import { makeSounds } from '../generators/sounds.js';
import { bank, desert, ground, moonSquare, tau, valleyDistance, wetland } from '../world/land.js';

const forest = new URL('../asset/bgm/DragonMaster-Twilight tranquite.mp3', import.meta.url).href;
const moon = new URL('../asset/bgm/DragonMaster-Sunlight on the Rainbow Waterfall.mp3', import.meta.url).href;
const valley = new URL('../asset/bgm/Peach Blossom Valley.mp3', import.meta.url).href;
const sands = new URL('../asset/bgm/Giza-Sunbeams over Giza.mp3', import.meta.url).href;
const lakes = new URL('../asset/bgm/CrystalWorld.mp3', import.meta.url).href;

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
  const flight = flying && !ride && !interactions.focused ? .16 + .84 * speed : 0;
  const lightway = ride && !ride.route.cart ? (ride.route.trunk ? 1 : .75) : 0;
  const shore = Math.hypot(Math.max(0, bank(x, z)), y);
  const mix = {
    wind: outside * (.24 + .44 * altitude + .31 * flight + .45 * lightway),
    crickets: outside * (.1 + .9 * night) * (1 - altitude) * (1 - .8 * desert(x, z)),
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

function gain(context, output) {
  const node = context.createGain();
  node.gain.value = 0;
  node.connect(output);
  return node;
}

function createNature(context, output) {
  const { step, ...loops } = makeSounds(context);
  const levels = {};
  for (const [name, buffer] of Object.entries(loops)) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = gain(context, output);
    levels[name] = level.gain;
    source.connect(level);
    source.start();
  }
  let lastStep;
  return ({ movement, assets, chunks }) => {
    const mix = natureMix(movement, assets.night.value, chunks.loaded.values());
    for (const name in levels) {
      levels[name].setTargetAtTime(mix[name], context.currentTime, name === 'flight' ? .1 : .28);
    }
    const { velocity, stride } = movement;
    if (movement.flying || movement.fallSpeed || movement.ride || movement.interactions.focused
        || Math.hypot(velocity.x, velocity.z) < .25) {
      lastStep = undefined;
    } else if (lastStep === undefined || stride - lastStep >= tau) {
      const source = context.createBufferSource();
      source.buffer = step;
      source.playbackRate.value = .87 + Math.random() * .26;
      source.connect(output);
      source.start();
      lastStep = stride;
    }
  };
}

function createMusic(context, output, report) {
  const players = new Map();
  let current;
  return position => {
    const url = position && mapMusic(position, current);
    if (url === current) return;
    current = url;
    if (!url) {
      for (const player of players.values()) {
        clearTimeout(player.stop);
        player.stop = setTimeout(() => player.audio.pause(), 250);
      }
      return;
    }
    if (!players.has(url)) {
      const audio = new Audio(url);
      audio.loop = true;
      const level = gain(context, output);
      context.createMediaElementSource(audio).connect(level);
      players.set(url, { audio, level });
    }
    const next = players.get(url);
    clearTimeout(next.stop);
    next.audio.play().then(() => {
      if (current !== url) return;
      for (const player of players.values()) {
        const active = player === next;
        player.level.gain.setTargetAtTime(active ? 1 : 0, context.currentTime, .55);
        clearTimeout(player.stop);
        if (!active) player.stop = setTimeout(() => player.audio.pause(), 3500);
      }
    }).catch(error => {
      if (current === url) report('Map music', error);
    });
  };
}

function bindChannel(id, change) {
  const toggle = document.getElementById(id), slider = document.getElementById(`${id}-volume`);
  const output = slider.nextElementSibling;
  const key = `planet-alpha:${id}`;
  try {
    toggle.checked = localStorage.getItem(key) !== 'off';
    slider.value = localStorage.getItem(`${key}:volume`) ?? slider.value;
  } catch (error) {
    console.warn('Could not read sound settings', error);
  }
  const volume = () => toggle.checked ? slider.valueAsNumber / 100 : 0;
  const display = () => { output.value = toggle.checked ? `${slider.value}%` : 'Off'; };
  display();
  slider.oninput = toggle.onchange = event => {
    if (event.target === slider) toggle.checked = true;
    display();
    change(volume());
    try {
      localStorage.setItem(key, toggle.checked ? 'on' : 'off');
      localStorage.setItem(`${key}:volume`, slider.value);
    } catch (error) {
      console.warn('Could not save sound settings', error);
    }
  };
  return volume;
}

export function bindAudio(engine) {
  let context, music, nature, updateMusic, updateNature;
  function report(name, error) {
    console.error(name, error);
    const message = document.getElementById('audio-error');
    message.textContent = `${name} unavailable: ${error.message}`;
    message.hidden = false;
  }
  const musicVolume = bindChannel('music', value => {
    music?.gain.setTargetAtTime(value, context.currentTime, .035);
    updateMusic?.(value ? engine.movement.position : null);
  });
  const natureVolume = bindChannel('nature', value => nature?.gain.setTargetAtTime(value, context.currentTime, .035));
  function update() {
    if (context?.state !== 'running' || !updateNature) return;
    if (musicVolume()) updateMusic(engine.movement.position);
    updateNature(engine);
  }
  function start(event) {
    if (event?.type === 'pointerdown' && event.pointerType !== 'mouse') return;
    if (context?.state === 'running' && event) return;
    if (!context) {
      try {
        context = new AudioContext();
        music = gain(context, context.destination);
        nature = gain(context, context.destination);
        music.gain.value = musicVolume();
        nature.gain.value = natureVolume();
        updateMusic = createMusic(context, music, report);
        updateNature = createNature(context, nature);
      } catch (error) {
        report('Audio', error);
        return;
      }
    }
    if (context.state !== 'running') context.resume().catch(error => report('Audio', error));
    if (musicVolume()) updateMusic?.(engine.movement.position);
  }
  window.addEventListener('pointerdown', start);
  window.addEventListener('pointerup', start);
  window.addEventListener('keydown', start);
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) {
      updateMusic?.(null);
      context.suspend().catch(error => report('Audio', error));
    } else start();
  });
  return update;
}
