import { random, tau } from '../world/land.js';

// Render short mono buffers once, not in the animation loop.
export function makeSounds(context) {
  const rate = 22050, rand = random(1097);
  const noise = () => 2 * rand() - 1;
  function buffer(seconds, sample) {
    const sound = context.createBuffer(1, Math.round(rate * seconds), rate);
    const data = sound.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] = sample(t) * Math.min(1, t * 500, (seconds - t) * 500);
    }
    return sound;
  }

  let breeze = 0, gust = 0;
  const wind = buffer(11, t => {
    const swell = .65 + .18 * Math.sin(t * tau * 2 / 11) + .15 * Math.sin(t * tau * 5 / 11);
    breeze += .13 * swell * (noise() - breeze);
    gust += .06 * (breeze - gust);
    return gust * swell;
  });

  let stream = 0, splash = 0, bubble = 0, pitch = 0, phase = 0;
  const water = buffer(7, t => {
    stream += .36 * (noise() - stream);
    splash += .08 * (stream - splash);
    if (rand() < .0014) {
      pitch = 480 + rand() * 1450;
      bubble = .05 + .1 * rand();
      phase = 0;
    }
    phase += tau * pitch / rate;
    pitch *= 1.00045;
    bubble *= .996;
    return (.21 * stream + .17 * splash) * (.86 + .14 * Math.sin(t * tau * 3 / 7))
      + bubble * Math.sin(phase);
  });

  let coal = 0, pop = 0;
  const fire = buffer(9, () => {
    coal += .045 * (noise() - coal);
    if (rand() < .0008) pop = .08 + .62 * rand() ** 4;
    pop *= .988;
    return .45 * coal + noise() * (.028 + pop);
  });

  const crickets = buffer(13, () => 0);
  const insects = crickets.getChannelData(0);
  for (const hz of [3540, 4170, 4630]) {
    for (let start = rand(); start < 12.7; start += .45 + 1.6 * rand()) {
      const volume = .018 + .056 * rand();
      const count = 3 + Math.floor(3 * rand());
      for (let i = 0; i < rate * .046 * count; i++) {
        const t = i / rate;
        const pulse = Math.max(0, Math.sin(t * tau / .046));
        insects[Math.floor(start * rate) + i] += volume * pulse ** 2 * Math.sin(t * tau * hz);
      }
    }
  }

  let rush = 0;
  const flight = buffer(2.8, t => {
    rush += .24 * (noise() - rush);
    return rush * (.06 + .55 * (.5 + .5 * Math.cos(t * tau / .7)) ** 4);
  });
  let air = 0;
  const lightway = buffer(6, t => {
    air += .09 * (noise() - air);
    const wave = Math.sin(t * tau * 7 / 6);
    return .43 * air + .045 * Math.sin(t * tau * 110 + wave)
      + .023 * Math.sin(t * tau * 330 - wave) + .014 * wave * Math.sin(t * tau * 660);
  });

  let gravel = 0;
  const step = buffer(.22, t => {
    gravel += .48 * (noise() - gravel);
    const heel = Math.sin(tau * (115 - t * 230) * t) * Math.exp(-37 * t);
    const scuff = Math.exp(-22 * t) + .42 * Math.exp(-65 * Math.abs(t - .075));
    return .34 * heel + .53 * gravel * scuff;
  });

  const birds = buffer(19, () => 0);
  const song = birds.getChannelData(0);
  const motifs = [[1, 1.14, 1.24], [1.16, .96, 1.16, .96], [1, 1.22, .94, 1.12], [1.18, 1]];
  for (const [register, distant] of [[3100, 1], [3850, .52]]) {
    for (let start = .5 + rand() * 1.1; start < 17.8; start += 1.65 + 2.35 * rand()) {
      const style = Math.floor(3 * rand());
      const notes = style === 1 ? [1, .94 + .12 * rand()] : motifs[Math.floor(motifs.length * rand())];
      const base = register * (.86 + .26 * rand());
      const volume = distant * (.052 + .058 * rand());
      let cursor = start;
      for (let n = 0; n < notes.length; n++) {
        const duration = style === 1 ? .11 + .05 * rand() : .036 + .028 * rand();
        const gap = style === 1 ? .035 : .026 + .034 * rand();
        const pitch = base * notes[n];
        const sweep = style === 0 ? -.26 - .14 * rand() : .15 + .18 * rand();
        const flutter = style === 1 ? 46 + 22 * rand() : 0;
        const samples = Math.round(rate * duration);
        const offset = Math.floor(cursor * rate);
        let phase = 0;
        for (let i = 0; i < samples && offset + i < song.length; i++) {
          const u = i / samples, t = i / rate;
          const shape = style === 2 ? 1 + sweep * Math.sin(Math.PI * u) : 1 + sweep * u ** .75;
          const freq = pitch * shape * (flutter ? 1 + .055 * Math.sin(tau * flutter * t) : 1);
          phase += tau * freq / rate;
          const am = flutter ? .58 + .42 * Math.sin(tau * flutter * t) : 1;
          const env = Math.sin(Math.PI * u) ** 1.3 * Math.exp(-2.1 * u) * 1.75 * am;
          song[offset + i] += volume * env * (Math.sin(phase) + (freq < 5000 ? .12 * Math.sin(2 * phase) : 0));
        }
        cursor += duration + gap;
      }
    }
  }
  return { step, wind, water, fire, crickets, birds, flight, lightway };
}
