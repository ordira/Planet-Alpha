import { flower } from '../generators/botany.js';
import { rabbit, swarm, turtle } from '../generators/life.js';
import { ground } from '../world/geography.js';

export function build(b) {
  for (let i = 0; i < 6; i++) {
    const x = 19 + i * 1.6;
    flower(b, x, ground(x, 22) + .25, 22, 1.44, i % 2 ? 0xff89ad : 0xffe590, 11);
    if (i % 3 === 1) turtle(b, x, 25, 1.34);
    else rabbit(b, x, 24 + Math.sin(i * 2), 1 + i * .09, i % 2 ? 0xfff6d7 : 0xffbe89);
  }
  swarm(b, 23, 2.3, 24, 7);
}
