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

  let air1 = 0, air2 = 0;
  const lightway = buffer(6, t => {
    air1 += .08 * (noise() - air1);
    air2 += .07 * (air1 - air2);
    const wave = Math.sin(t * tau * 7 / 6);
    return .28 * air2 + .028 * Math.sin(t * tau * 110 + wave)
      + .015 * Math.sin(t * tau * 330 - wave) + .009 * wave * Math.sin(t * tau * 660);
  });

  let whoosh1 = 0, whoosh2 = 0, plume1 = 0, plume2 = 0;
  const flight = buffer(2.8, t => {
    const n = noise();
    const phase = t * tau / .7;
    const down = Math.max(0, Math.sin(phase)) ** 2.1;
    const up = Math.max(0, -Math.sin(phase - .35)) ** 3.4;
    const cut = .04 + .21 * down + .09 * up;
    whoosh1 += cut * (n - whoosh1);
    whoosh2 += cut * (whoosh1 - whoosh2);
    plume1 += .3 * (n - whoosh1 - plume1);
    plume2 += .25 * (plume1 - plume2);
    return whoosh2 * (.68 * down + .17 * up) + plume2 * (.095 * down ** 1.5 + .048 * up);
  });

  const steps = {
    ground: Array.from({ length: 3 }, () => {
      let low = 0, mid1 = 0, mid2 = 0;
      const tone = 118 + 16 * rand(), crisp = .28 + .08 * rand();
      return buffer(.15, t => {
        const n = noise();
        low += .11 * (n - low);
        mid1 += crisp * (n - low * .75 - mid1);
        mid2 += .34 * (mid1 - mid2);
        const onset = Math.min(1, t * 220);
        const tap = Math.sin(tau * (tone - t * 175) * t) * Math.exp(-46 * t);
        const roll = Math.exp(-32 * t) + .34 * Math.exp(-82 * Math.abs(t - .052));
        return onset * (.17 * tap + .47 * mid2 * roll);
      });
    }),
    grass: Array.from({ length: 3 }, () => {
      let low = 0, leaf1 = 0, leaf2 = 0, stalk = 0;
      const peakAt = .038 + .014 * rand();
      return buffer(.19, t => {
        const n = noise();
        const sweep = .28 + .3 * Math.sin(Math.PI * Math.min(1, t / .16));
        low += .15 * (n - low);
        leaf1 += sweep * (n - low - leaf1);
        leaf2 += .46 * (leaf1 - leaf2);
        if (rand() < .04) stalk = (.07 + .09 * rand()) * (rand() > .5 ? 1 : -1);
        stalk *= .88;
        const brush = (Math.sin(Math.PI * Math.min(1, t / .175)) ** 1.3 * Math.exp(-6.2 * Math.max(0, t - peakAt)))
          + .26 * Math.exp(-72 * Math.abs(t - .095));
        const turf = Math.sin(tau * (84 - t * 120) * t) * Math.exp(-52 * t);
        return .042 * turf + (.36 * leaf2 + .72 * stalk) * brush;
      });
    }),
    water: Array.from({ length: 3 }, () => {
      let low = 0, sheet1 = 0, sheet2 = 0, fine = 0, bead = 0;
      const drops = Array.from({ length: 7 }, (_, i) => ({
        at: .014 + i * .026 + .018 * rand(),
        hz: 1150 + 1650 * rand(),
        amp: .028 + .042 * rand(),
        phase: 0
      }));
      return buffer(.26, t => {
        const n = noise();
        if (rand() < .17 * Math.exp(-7 * t)) bead = (.45 + .55 * rand()) * n;
        bead *= .84;
        const splash = .55 * n + .95 * bead;
        const cut = .48 - .3 * Math.min(1, t / .24);
        low += .08 * (splash - low);
        sheet1 += cut * (splash - low - sheet1);
        sheet2 += cut * (sheet1 - sheet2);
        fine += .62 * (splash - sheet1 - fine);
        const slap = Math.sin(tau * (240 - t * 420) * t) * Math.exp(-54 * t);
        const spray = Math.min(1, t * 180) * (.75 * Math.exp(-16 * t) + .45 * Math.exp(-40 * Math.abs(t - .048)));
        let trickle = 0;
        for (const d of drops) {
          const dt = t - d.at;
          if (dt > 0 && dt < .015) {
            d.phase += tau * d.hz / rate;
            d.hz *= 1.0018;
            trickle += d.amp * Math.sin(Math.PI * dt / .015) * Math.sin(d.phase);
          }
        }
        return .095 * slap + (.44 * sheet2 + .18 * fine * Math.exp(-26 * t)) * spray + trickle;
      });
    })
  };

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
  // Soft harp/celesta-like fairy chime syllables for greeting elves.
  const chimes = [[659.25, 987.77, 1318.51], [587.33, 880, 1174.66], [783.99, 1046.5, 1567.98]].map(chord =>
    buffer(.32, t => {
      let sum = 0;
      chord.forEach((hz, idx) => {
        const dt = t - idx * .055;
        if (dt <= 0) return;
        const env = Math.min(1, dt * 160) * Math.exp(-9.5 * dt);
        sum += env * (.52 / (idx + 1)) * (Math.sin(tau * hz * dt) + .22 * Math.sin(tau * hz * 2 * dt));
      });
      return sum * .42;
    })
  );
  return { step: steps.ground[0], steps, wind, water, fire, crickets, birds, flight, lightway, chimes };
}
