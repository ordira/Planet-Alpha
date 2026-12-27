import * as T from 'three';
import { bank, biome, ground, overlapsBuildingPoint, random, tau } from '../world/geography.js';
import { elfProfile } from '../world/elfDialogue.js';

function shadowed(mesh, detailed) {
  mesh.castShadow = detailed;
  mesh.receiveShadow = true;
  return mesh;
}

function turnTowards(current, target, maxStep) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + Math.max(-maxStep, Math.min(maxStep, delta));
}

function canWalkTo(nx, nz, refY, radius, collisions, minBank = .85) {
  if (bank(nx, nz) < minBank) return false;
  const h = ground(nx, nz);
  if (Math.abs(h - refY) > .65) return false;
  if (overlapsBuildingPoint(nx, h + .3, nz, radius + .35)) return false;
  if (collisions?.blocked(nx, h + .05, nz, radius, .8)) return false;
  return true;
}

function wingMaterial(assets, color) {
  const id = `part:wing-mesh:${color}`;
  if (!assets.materials[id]) {
    const mat = assets.materials[id] = assets.materials.solid.clone();
    mat.color.set(color);
    mat.transparent = true;
    mat.opacity = .58;
    mat.side = T.DoubleSide;
    mat.depthWrite = false;
  }
  return assets.materials[id];
}

function petalMaterial(assets, color) {
  const id = `part:petal-mesh:${color}`;
  if (!assets.materials[id]) {
    const mat = assets.materials[id] = assets.materials.solid.clone();
    mat.color.multiply(new T.Color(color));
    mat.side = T.DoubleSide;
  }
  return assets.materials[id];
}

export function turtle(b, x, z, size) {
  const root = new T.Group();
  root.scale.setScalar(size);
  const startY = ground(x, z);
  root.position.set(x, startY, z);

  const shell = new T.Group();
  root.add(shell);
  shadowed(b.part(shell, 'ball', 0x258474, 0, .35, 0, .62, .39, .73), b.detailed);
  shadowed(b.part(shell, 'ball', 0xffcf62, 0, .23, 0, .65, .13, .77), b.detailed);

  const bloom = new T.Group();
  bloom.name = 'turtle-flower';
  bloom.position.set(0, .72, 0);
  shell.add(bloom);
  const pMat = petalMaterial(b.assets, 0xff8295);
  const fr = .44;
  for (let i = 0; i < 10; i++) {
    const petal = new T.Mesh(b.assets.shapes.leaf, pMat);
    petal.scale.set(fr * .39, fr, fr * .67);
    petal.rotation.set(1.42, i * tau / 10, 0, 'YXZ');
    shadowed(petal, b.detailed);
    bloom.add(petal);
  }
  b.part(bloom, 'bud', 0xffc034, 0, fr * .08, 0, fr * .34, fr * .23, fr * .34, 'glow');

  const head = new T.Group();
  head.position.set(0, .36, .77);
  shell.add(head);
  shadowed(b.part(head, 'ball', 0xa5d266, 0, 0, 0, .28, .23, .32), b.detailed);
  for (const side of [-1, 1]) {
    shadowed(b.part(head, 'ball', 0x1b4341, .16 * side, .05, .23, .044, .061, .047), b.detailed);
  }

  const legs = [];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const leg = new T.Group();
      leg.position.set(.45 * side, .16, .43 * end);
      shadowed(b.part(leg, 'ball', 0x88b957, 0, -.04, 0, .16, .15, .21), b.detailed);
      root.add(leg);
      legs.push({ group: leg, phase: side * end > 0 ? 0 : Math.PI });
    }
  }

  const rand = random(x * 43 + z * 89);
  const phase = rand() * tau;
  const speed = .28 + rand() * .10;
  let px = x, pz = z, yaw = rand() * tau;
  let state = 'crawl', timer = 0, walkPhase = phase;
  let goalX = x, goalZ = z, hasGoal = false;
  let lastTime = null;

  root.rotation.y = yaw;
  root.userData.animal = { kind: 'turtle', size, homeX: x, homeZ: z, hitOffset: .38 * size, hitRadius: .75 * size };
  root.userData.reactUntil = 0;
  root.userData.reactStart = 0;
  b.animals?.push(root);
  b.root.add(root);

  function pickGoal(collisions) {
    const curY = ground(px, pz);
    const homeDist = Math.hypot(px - x, pz - z);
    for (let i = 0; i < 10; i++) {
      const angle = homeDist > 1.4
        ? Math.atan2(x - px, z - pz) + (rand() - .5) * 1.4
        : rand() * tau;
      const dist = .9 + rand() * 1.3;
      const tx = px + Math.sin(angle) * dist;
      const tz = pz + Math.cos(angle) * dist;
      if (Math.hypot(tx - x, tz - z) > 2.4) continue;
      if (!canWalkTo(tx, tz, curY, .52 * size, collisions)) continue;
      if (!canWalkTo((px + tx) / 2, (pz + tz) / 2, curY, .52 * size, collisions)) continue;
      goalX = tx;
      goalZ = tz;
      hasGoal = true;
      return true;
    }
    hasGoal = false;
    return false;
  }

  b.animations.push((time, camera, player, dt, collisions) => {
    root.visible = !camera || Math.hypot(camera.x - px, camera.z - pz) < 42;
    if (!root.visible) return;
    const step = Math.min(Math.max(dt ?? (lastTime == null ? .016 : time - lastTime), 0), .1);
    lastTime = time;
    const curY = ground(px, pz);

    if (root.userData.reactUntil > time) {
      const u = Math.max(0, time - root.userData.reactStart);
      if (player) yaw = turnTowards(yaw, Math.atan2(player.x - px, player.z - pz), step * 2.4);
      head.position.z = .77 + .07 * Math.sin(Math.min(1, u * 2.2) * Math.PI * .5);
      head.rotation.x = -.14 + .16 * Math.sin(u * 6.5);
      head.rotation.y = .08 * Math.sin(u * 4.5);
      bloom.rotation.z = .08 * Math.sin(u * 8);
      shell.rotation.z *= Math.max(0, 1 - step * 6);
      for (const leg of legs) leg.group.rotation.x *= Math.max(0, 1 - step * 6);
      root.position.set(px, curY, pz);
      root.rotation.y = yaw;
      return;
    }

    bloom.rotation.z *= Math.max(0, 1 - step * 6);
    head.rotation.x *= Math.max(0, 1 - step * 5);

    if (state === 'crawl') {
      if (!hasGoal && !pickGoal(collisions)) {
        state = 'rest';
        timer = 1.0 + rand() * 1.5;
      } else {
        const dx = goalX - px, dz = goalZ - pz;
        const dist = Math.hypot(dx, dz);
        if (dist < .2) {
          hasGoal = false;
          state = 'rest';
          timer = 2.2 + rand() * 2.8;
        } else {
          const targetYaw = Math.atan2(dx, dz);
          yaw = turnTowards(yaw, targetYaw, step * 1.25);
          const headingDiff = Math.abs(Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw)));
          if (headingDiff < .9) {
            const move = Math.min(dist, speed * step);
            const nx = px + Math.sin(yaw) * move;
            const nz = pz + Math.cos(yaw) * move;
            if (Math.hypot(nx - x, nz - z) <= 2.6 && canWalkTo(nx, nz, curY, .52 * size, collisions)) {
              px = nx;
              pz = nz;
            } else {
              hasGoal = false;
              state = 'rest';
              timer = 1.0 + rand() * 1.5;
            }
          }
          walkPhase += step * 4.2;
          for (const leg of legs) leg.group.rotation.x = Math.sin(walkPhase + leg.phase) * .42;
          shell.rotation.z = Math.sin(walkPhase) * .045;
          head.position.z = .77 + .025 * Math.sin(walkPhase * 2);
          head.rotation.y = .08 * Math.sin(walkPhase);
        }
      }
    } else {
      timer -= step;
      const damp = Math.max(0, 1 - step * 5);
      for (const leg of legs) leg.group.rotation.x *= damp;
      shell.rotation.z *= damp;
      head.position.z = .77 + .012 * Math.sin(time * 1.4 + phase);
      head.rotation.y = .18 * Math.sin(time * .8 + phase);
      if (timer <= 0) {
        if (pickGoal(collisions)) state = 'crawl';
        else timer = 1.0 + rand() * 1.5;
      }
    }

    root.position.set(px, ground(px, pz), pz);
    root.rotation.y = yaw;
  });
}

export function rabbit(b, x, z, size, color) {
  const root = new T.Group();
  root.scale.setScalar(size);
  root.position.set(x, ground(x, z), z);

  const body = new T.Group();
  root.add(body);
  shadowed(b.part(body, 'ball', color, 0, .33, 0, .35, .34, .43), b.detailed);
  shadowed(b.part(body, 'ball', 0xfff7db, 0, .39, -.38, .18, .18, .18), b.detailed);

  const head = new T.Group();
  head.position.set(0, .65, .23);
  body.add(head);
  shadowed(b.part(head, 'ball', color, 0, 0, 0, .35, .31, .32), b.detailed);
  shadowed(b.part(head, 'ball', 0xff8090, 0, -.04, .33, .053, .038, .033), b.detailed);

  const ears = [];
  for (const s of [-1, 1]) {
    shadowed(b.part(head, 'ball', 0x293440, .14 * s, .04, .28, .043, .063, .042), b.detailed);
    const ear = new T.Group();
    ear.position.set(.14 * s, .16, .01);
    ear.rotation.z = -.24 * s;
    shadowed(b.part(ear, 'ball', 0x82c758, 0, .29, 0, .115, .36, .098), b.detailed);
    shadowed(b.part(ear, 'ball', 0xffefc8, 0, .29, .05, .06, .27, .068), b.detailed);
    head.add(ear);
    ears.push({ group: ear, s });
    shadowed(b.part(body, 'ball', color, .2 * s, .1, .22, .14, .11, .19), b.detailed);
    shadowed(b.part(body, 'ball', color, .22 * s, .1, -.16, .15, .11, .22), b.detailed);
  }

  const rand = random(x * 73 + z * 31);
  const phase = rand() * tau;
  let px = x, pz = z, yaw = rand() * tau;
  let state = 'idle', timer = .35 + rand() * 1.4;
  let sx = x, sz = z, tx = x, tz = z, hopTime = 0, hopDur = .45, hopHeight = .4 * size, targetYaw = yaw;
  let lastTime = null;

  root.rotation.y = yaw;
  root.userData.animal = { kind: 'rabbit', size, homeX: x, homeZ: z, hitOffset: .45 * size, hitRadius: Math.max(.52, .72 * size) };
  root.userData.reactUntil = 0;
  root.userData.reactStart = 0;
  b.animals?.push(root);
  b.root.add(root);

  function startHop(collisions) {
    const curY = ground(px, pz);
    const homeDist = Math.hypot(px - x, pz - z);
    for (let i = 0; i < 8; i++) {
      const heading = homeDist > 1.8
        ? Math.atan2(x - px, z - pz) + (rand() - .5) * 1.3
        : yaw + (rand() - .5) * 2.2;
      const dist = .75 + rand() * .8;
      const nx = px + Math.sin(heading) * dist;
      const nz = pz + Math.cos(heading) * dist;
      if (Math.hypot(nx - x, nz - z) > 3.0) continue;
      if (!canWalkTo(nx, nz, curY, .42 * size, collisions)) continue;
      if (!canWalkTo((px + nx) / 2, (pz + nz) / 2, curY, .42 * size, collisions)) continue;
      sx = px;
      sz = pz;
      tx = nx;
      tz = nz;
      hopTime = 0;
      hopDur = .42 + rand() * .14;
      hopHeight = (.34 + rand() * .18) * size;
      targetYaw = Math.atan2(tx - sx, tz - sz);
      state = 'hop';
      return true;
    }
    return false;
  }

  b.animations.push((time, camera, player, dt, collisions) => {
    root.visible = !camera || Math.hypot(camera.x - px, camera.z - pz) < 42;
    if (!root.visible) return;
    const step = Math.min(Math.max(dt ?? (lastTime == null ? .016 : time - lastTime), 0), .1);
    lastTime = time;

    if (root.userData.reactUntil > time) {
      if (state === 'hop') state = 'idle';
      timer = .6;
      const u = Math.max(0, time - root.userData.reactStart);
      if (player) yaw = turnTowards(yaw, Math.atan2(player.x - px, player.z - pz), step * 9);
      const bounce = Math.abs(Math.sin(u * Math.PI * 2.2)) * .32 * size;
      root.position.set(px, ground(px, pz) + bounce, pz);
      body.rotation.x = -.12 * Math.sin(u * Math.PI * 4.4);
      body.scale.set(1, 1 + .04 * Math.sin(u * Math.PI * 4.4), 1);
      head.rotation.x = 0;
      head.rotation.z = .12 * Math.sin(u * 10);
      for (const ear of ears) ear.group.rotation.x = .22 + .15 * Math.sin(u * 14);
      root.rotation.y = yaw;
      return;
    }

    head.rotation.z *= Math.max(0, 1 - step * 8);

    if (state === 'hop') {
      hopTime += step;
      const u = Math.min(1, hopTime / hopDur);
      px = sx + (tx - sx) * u;
      pz = sz + (tz - sz) * u;
      yaw = turnTowards(yaw, targetYaw, step * 11);
      const arc = 4 * u * (1 - u) * hopHeight;
      root.position.set(px, ground(px, pz) + arc, pz);
      body.rotation.x = -(1 - 2 * u) * .28;
      body.scale.set(1 - .06 * Math.sin(Math.PI * u), 1 + .08 * Math.sin(Math.PI * u), 1);
      head.rotation.x = -.08 * Math.sin(Math.PI * u);
      for (const ear of ears) ear.group.rotation.x = -.32 * Math.sin(Math.PI * u);
      if (u >= 1) {
        body.scale.set(1, 1, 1);
        state = 'idle';
        timer = rand() < .45 ? .12 + rand() * .18 : 1.0 + rand() * 2.2;
      }
    } else {
      root.position.set(px, ground(px, pz), pz);
      body.rotation.x *= Math.max(0, 1 - step * 10);
      body.scale.set(1, 1 + .03 * Math.sin(time * 4.2 + phase), 1);
      head.rotation.x = .08 * Math.sin(time * 3.1 + phase);
      for (const ear of ears) {
        ear.group.rotation.x = .06 * Math.sin(time * (ear.s < 0 ? 2.7 : 3.3) + phase + ear.s);
      }
      timer -= step;
      if (timer <= 0 && !startHop(collisions)) {
        timer = .7 + rand() * .8;
      }
    }

    root.rotation.y = yaw;
  });
}

export function winged(assets, elf, color) {
  const root = new T.Group(), wings = [], limbs = [];
  const accents = [];
  function material(c, bright) {
    const style = bright ? 'glow' : 'solid';
    const id = `${style}-${c}`;
    if (!assets.materials[id]) {
      const mat = assets.materials[id] = assets.materials[style].clone();
      mat.color.set(c).multiplyScalar(bright ? 1.12 : 1);
    }
    return assets.materials[id];
  }
  function part(c, x, y, z, w, h, d, bright = false) {
    const mesh = new T.Mesh(assets.shapes.ball, material(c, bright));
    if (elf && (bright || c === 0x438c58 || c === 0x93ef70 || c === 0x426d55)) accents.push({ mesh, c, bright });
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  part(color, 0, 0, 0, .17, .26, .15, true);
  if (elf) {
    part(0xffdda3, 0, .29, 0, .24, .215, .22);
    part(0x438c58, 0, .39, -.055, .265, .19, .24);
    for (const s of [-1, 1]) {
      part(0x153441, s * .09, .29, .203, .027, .043, .022);
      part(0xffdb9c, s * .24, .29, 0, .14, .058, .054).rotation.z = .43 * s;
      part(0x93ef70, s * .09, .6, 0, .07, .18, .046).rotation.z = -.59 * s;
      const hip = new T.Group(), shoulder = new T.Group();
      hip.position.set(s * .08, -.12, 0);
      shoulder.position.set(s * .16, .13, 0);
      hip.add(part(0x426d55, 0, -.11, 0, .055, .14, .055));
      shoulder.add(part(0xffd8a0, 0, -.12, 0, .05, .15, .052));
      root.add(hip, shoulder);
      limbs.push({ hip, shoulder, s });
    }
  }
  for (const s of [-1, 1]) {
    const wing = new T.Group();
    wing.name = 'wing';
    if (elf) wing.position.set(s * .055, .045, -.135);
    root.add(wing);
    for (const v of [-1, 1]) {
      const mesh = part(v === 1 ? color : 0xffdf91, s * .28, v * .16, elf ? 0 : -.12, .17, .35, .042, true);
      mesh.rotation.z = -v * s * .91;
      wing.add(mesh);
    }
    wings.push(wing);
  }
  let zone = 'forest';
  function adapt(x, z) {
    const next = biome(x, z);
    if (zone === next) return;
    zone = next;
    const palette = zone === 'valley' ? [0xff9ac3, 0x53b580, 0xb1ffb9]
      : zone === 'wetland' ? [0x51ddff, 0x197caa, 0xafffff] : [0xe0ff45, 0x91aa24, 0xffce42];
    for (const { mesh, c, bright } of accents) {
      const tint = c === 0xffdf91 ? palette[2] : bright || c === 0x93ef70 ? palette[0] : palette[1];
      mesh.material = material(zone === 'forest' ? c : tint, bright);
    }
  }
  return { root, adapt, flap(t, stride = 0, walking = false, seated = false, riding = false, straddling = false, reclining = false) {
    // Elves face +Z, so the left wing needs negative yaw to sweep behind the back.
    const sweep = elf ? -.56 - .42 * Math.sin(t * 9) : .43 + .54 * Math.sin(t * 18);
    wings[0].rotation.y = reclining ? -1.35 : walking ? -1.24 : sweep;
    wings[1].rotation.y = -wings[0].rotation.y;
    for (const { hip, shoulder, s } of limbs) {
      hip.rotation.x = reclining ? 0 : seated ? -1.3 : straddling ? -.24 : stride * s;
      hip.rotation.z = reclining ? s * .08 : straddling ? s * .28 : 0;
      shoulder.rotation.x = reclining ? 0 : riding ? -1.65 : seated ? -.58 : -stride * s;
      shoulder.rotation.z = s * (reclining ? .24 : riding ? .32 : walking ? .12 : .78);
    }
  } };
}

export function swarm(b, x, y, z, count, elf = false, zone = null) {
  const rand = random(x * 57 + z);
  for (let i = 0; i < count; i++) {
    const { root, flap, adapt } = winged(b.assets, elf, elf ? 0x79ffbf : i % 2 ? 0xff7fb7 : 0x77deff);
    if (elf) adapt(x, z);
    const a = rand() * 6.28, r = 1 + rand() * 3, h = y + rand() * 1.6;
    root.scale.setScalar(elf ? 1.12 : .32);
    if (elf) {
      root.userData.elf = elfProfile(x, z, i, zone);
      root.userData.talkUntil = 0;
      b.elves?.push(root);
    }
    b.root.add(root);
    b.animations.push((time, camera, player) => {
      root.visible = Math.hypot(camera.x - x, camera.z - z) < 34;
      if (!root.visible) return;
      if (elf && player && root.userData.talkUntil > time) {
        root.position.y = h + Math.sin(time * 4 + a) * .12;
        root.rotation.y = Math.atan2(player.x - root.position.x, player.z - root.position.z);
        flap(time + a);
        return;
      }
      const t = time * .5 + a;
      root.position.set(x + Math.sin(t) * r, h + Math.sin(t * 3) * .33, z + Math.cos(t) * r);
      root.rotation.y = t + Math.PI / 2;
      flap(time + a);
    });
  }
}

export function fox(b, x, z, size = 1, color = 0xe86a2c) {
  const root = new T.Group();
  root.scale.setScalar(size);
  root.position.set(x, ground(x, z), z);

  const body = new T.Group();
  root.add(body);
  shadowed(b.part(body, 'ball', color, 0, .42, 0, .28, .25, .52), b.detailed);
  shadowed(b.part(body, 'ball', 0xfff3de, 0, .38, .25, .21, .20, .24), b.detailed);

  const legs = [];
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      const leg = new T.Group();
      leg.position.set(.16 * s, .32, .30 * end);
      shadowed(b.part(leg, 'ball', color, 0, -.12, 0, .075, .18, .08), b.detailed);
      shadowed(b.part(leg, 'ball', 0x44312a, 0, -.26, .01, .068, .075, .085), b.detailed);
      body.add(leg);
      legs.push({ group: leg, phase: s * end > 0 ? 0 : Math.PI });
    }
  }

  const tail = new T.Group();
  tail.position.set(0, .44, -.46);
  shadowed(b.part(tail, 'ball', color, 0, .08, -.28, .16, .15, .36), b.detailed);
  shadowed(b.part(tail, 'ball', 0xfff5e4, 0, .14, -.55, .13, .12, .20), b.detailed);
  body.add(tail);

  const head = new T.Group();
  head.position.set(0, .64, .46);
  body.add(head);
  shadowed(b.part(head, 'ball', color, 0, 0, 0, .25, .21, .24), b.detailed);
  shadowed(b.part(head, 'ball', 0xfff3de, 0, -.06, .06, .24, .12, .18), b.detailed);
  shadowed(b.part(head, 'ball', color, 0, -.04, .22, .11, .095, .16), b.detailed);
  shadowed(b.part(head, 'ball', 0x222228, 0, -.03, .37, .048, .04, .042), b.detailed);

  const ears = [];
  for (const s of [-1, 1]) {
    shadowed(b.part(head, 'ball', 0x202229, .12 * s, .04, .20, .036, .046, .036), b.detailed);
    const ear = new T.Group();
    ear.position.set(.14 * s, .14, -.02);
    ear.rotation.z = -.26 * s;
    shadowed(b.part(ear, 'ball', color, 0, .14, 0, .078, .19, .055), b.detailed);
    shadowed(b.part(ear, 'ball', 0x3b2c26, 0, .26, 0, .048, .09, .045), b.detailed);
    shadowed(b.part(ear, 'ball', 0xfff0d8, 0, .13, .036, .042, .13, .032), b.detailed);
    head.add(ear);
    ears.push({ group: ear, s });
  }

  const rand = random(x * 61 + z * 47);
  const phase = rand() * tau;
  const speed = .95 + rand() * .25;
  let px = x, pz = z, yaw = rand() * tau;
  let state = 'idle', timer = .4 + rand() * 1.6, walkPhase = phase;
  let goalX = x, goalZ = z, hasGoal = false, lastTime = null;

  root.rotation.y = yaw;
  root.userData.animal = { kind: 'fox', size, homeX: x, homeZ: z, hitOffset: .45 * size, hitRadius: .82 * size };
  root.userData.reactUntil = 0;
  root.userData.reactStart = 0;
  b.animals?.push(root);
  b.root.add(root);

  function pickGoal(collisions) {
    const curY = ground(px, pz);
    const homeDist = Math.hypot(px - x, pz - z);
    for (let i = 0; i < 10; i++) {
      const angle = homeDist > 2.0
        ? Math.atan2(x - px, z - pz) + (rand() - .5) * 1.4
        : rand() * tau;
      const dist = 1.1 + rand() * 1.6;
      const tx = px + Math.sin(angle) * dist;
      const tz = pz + Math.cos(angle) * dist;
      if (Math.hypot(tx - x, tz - z) > 3.6) continue;
      if (!canWalkTo(tx, tz, curY, .48 * size, collisions)) continue;
      if (!canWalkTo((px + tx) / 2, (pz + tz) / 2, curY, .48 * size, collisions)) continue;
      goalX = tx; goalZ = tz; hasGoal = true;
      return true;
    }
    hasGoal = false;
    return false;
  }

  b.animations.push((time, camera, player, dt, collisions) => {
    root.visible = !camera || Math.hypot(camera.x - px, camera.z - pz) < 44;
    if (!root.visible) return;
    const step = Math.min(Math.max(dt ?? (lastTime == null ? .016 : time - lastTime), 0), .1);
    lastTime = time;
    const curY = ground(px, pz);

    if (root.userData.reactUntil > time) {
      const u = Math.max(0, time - root.userData.reactStart);
      if (player) yaw = turnTowards(yaw, Math.atan2(player.x - px, player.z - pz), step * 8.5);
      const bounce = Math.abs(Math.sin(u * Math.PI * 2.1)) * .22 * size;
      root.position.set(px, curY + bounce, pz);
      tail.rotation.y = .58 * Math.sin(u * 16);
      tail.rotation.x = .28;
      head.rotation.z = .14 * Math.sin(u * 7.5);
      for (const ear of ears) ear.group.rotation.x = .18 + .1 * Math.sin(u * 12);
      for (const leg of legs) leg.group.rotation.x *= Math.max(0, 1 - step * 8);
      root.rotation.y = yaw;
      return;
    }

    head.rotation.z *= Math.max(0, 1 - step * 7);

    if (state === 'trot') {
      if (!hasGoal && !pickGoal(collisions)) {
        state = 'idle'; timer = 1.0 + rand() * 1.4;
      } else {
        const dx = goalX - px, dz = goalZ - pz, dist = Math.hypot(dx, dz);
        if (dist < .22) {
          hasGoal = false; state = 'idle'; timer = 1.1 + rand() * 1.5;
        } else {
          const targetYaw = Math.atan2(dx, dz);
          yaw = turnTowards(yaw, targetYaw, step * 5.2);
          const move = Math.min(dist, speed * step);
          const nx = px + Math.sin(yaw) * move, nz = pz + Math.cos(yaw) * move;
          if (Math.hypot(nx - x, nz - z) <= 3.7 && canWalkTo(nx, nz, curY, .48 * size, collisions)) {
            px = nx; pz = nz;
          } else {
            hasGoal = false; state = 'idle'; timer = .9 + rand() * 1.2;
          }
          walkPhase += step * 8.5;
          for (const leg of legs) leg.group.rotation.x = Math.sin(walkPhase + leg.phase) * .52;
          body.position.y = Math.abs(Math.sin(walkPhase)) * .035;
          tail.rotation.y = Math.sin(walkPhase * .7) * .28;
          tail.rotation.x = .12 + .06 * Math.sin(walkPhase * 1.4);
          head.rotation.y *= Math.max(0, 1 - step * 6);
        }
      }
    } else {
      timer -= step;
      const damp = Math.max(0, 1 - step * 7);
      for (const leg of legs) leg.group.rotation.x *= damp;
      body.position.y = .012 * Math.sin(time * 3.4 + phase);
      tail.rotation.y = .22 * Math.sin(time * 2.1 + phase);
      tail.rotation.x = .06;
      head.rotation.y = .28 * Math.sin(time * 1.15 + phase);
      for (const ear of ears) ear.group.rotation.x = .08 * Math.sin(time * 2.8 + phase + ear.s);
      if (timer <= 0) {
        if (pickGoal(collisions)) state = 'trot';
        else timer = .8 + rand() * 1.0;
      }
    }

    root.position.set(px, ground(px, pz), pz);
    root.rotation.y = yaw;
  });
}

export function squirrel(b, x, z, size = 1, color = 0xc26e36) {
  const root = new T.Group();
  root.scale.setScalar(size);
  root.position.set(x, ground(x, z), z);

  const body = new T.Group();
  root.add(body);
  shadowed(b.part(body, 'ball', color, 0, .28, 0, .22, .23, .30), b.detailed);
  shadowed(b.part(body, 'ball', 0xfff1d6, 0, .25, .14, .15, .17, .16), b.detailed);
  for (const s of [-1, 1]) {
    shadowed(b.part(body, 'ball', color, .13 * s, .11, .16, .065, .07, .09), b.detailed);
    shadowed(b.part(body, 'ball', color, .15 * s, .09, -.10, .095, .085, .15), b.detailed);
  }

  const tail = new T.Group();
  tail.position.set(0, .24, -.24);
  shadowed(b.part(tail, 'ball', color, 0, .22, -.12, .14, .22, .16), b.detailed);
  shadowed(b.part(tail, 'ball', 0xd8874a, 0, .44, -.04, .17, .24, .19), b.detailed);
  shadowed(b.part(tail, 'ball', color, 0, .62, .10, .14, .16, .16), b.detailed);
  body.add(tail);

  const head = new T.Group();
  head.position.set(0, .50, .18);
  body.add(head);
  shadowed(b.part(head, 'ball', color, 0, 0, 0, .19, .18, .19), b.detailed);
  shadowed(b.part(head, 'ball', 0xfff1d6, 0, -.05, .12, .13, .085, .09), b.detailed);
  shadowed(b.part(head, 'ball', 0x262020, 0, -.02, .19, .035, .03, .03), b.detailed);
  for (const s of [-1, 1]) {
    shadowed(b.part(head, 'ball', 0x1d1c22, .095 * s, .04, .15, .032, .042, .03), b.detailed);
    shadowed(b.part(head, 'ball', color, .11 * s, .16, -.02, .055, .08, .042), b.detailed);
    shadowed(b.part(head, 'ball', 0xffdec2, .11 * s, .16, .01, .03, .052, .025), b.detailed);
  }

  const rand = random(x * 83 + z * 29);
  const phase = rand() * tau;
  let px = x, pz = z, yaw = rand() * tau;
  let state = 'idle', timer = .3 + rand() * 1.1;
  let sx = x, sz = z, tx = x, tz = z, hopTime = 0, hopDur = .28, targetYaw = yaw;
  let lastTime = null;

  root.rotation.y = yaw;
  root.userData.animal = { kind: 'squirrel', size, homeX: x, homeZ: z, hitOffset: .34 * size, hitRadius: .68 * size };
  root.userData.reactUntil = 0;
  root.userData.reactStart = 0;
  b.animals?.push(root);
  b.root.add(root);

  function startScurry(collisions) {
    const curY = ground(px, pz);
    const homeDist = Math.hypot(px - x, pz - z);
    for (let i = 0; i < 8; i++) {
      const heading = homeDist > 1.8
        ? Math.atan2(x - px, z - pz) + (rand() - .5) * 1.3
        : yaw + (rand() - .5) * 2.4;
      const dist = .55 + rand() * .7;
      const nx = px + Math.sin(heading) * dist, nz = pz + Math.cos(heading) * dist;
      if (Math.hypot(nx - x, nz - z) > 3.2) continue;
      if (!canWalkTo(nx, nz, curY, .38 * size, collisions)) continue;
      if (!canWalkTo((px + nx) / 2, (pz + nz) / 2, curY, .38 * size, collisions)) continue;
      sx = px; sz = pz; tx = nx; tz = nz;
      hopTime = 0; hopDur = .28 + rand() * .10;
      targetYaw = Math.atan2(tx - sx, tz - sz);
      state = 'scurry';
      return true;
    }
    return false;
  }

  b.animations.push((time, camera, player, dt, collisions) => {
    root.visible = !camera || Math.hypot(camera.x - px, camera.z - pz) < 42;
    if (!root.visible) return;
    const step = Math.min(Math.max(dt ?? (lastTime == null ? .016 : time - lastTime), 0), .1);
    lastTime = time;

    if (root.userData.reactUntil > time) {
      if (state === 'scurry') state = 'idle';
      timer = .5;
      const u = Math.max(0, time - root.userData.reactStart);
      if (player) yaw = turnTowards(yaw, Math.atan2(player.x - px, player.z - pz), step * 11);
      const bounce = Math.abs(Math.sin(u * Math.PI * 2.8)) * .22 * size;
      root.position.set(px, ground(px, pz) + bounce, pz);
      body.rotation.x = -.38;
      tail.rotation.x = .32 * Math.sin(u * 18);
      head.rotation.z = .18 * Math.sin(u * 11);
      root.rotation.y = yaw;
      return;
    }

    head.rotation.z *= Math.max(0, 1 - step * 8);

    if (state === 'scurry') {
      hopTime += step;
      const u = Math.min(1, hopTime / hopDur);
      px = sx + (tx - sx) * u;
      pz = sz + (tz - sz) * u;
      yaw = turnTowards(yaw, targetYaw, step * 13);
      const arc = 4 * u * (1 - u) * .16 * size;
      root.position.set(px, ground(px, pz) + arc, pz);
      body.rotation.x = .18 - (1 - 2 * u) * .22;
      tail.rotation.x = -.22 * Math.sin(Math.PI * u);
      if (u >= 1) {
        state = 'idle';
        timer = rand() < .55 ? .08 + rand() * .14 : .8 + rand() * 1.4;
      }
    } else {
      root.position.set(px, ground(px, pz), pz);
      body.rotation.x += (-.26 - body.rotation.x) * Math.min(1, step * 8);
      head.rotation.y = .32 * Math.sin(time * 3.8 + phase);
      tail.rotation.x = .16 * Math.sin(time * 6.5 + phase) + .1;
      timer -= step;
      if (timer <= 0 && !startScurry(collisions)) timer = .6 + rand() * .7;
    }

    root.rotation.y = yaw;
  });
}

export function cat(b, x, z, size = 1, color = 0xf2b574) {
  const root = new T.Group();
  root.scale.setScalar(size);
  root.position.set(x, ground(x, z), z);

  const body = new T.Group();
  root.add(body);
  shadowed(b.part(body, 'ball', color, 0, .38, 0, .27, .24, .46), b.detailed);
  shadowed(b.part(body, 'ball', 0xfff6e8, 0, .36, .24, .19, .18, .20), b.detailed);

  const legs = [];
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      const leg = new T.Group();
      leg.position.set(.15 * s, .28, .26 * end);
      shadowed(b.part(leg, 'ball', color, 0, -.10, 0, .072, .16, .078), b.detailed);
      shadowed(b.part(leg, 'ball', 0xfff6e8, 0, -.23, .01, .068, .062, .085), b.detailed);
      body.add(leg);
      legs.push({ group: leg, phase: s * end > 0 ? 0 : Math.PI });
    }
  }

  const tail = new T.Group();
  tail.position.set(0, .42, -.40);
  shadowed(b.part(tail, 'ball', color, 0, .14, -.08, .058, .20, .062), b.detailed);
  shadowed(b.part(tail, 'ball', color, 0, .34, -.12, .054, .18, .058), b.detailed);
  shadowed(b.part(tail, 'ball', 0xfff6e8, 0, .49, -.08, .052, .08, .056), b.detailed);
  body.add(tail);

  const head = new T.Group();
  head.position.set(0, .60, .39);
  body.add(head);
  shadowed(b.part(head, 'ball', color, 0, 0, 0, .24, .21, .22), b.detailed);
  shadowed(b.part(head, 'ball', 0xfff6e8, 0, -.05, .14, .13, .09, .11), b.detailed);
  shadowed(b.part(head, 'ball', 0xff8ea2, 0, -.02, .24, .038, .028, .03), b.detailed);
  for (const s of [-1, 1]) {
    shadowed(b.part(head, 'ball', 0x202c28, .10 * s, .04, .19, .036, .048, .032), b.detailed);
    shadowed(b.part(head, 'ball', color, .14 * s, .18, -.01, .068, .13, .048), b.detailed);
    shadowed(b.part(head, 'ball', 0xff9eb0, .14 * s, .17, .022, .038, .085, .028), b.detailed);
  }

  const rand = random(x * 53 + z * 97);
  const phase = rand() * tau;
  const speed = .58 + rand() * .17;
  let px = x, pz = z, yaw = rand() * tau;
  let state = 'idle', timer = .6 + rand() * 2.0, walkPhase = phase;
  let goalX = x, goalZ = z, hasGoal = false, lastTime = null;

  root.rotation.y = yaw;
  root.userData.animal = { kind: 'cat', size, homeX: x, homeZ: z, hitOffset: .42 * size, hitRadius: .78 * size };
  root.userData.reactUntil = 0;
  root.userData.reactStart = 0;
  b.animals?.push(root);
  b.root.add(root);

  function pickGoal(collisions) {
    const curY = ground(px, pz);
    const homeDist = Math.hypot(px - x, pz - z);
    for (let i = 0; i < 10; i++) {
      const angle = homeDist > 1.8
        ? Math.atan2(x - px, z - pz) + (rand() - .5) * 1.4
        : rand() * tau;
      const dist = .9 + rand() * 1.4;
      const tx = px + Math.sin(angle) * dist, tz = pz + Math.cos(angle) * dist;
      if (Math.hypot(tx - x, tz - z) > 3.2) continue;
      if (!canWalkTo(tx, tz, curY, .44 * size, collisions)) continue;
      if (!canWalkTo((px + tx) / 2, (pz + tz) / 2, curY, .44 * size, collisions)) continue;
      goalX = tx; goalZ = tz; hasGoal = true;
      return true;
    }
    hasGoal = false;
    return false;
  }

  b.animations.push((time, camera, player, dt, collisions) => {
    root.visible = !camera || Math.hypot(camera.x - px, camera.z - pz) < 42;
    if (!root.visible) return;
    const step = Math.min(Math.max(dt ?? (lastTime == null ? .016 : time - lastTime), 0), .1);
    lastTime = time;
    const curY = ground(px, pz);

    if (root.userData.reactUntil > time) {
      const u = Math.max(0, time - root.userData.reactStart);
      if (player) yaw = turnTowards(yaw, Math.atan2(player.x - px, player.z - pz), step * 6.5);
      tail.rotation.z = .28 * Math.sin(u * 5.2);
      tail.rotation.x = .12;
      head.rotation.z = .20 * Math.sin(u * 3.4);
      body.position.y = .045 * Math.sin(Math.min(1, u * 1.8) * Math.PI);
      for (const leg of legs) leg.group.rotation.x *= Math.max(0, 1 - step * 6);
      root.position.set(px, curY, pz);
      root.rotation.y = yaw;
      return;
    }

    head.rotation.z *= Math.max(0, 1 - step * 6);

    if (state === 'stroll') {
      if (!hasGoal && !pickGoal(collisions)) {
        state = 'idle'; timer = 1.6 + rand() * 2.0;
      } else {
        const dx = goalX - px, dz = goalZ - pz, dist = Math.hypot(dx, dz);
        if (dist < .2) {
          hasGoal = false; state = 'idle'; timer = 1.8 + rand() * 2.2;
        } else {
          const targetYaw = Math.atan2(dx, dz);
          yaw = turnTowards(yaw, targetYaw, step * 3.8);
          const move = Math.min(dist, speed * step);
          const nx = px + Math.sin(yaw) * move, nz = pz + Math.cos(yaw) * move;
          if (Math.hypot(nx - x, nz - z) <= 3.3 && canWalkTo(nx, nz, curY, .44 * size, collisions)) {
            px = nx; pz = nz;
          } else {
            hasGoal = false; state = 'idle'; timer = 1.4 + rand() * 1.6;
          }
          walkPhase += step * 5.8;
          for (const leg of legs) leg.group.rotation.x = Math.sin(walkPhase + leg.phase) * .42;
          tail.rotation.z = Math.sin(walkPhase * .75) * .22;
          tail.rotation.x = -.10;
          body.position.y = Math.abs(Math.sin(walkPhase)) * .02;
          head.rotation.y *= Math.max(0, 1 - step * 5);
        }
      }
    } else {
      timer -= step;
      const damp = Math.max(0, 1 - step * 6);
      for (const leg of legs) leg.group.rotation.x *= damp;
      body.position.y = .01 * Math.sin(time * 2.6 + phase);
      tail.rotation.z = .18 * Math.sin(time * 1.6 + phase);
      tail.rotation.x = -.04;
      head.rotation.y = .22 * Math.sin(time * .95 + phase);
      if (timer <= 0) {
        if (pickGoal(collisions)) state = 'stroll';
        else timer = 1.2 + rand() * 1.4;
      }
    }

    root.position.set(px, ground(px, pz), pz);
    root.rotation.y = yaw;
  });
}

export function frog(b, x, z, size = 1, color = 0x57c454) {
  const root = new T.Group();
  root.scale.setScalar(size);
  root.position.set(x, ground(x, z), z);

  const body = new T.Group();
  root.add(body);
  shadowed(b.part(body, 'ball', color, 0, .20, 0, .25, .19, .27), b.detailed);
  const throat = shadowed(b.part(body, 'ball', 0xeeffcf, 0, .17, .21, .14, .10, .11), b.detailed);

  for (const s of [-1, 1]) {
    shadowed(b.part(body, 'ball', 0xf6ffe0, .14 * s, .34, .15, .078, .082, .078), b.detailed);
    shadowed(b.part(body, 'ball', 0x16241b, .16 * s, .35, .21, .036, .042, .036), b.detailed);
    shadowed(b.part(body, 'ball', 0x3e9e44, .18 * s, .08, .20, .06, .045, .09), b.detailed);
    shadowed(b.part(body, 'ball', 0x3e9e44, .23 * s, .12, -.12, .11, .095, .16), b.detailed);
  }

  const rand = random(x * 79 + z * 41);
  const phase = rand() * tau;
  let px = x, pz = z, yaw = rand() * tau;
  let state = 'idle', timer = .6 + rand() * 1.8;
  let sx = x, sz = z, tx = x, tz = z, hopTime = 0, hopDur = .42, targetYaw = yaw;
  let lastTime = null;

  root.rotation.y = yaw;
  root.userData.animal = { kind: 'frog', size, homeX: x, homeZ: z, hitOffset: .25 * size, hitRadius: .65 * size };
  root.userData.reactUntil = 0;
  root.userData.reactStart = 0;
  b.animals?.push(root);
  b.root.add(root);

  function startLeap(collisions) {
    const curY = ground(px, pz);
    const homeDist = Math.hypot(px - x, pz - z);
    for (let i = 0; i < 10; i++) {
      const heading = homeDist > 1.5
        ? Math.atan2(x - px, z - pz) + (rand() - .5) * 1.3
        : rand() * tau;
      const dist = .65 + rand() * .6;
      const nx = px + Math.sin(heading) * dist, nz = pz + Math.cos(heading) * dist;
      if (Math.hypot(nx - x, nz - z) > 2.4) continue;
      if (!canWalkTo(nx, nz, curY, .35 * size, collisions, .45)) continue;
      if (!canWalkTo((px + nx) / 2, (pz + nz) / 2, curY, .35 * size, collisions, .45)) continue;
      sx = px; sz = pz; tx = nx; tz = nz;
      hopTime = 0; hopDur = .38 + rand() * .12;
      targetYaw = Math.atan2(tx - sx, tz - sz);
      state = 'leap';
      return true;
    }
    return false;
  }

  b.animations.push((time, camera, player, dt, collisions) => {
    root.visible = !camera || Math.hypot(camera.x - px, camera.z - pz) < 42;
    if (!root.visible) return;
    const step = Math.min(Math.max(dt ?? (lastTime == null ? .016 : time - lastTime), 0), .1);
    lastTime = time;

    if (root.userData.reactUntil > time) {
      if (state === 'leap') state = 'idle';
      timer = .8;
      const u = Math.max(0, time - root.userData.reactStart);
      if (player) yaw = turnTowards(yaw, Math.atan2(player.x - px, player.z - pz), step * 9);
      const bounce = Math.abs(Math.sin(u * Math.PI * 2.1)) * .30 * size;
      root.position.set(px, ground(px, pz) + bounce, pz);
      const puff = 1 + .48 * Math.abs(Math.sin(u * 9.5));
      throat.scale.set(.14 * puff, .10 * puff, .11 * puff);
      root.rotation.y = yaw;
      return;
    }

    if (state === 'leap') {
      hopTime += step;
      const u = Math.min(1, hopTime / hopDur);
      px = sx + (tx - sx) * u;
      pz = sz + (tz - sz) * u;
      yaw = turnTowards(yaw, targetYaw, step * 11);
      const arc = 4 * u * (1 - u) * .42 * size;
      root.position.set(px, ground(px, pz) + arc, pz);
      body.rotation.x = -(1 - 2 * u) * .35;
      throat.scale.set(.14, .10, .11);
      if (u >= 1) {
        body.rotation.x = 0;
        state = 'idle';
        timer = 1.6 + rand() * 1.8;
      }
    } else {
      root.position.set(px, ground(px, pz), pz);
      body.rotation.x *= Math.max(0, 1 - step * 8);
      const pulse = 1 + .22 * Math.max(0, Math.sin(time * 2.6 + phase));
      throat.scale.set(.14 * pulse, .10 * pulse, .11 * pulse);
      timer -= step;
      if (timer <= 0 && !startLeap(collisions)) timer = 1.0 + rand() * 1.2;
    }

    root.rotation.y = yaw;
  });
}

export function dragonfly(b, x, y, z, size = 1, color = 0x2ad4c8) {
  const root = new T.Group();
  root.scale.setScalar(size);
  root.position.set(x, y, z);

  const body = new T.Group();
  root.add(body);
  b.part(body, 'ball', color, 0, 0, .06, .085, .075, .14);
  b.part(body, 'ball', 0x1b2f3c, 0, .01, .21, .09, .075, .08);
  b.part(body, 'ball', color, 0, 0, -.16, .048, .046, .20);
  b.part(body, 'ball', 0x1b7a8c, 0, 0, -.40, .034, .034, .22);
  b.part(body, 'ball', color, 0, 0, -.58, .026, .026, .14);

  const wMat = wingMaterial(b.assets, 0xcff8ff);
  const wings = [];
  for (const s of [-1, 1]) {
    for (const [wz, wLen, zRot] of [[.08, .36, .08], [-.02, .32, -.12]]) {
      const wing = new T.Group();
      wing.position.set(s * .05, .03, wz);
      const mesh = new T.Mesh(b.assets.shapes.ball, wMat);
      mesh.scale.set(wLen, .009, .062);
      mesh.position.set(s * wLen * .9, 0, 0);
      mesh.rotation.y = s * zRot;
      wing.add(mesh);
      body.add(wing);
      wings.push({ group: wing, s });
    }
  }

  const rand = random(x * 37 + z * 71 + y * 13);
  const phase = rand() * tau;
  let px = x, py = y, pz = z, yaw = rand() * tau;
  let state = 'hover', timer = .6 + rand() * 1.4;
  let sx = x, sy = y, sz = z, tx = x, ty = y, tz = z, dartTime = 0, dartDur = .45, targetYaw = yaw;
  let lastTime = null;

  root.rotation.y = yaw;
  root.userData.animal = { kind: 'dragonfly', size, homeX: x, homeZ: z, hitOffset: 0, hitRadius: .68 * size };
  root.userData.reactUntil = 0;
  root.userData.reactStart = 0;
  b.animals?.push(root);
  b.root.add(root);

  function startDart() {
    for (let i = 0; i < 8; i++) {
      const angle = rand() * tau;
      const r = .5 + rand() * 2.3;
      const nx = x + Math.sin(angle) * r;
      const nz = z + Math.cos(angle) * r;
      const minY = Math.max(.5, ground(nx, nz) + .55);
      const ny = Math.max(minY, y + (rand() - .5) * 1.1);
      if (overlapsBuildingPoint(nx, ny, nz, .45)) continue;
      sx = px; sy = py; sz = pz;
      tx = nx; ty = ny; tz = nz;
      dartTime = 0; dartDur = .35 + rand() * .25;
      targetYaw = Math.atan2(tx - sx, tz - sz);
      state = 'dart';
      return true;
    }
    return false;
  }

  b.animations.push((time, camera, _player, dt) => {
    root.visible = !camera || Math.hypot(camera.x - px, camera.z - pz) < 44;
    if (!root.visible) return;
    const step = Math.min(Math.max(dt ?? (lastTime == null ? .016 : time - lastTime), 0), .1);
    lastTime = time;

    const flutter = Math.sin(time * 42 + phase) * .38;
    for (const w of wings) w.group.rotation.z = w.s * (.14 + flutter);

    if (root.userData.reactUntil > time) {
      const u = Math.max(0, time - root.userData.reactStart);
      const angle = u * tau * 1.25;
      root.position.set(px + Math.sin(angle) * .28, py + .18 + Math.sin(u * 9) * .12, pz + (1 - Math.cos(angle)) * .22);
      root.rotation.y = yaw + angle;
      return;
    }

    if (state === 'dart') {
      dartTime += step;
      const u = Math.min(1, dartTime / dartDur);
      const ease = u * u * (3 - 2 * u);
      px = sx + (tx - sx) * ease;
      py = sy + (ty - sy) * ease;
      pz = sz + (tz - sz) * ease;
      yaw = turnTowards(yaw, targetYaw, step * 14);
      root.position.set(px, py, pz);
      if (u >= 1) {
        state = 'hover';
        timer = 1.0 + rand() * 1.4;
      }
    } else {
      root.position.set(px, py + Math.sin(time * 3.8 + phase) * .07, pz);
      timer -= step;
      if (timer <= 0 && !startDart()) timer = .8 + rand() * .8;
    }

    root.rotation.y = yaw;
  });
}

export function fireflies(b, x, y, z, count = 10, radius = 5) {
  const group = new T.Group();
  group.name = 'fireflies';
  group.position.set(x, y, z);
  const rand = random(x * 97 + z * 53 + y * 19);
  const list = [];
  for (let i = 0; i < count; i++) {
    const tint = i % 3 ? 0xe8ff66 : 0xffdf66;
    const mesh = b.part(group, 'ball', tint, 0, .8, 0, .06, .06, .06, 'glow');
    list.push({
      mesh,
      ox: (rand() - .5) * radius * 1.6,
      oz: (rand() - .5) * radius * 1.6,
      oy: .25 + rand() * 1.85,
      rx: .35 + rand() * .9,
      rz: .35 + rand() * .9,
      rate: 1.4 + rand() * 1.9,
      drift: .32 + rand() * .42,
      phase: rand() * tau
    });
  }
  group.visible = false;
  b.root.add(group);
  b.animations.push((time, camera) => {
    const night = b.assets.night.value;
    if (night < .22 || (camera && Math.hypot(camera.x - x, camera.z - z) > 48)) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const intensity = Math.min(1, (night - .22) / .52);
    for (const f of list) {
      const t = time * f.drift + f.phase;
      f.mesh.position.set(
        f.ox + Math.sin(t) * f.rx,
        f.oy + Math.sin(t * 1.6 + f.phase) * .28,
        f.oz + Math.cos(t * .85) * f.rz
      );
      const pulse = .22 + .78 * (.5 + .5 * Math.sin(time * f.rate + f.phase)) ** 2;
      f.mesh.scale.setScalar((.032 + .062 * pulse) * intensity);
    }
  });
}
