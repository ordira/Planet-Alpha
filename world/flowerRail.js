import { CatmullRomCurve3, Vector3 } from 'three';
import { tau, trackRadius, valleyCenter } from './land.js';

const gardens = [
  ['Flower Market', 0xff91ad], ['Peach Grove', 0xffad87], ['Cherry Grove', 0xffbadc],
  ['Peony Court', 0xf561a8], ['Rose Garden', 0xed365a], ['Hydrangea Garden', 0x988fff]
];

export function onRing(angle, radius, y) {
  return new Vector3(valleyCenter[0] + radius * Math.sin(angle), y, valleyCenter[2] + radius * Math.cos(angle));
}

export const flowerStops = gardens.map(([name, color], i) => {
  const angle = i * tau / gardens.length;
  return { name, angle, color, kind: 'cart', position: onRing(angle, trackRadius + 1.8, 1.12),
    seat: onRing(angle, trackRadius, 1.84) };
});

// The car and the two physical rails sample the same centreline, independently of the lightways.
const legs = flowerStops.map((from, i) => {
  const to = flowerStops[(i + 1) % flowerStops.length];
  const curve = new CatmullRomCurve3(Array.from({ length: 13 }, (_, k) =>
    onRing(from.angle + k * tau / (12 * flowerStops.length), trackRadius, 1.84)));
  return { from, to, curve, length: curve.getLength(), direction: 1 };
});

export const flowerRail = {
  name: 'Crystal Flower Cart', id: 'Flower Cart', cart: true, color: '#ff91c9', speed: 5.5,
  stops: flowerStops, legs
};

export function cartTrip(station) {
  const i = flowerStops.indexOf(station);
  if (i < 0) throw new Error(`Not a flower cart stop: ${station.name}`);
  return { route: flowerRail, legs: [...legs.slice(i), ...legs.slice(0, i)] };
}
