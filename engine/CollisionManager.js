import { ground, inWorld } from '../world/geography.js';

const grid = n => Math.floor(n / 5);
const playerRadius = .32;

export function touchesBox(s, x, z, radius) {
  const dx = x - s.x, dz = z - s.z;
  const u = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
  const v = dz * Math.cos(s.yaw) + dx * Math.sin(s.yaw);
  return Math.abs(u) < s.width / 2 + radius && Math.abs(v) < s.depth / 2 + radius;
}

export class CollisionManager {
  cells = new Map();

  register(shapes) {
    const entries = [];
    for (const shape of shapes) {
      const { x, z, extent } = shape;
      for (let i = grid(x - extent - .4); i <= grid(x + extent + .4); ++i) {
        for (let j = grid(z - extent - .4); j <= grid(z + extent + .4); ++j) {
          const key = `${i},${j}`;
          if (!this.cells.has(key)) this.cells.set(key, new Set());
          this.cells.get(key).add(shape);
          entries.push([key, shape]);
        }
      }
    }
    return () => {
      for (const [key, shape] of entries) {
        const bucket = this.cells.get(key);
        bucket.delete(shape);
        if (!bucket.size) this.cells.delete(key);
      }
    };
  }

  nearby(x, z) {
    return this.cells.get(`${grid(x)},${grid(z)}`) ?? [];
  }

  support(x, z, feet, radius = playerRadius) {
    let y = Math.max(0, ground(x, z));
    let surface;
    for (const shape of this.nearby(x, z)) {
      if (!shape.surface) continue;
      const h = shape.surface(x - shape.x, z - shape.z, radius);
      if (h <= feet + .45 && h > y) {
        y = h;
        surface = shape;
      }
    }
    return { y, stepDown: surface?.stepDown ?? .32, surface };
  }

  floor(x, z, feet, radius) {
    return this.support(x, z, feet, radius).y;
  }

  indoors(position) {
    for (const shape of this.nearby(position.x, position.z)) {
      if (shape.inside?.(position)) return true;
    }
    return false;
  }

  reclineSpot(position) {
    for (const shape of this.nearby(position.x, position.z)) {
      const spot = shape.recline?.(position, this);
      if (spot) return spot;
    }
    return null;
  }

  blocked(x, y, z, radius = playerRadius, height = 1.3) {
    if (!inWorld(x, z)) return true;
    for (const s of this.nearby(x, z)) {
      if ((s.surface && !s.blocks) || s.recline || y >= s.top || y + height <= s.base) continue;
      if (s.blocks) {
        if (s.blocks(x, z, radius, y, height)) return true;
      } else if (s.radius) {
        const dx = x - s.x, dz = z - s.z;
        if (dx * dx + dz * dz < (s.radius + radius) ** 2) return true;
      } else if (touchesBox(s, x, z, radius)) return true;
    }
    return false;
  }
}
