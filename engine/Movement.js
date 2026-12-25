import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { winged } from '../generators/life.js';
import { FLIGHT_CEILING } from '../world/geography.js';
import { stations } from '../world/lightways.js';

export class Movement {
  position = new Vector3();
  velocity = new Vector3();
  keys = new Set();
  stick = { x: 0, z: 0 };
  distance = 6;
  zoom = 6;
  flying = true;
  fallSpeed = 0;
  stride = 0;
  seatView = null;
  ride = null;

  constructor(scene, camera, assets, collisions, interactions) {
    Object.assign(this, { camera, collisions, interactions });
    this.avatar = winged(assets, true, 0xcaff91);
    this.avatar.root.rotation.order = 'YXZ';
    this.avatar.root.scale.setScalar(1.18);
    scene.add(this.avatar.root);
  }

  travel({ at, yaw = 0, pitch }) {
    this.ride = null;
    this.interactions.focused = null;
    this.position.fromArray(at);
    this.avatar.adapt(this.position.x, this.position.z);
    this.velocity.setScalar(0);
    this.fallSpeed = 0;
    this.stride = 0;
    this.yaw = yaw;
    this.pitch = pitch;
    this.distance = this.zoom = 6;
    this.flying = true;
    this.avatar.root.rotation.y = yaw + Math.PI;
  }

  nearbyStation() {
    if (this.ride || this.interactions.focused || this.collisions.indoors(this.position)) return null;
    let nearest = null, distance = 4.2;
    for (const station of stations) {
      const d = this.position.distanceTo(station.position);
      if (d < distance) {
        nearest = station;
        distance = d;
      }
    }
    return nearest;
  }

  rideOffset(route = this.ride?.route) {
    return route?.trunk ? .8 : .5;
  }

  board({ route, legs }, destination) {
    if (!legs[destination] || this.nearbyStation() !== legs[0].from) return false;
    if (route.trunk && (legs[0].from.kind !== 'hub' || legs[0].to.kind !== 'hub')) return false;
    const drop = this.rideOffset(route);
    const start = this.position.clone();
    const target = route.cart ? legs[0].from.seat : legs[0].from.halo.clone().setY(legs[0].from.halo.y - drop);
    // Rise before crossing a bridge rail, then settle into the moving current.
    const lift = start.clone().lerp(target, .25);
    if (start.y < legs[0].from.position.y - .25) lift.y = target.y + .45;
    const approach = new CatmullRomCurve3([start, lift, target]);
    if (approach.getPoints(32).some(p => this.collisions.blocked(...p))) return false;
    this.velocity.setScalar(0);
    this.fallSpeed = 0;
    this.stride = 0;
    this.flying = true;
    this.ride = { route, legs: legs.slice(0, destination + 1), elapsed: 0, approach };
    return true;
  }

  rideLight(dt) {
    const ride = this.ride, leg = ride.legs[0];
    const drop = this.rideOffset(ride.route);
    ride.elapsed += dt;
    const p = this.position;
    if (ride.approach) {
      const t = MathUtils.smoothstep(ride.elapsed, 0, .85);
      ride.approach.getPoint(t, p);
      if (ride.route.cart) {
        ride.seated = t;
        this.avatar.root.rotation.y = Math.PI / 2 + leg.from.angle;
      }
      if (t === 1) {
        ride.approach = null;
        ride.elapsed = 0;
      }
      return;
    }
    // Integrate a linear acceleration and braking ramp over arc length.
    const cruise = leg.length / ride.route.speed;
    const ramp = Math.min(cruise, ride.route.loop || ride.route.cart ? .7 : 1.3);
    const t = ride.elapsed, remaining = cruise + ramp - t;
    if (remaining > 0) {
      const distance = t < ramp ? t * t / (2 * ramp)
        : remaining < ramp ? cruise - remaining * remaining / (2 * ramp) : t - ramp / 2;
      const u = distance / cruise;
      leg.curve.getPointAt(u, p);
      if (!ride.route.cart) p.y -= drop;
      const tangent = leg.curve.getTangentAt(u);
      this.avatar.root.rotation.y = Math.atan2(tangent.x, tangent.z);
      if (ride.route.cart && !ride.orbit) {
        this.yaw = this.avatar.root.rotation.y - Math.PI;
        this.pitch = .32;
      } else if (ride.route.trunk && !ride.orbit) {
        this.yaw = this.avatar.root.rotation.y - Math.PI;
        this.pitch = MathUtils.clamp(.1 - Math.asin(tangent.y), -1.2, 1.2);
      }
    } else if (ride.legs.length > 1) {
      ride.legs.shift();
      ride.elapsed = -remaining;
      if (ride.route.cart) p.copy(leg.to.seat);
      else {
        p.copy(leg.to.halo);
        p.y -= drop;
      }
    } else {
      const landing = MathUtils.smoothstep(-remaining, 0, .5);
      if (ride.route.cart) {
        ride.landing = true;
        ride.seated = 1 - landing;
        p.lerpVectors(leg.to.seat, leg.to.position, landing);
      } else {
        p.copy(leg.to.position);
        p.y += (leg.to.halo.y - drop - leg.to.position.y) * (1 - landing);
      }
      if (remaining <= -.5) {
        if (ride.route.trunk && !ride.orbit) this.pitch = .14;
        this.ride = null;
        this.flying = false;
      }
    }
  }

  move(dt) {
    const p = this.position, v = this.velocity;
    const held = (...keys) => Number(keys.some(k => this.keys.has(k)));
    const x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + this.stick.x;
    const z = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp') + this.stick.z;
    const speed = held('ShiftLeft', 'ShiftRight') ? 6 : 3.8;
    const scale = speed / Math.max(1, Math.hypot(x, z));
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const target = new Vector3((x * c + z * s) * scale, 0, (z * c - x * s) * scale);
    if (this.flying) target.y = (held('KeyQ') - held('KeyE')) * speed;
    v.lerp(target, 1 - Math.exp(-dt * 12));
    if (!this.flying) v.y = Math.max(-11, this.fallSpeed - 19 * dt);
    const oldY = p.y;
    for (const axis of ['x', 'z', 'y']) {
      const prev = p[axis];
      p[axis] += v[axis] * dt;
      if (this.collisions.blocked(p.x, p.y, p.z)) {
        p[axis] = prev;
        v[axis] = 0;
      }
    }
    const { y: floor, stepDown } = this.collisions.support(p.x, p.z, oldY);
    if (p.y <= floor || (!this.flying && oldY - floor < stepDown)) {
      p.y = floor;
      v.y = Math.max(0, v.y);
    }
    if (p.y > FLIGHT_CEILING) p.y = FLIGHT_CEILING;
    this.fallSpeed = Math.min(v.y, 0);
    const avatar = this.avatar.root;
    if (Math.hypot(v.x, v.z) > .05) {
      const delta = Math.atan2(v.x, v.z) - avatar.rotation.y;
      avatar.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 13));
    }
  }

  canRecline() {
    return !this.flying && !this.fallSpeed && !this.ride && !this.interactions.focused
      && this.collisions.indoors(this.position);
  }

  recline() {
    if (!this.canRecline()) return false;
    const seat = this.position.clone(), yaw = this.avatar.root.rotation.y;
    const target = seat.clone().add(new Vector3(0, .25, 0));
    let eye = seat.clone().add(new Vector3(0, 1.35, 0));
    const angles = [Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4, 0, Math.PI];
    outer: for (const radius of [1.35, .95]) {
      for (const offset of angles) {
        const a = yaw + offset;
        const cand = new Vector3(seat.x + Math.sin(a) * radius, seat.y + 1.15, seat.z + Math.cos(a) * radius);
        if (this.collisions.indoors(cand) && !this.collisions.blocked(cand.x, cand.y - .35, cand.z, .16, .6)) {
          eye = cand;
          break outer;
        }
      }
    }
    this.interactions.focused = { label: 'Lie down', returnLabel: 'Stand up', seat, yaw, eye, target, recline: true };
    return true;
  }

  seatedCamera() {
    const focus = this.interactions.focused;
    if (!focus?.seat) {
      this.seatView = null;
      return null;
    }
    if (this.seatView?.focus !== focus) {
      const offset = new Vector3().subVectors(focus.eye, focus.target);
      this.seatView = {
        focus,
        yaw: Math.atan2(offset.x, offset.z),
        pitch: Math.atan2(offset.y, Math.hypot(offset.x, offset.z)),
        zoom: 1
      };
    }
    return this.seatView;
  }

  focusHero() {
    if (this.ride) this.ride.orbit = false;
    const seat = this.seatedCamera();
    if (seat) {
      seat.behind = true;
      seat.zoom = 1;
    } else {
      this.interactions.focused = null;
      this.distance = this.zoom = 6;
    }
    const view = seat ?? this;
    // The elf faces local +Z, while the orbit vector points back toward the camera.
    view.yaw = (seat ? seat.focus.yaw : this.avatar.root.rotation.y) - Math.PI;
    view.pitch = .14;
  }

  dragView(dx, dy) {
    if (this.ride) this.ride.orbit = true;
    const seat = this.seatedCamera();
    const view = seat ?? this;
    view.yaw -= dx * .005;
    view.pitch = MathUtils.clamp(view.pitch + dy * .005, seat ? -1.5 : -.95, seat ? 1.5 : 1.32);
  }

  zoomView(delta) {
    const seat = this.seatedCamera();
    if (seat) seat.zoom = MathUtils.clamp(seat.zoom - delta * .2, .75, 3);
    else this.zoom = MathUtils.clamp(this.zoom + delta, 1.8, 16);
  }

  update(dt, time) {
    const focus = this.interactions.focused;
    const seat = this.seatedCamera();
    const zoom = seat?.zoom ?? 1;
    if (this.camera.zoom !== zoom) {
      this.camera.zoom = zoom;
      this.camera.updateProjectionMatrix();
    }
    const avatar = this.avatar.root;
    avatar.visible = !focus || Boolean(seat);
    if (focus) {
      this.velocity.setScalar(0);
      if (seat) {
        if (focus.recline) {
          avatar.position.copy(focus.seat);
          avatar.position.y += .22;
          avatar.rotation.set(-Math.PI / 2, focus.yaw, 0);
          this.avatar.flap(time, 0, true, false, false, false, true);
        } else {
          avatar.position.copy(focus.seat);
          avatar.position.y += .27;
          avatar.rotation.set(0, focus.yaw, 0);
          this.avatar.flap(time, 0, true, true);
        }
        if (seat.behind) this.followHero(focus.seat, seat, 2.4, dt);
        else {
          this.camera.position.copy(focus.eye);
          this.camera.rotation.set(-seat.pitch, seat.yaw, 0, 'YXZ');
        }
      } else {
        this.camera.position.copy(focus.eye);
        this.camera.lookAt(focus.target);
      }
      return;
    }
    const oldX = this.position.x, oldZ = this.position.z;
    if (this.ride) this.rideLight(dt);
    else {
      const steps = Math.max(1, Math.ceil(dt / .02));
      for (let i = 0; i < steps; i++) this.move(dt / steps);
    }
    const p = this.position;
    const step = Math.hypot(p.x - oldX, p.z - oldZ);
    this.avatar.adapt(p.x, p.z);
    this.stride += step * 2.05;
    const swing = this.flying ? 0 : Math.sin(this.stride) * Math.min(.83, step / Math.max(.001, dt * 4));
    this.avatar.root.position.copy(p);
    const onCart = this.ride?.seated > .5;
    const onRail = Boolean(this.ride && !this.ride.route.cart && !this.ride.route.trunk);
    const bob = onRail ? .025 : .08;
    const lift = this.flying ? .76 + bob * Math.sin(time * 3) : .44 + .055 * Math.abs(swing);
    avatar.rotation.x = 0;
    avatar.rotation.z = 0;
    this.avatar.root.position.y += MathUtils.lerp(lift, .27, this.ride?.seated ?? 0);
    this.avatar.flap(time, swing, !this.flying || onCart, onCart, Boolean(this.ride && !onCart), onRail);
    this.followHero(p, this, this.zoom, dt);
  }

  followHero(p, view, zoom, dt) {
    const indoors = this.collisions.indoors(p);
    const aim = p.clone();
    aim.y += view.behind || this.ride?.route.trunk || this.ride?.route.cart ? .84 : indoors ? 1.12 : 1.56;
    const dir = new Vector3(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch),
      Math.cos(view.yaw) * Math.cos(view.pitch));
    let limit = indoors ? Math.min(zoom, 2.65) : zoom;
    for (let d = .32; d <= limit; d += .22) {
      const x = aim.x + dir.x * d, y = aim.y + dir.y * d, z = aim.z + dir.z * d;
      if (this.collisions.blocked(x, y, z, .14, .22) || this.collisions.floor(x, z, aim.y, .14) > y - .24) {
        limit = Math.max(.24, d - .23);
        break;
      }
    }
    view.distance = Math.min(limit, MathUtils.damp(view.distance ?? limit, limit, 6, dt));
    this.avatar.root.visible = view.distance > 1.32;
    this.camera.position.copy(aim).addScaledVector(dir, view.distance);
    this.camera.lookAt(aim);
  }

  bind(canvas, activate, toggle, recline) {
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat && e.code === 'KeyF') activate();
      if (!e.repeat && e.code === 'KeyC') this.focusHero();
      if (!e.repeat && e.code === 'KeyL') recline?.();
      if (!e.repeat && e.code === 'Space') toggle();
      if (e.code === 'Escape') this.interactions.focused = null;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    const pointers = new Map();
    const pinch = () => {
      const [a, b] = pointers.values();
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };
    canvas.onwheel = e => this.zoomView(e.deltaY * .008);
    canvas.onpointerdown = e => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, e);
    };
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => pointers.delete(e.pointerId);
    canvas.onpointermove = e => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const span = pointers.size === 2 ? pinch() : 0;
      pointers.set(e.pointerId, e);
      if (span) this.zoomView((span - pinch()) * .035);
      else this.dragView(e.clientX - prev.clientX, e.clientY - prev.clientY);
    };
  }
}
