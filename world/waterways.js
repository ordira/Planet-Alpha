// X/Z polylines run downstream. A headwater fall lands at the first point.
export const waterways = {
  moon: {
    streams: [
      { width: 4.2, fall: { height: 9, width: 2.9, run: 3.6 },
        points: [[-96, -83], [-95, -79], [-96, -75], [-92, -72], [-88, -73], [-83, -74], [-79, -73.6]] },
      { width: 3.8, fall: { height: 7.6, width: 2.4, run: 3.1 },
        points: [[-58, -85], [-56, -80], [-59, -76], [-59, -71], [-64, -70], [-69, -73], [-76, -73.6]] },
      { width: 3.5, points: [[-92, -72], [-94, -67], [-93, -62], [-96, -57], [-97, -50],
        [-95, -44], [-97, -38], [-103, -34]] },
      { width: 3.6, points: [[-59, -71], [-58, -66], [-61, -61], [-60, -56], [-62, -52],
        [-63, -46], [-60, -40], [-56, -36]] },
      { width: 2.9, points: [[-93, -62], [-88, -60], [-83, -61.5], [-76, -61.5], [-70, -60], [-65, -62], [-61, -61]] }
    ],
    crossings: [
      { from: [-87, -65], to: [-87, -57] },
      { from: [-68.2, -63.7], to: [-68.2, -57.5] },
      { from: [-98, -66.2], to: [-90.4, -66.2] },
      { from: [-64, -55.95], to: [-57, -52.7] }
    ]
  },
  petal: {
    streams: [
      { width: 4.2, fall: { height: 11, width: 3.4, run: 3.8 },
        points: [[263, -108], [265, -104], [269, -99], [267, -94], [264, -90], [263, -84],
          [263.5, -79], [262.5, -74], [265, -70], [268, -63], [268.5, -58], [267, -52], [273, -44], [280, -42]] },
      { width: 4.6, fall: { height: 9.5, width: 3, run: 3.4 },
        points: [[297, -108], [294, -104], [291, -99], [293, -94], [296, -90], [297, -84],
          [296.5, -78], [297, -74], [295, -70], [292, -64], [292, -59], [294, -53], [288, -45], [280, -42]] },
      { width: 3.2, points: [[269, -99], [274, -97], [280, -96], [286, -97], [291, -99]] },
      { width: 3.6, fall: { height: 7.5, width: 2.6, run: 3.3 },
        points: [[256, -60], [258, -57], [263, -56], [268.5, -58]] },
      { width: 5, points: [[280, -42], [282, -36], [280, -30], [275, -26], [273, -20]] }
    ],
    crossings: [
      { from: [259.5, -82], to: 'plaza' },
      { from: [300.5, -84.43], to: 'plaza' },
      { from: [280.5, -100.4], to: 'plaza' },
      { from: [275, -32], to: [286, -32], width: 2.8 }
    ]
  }
};

const channels = [];
for (const [id, { streams }] of Object.entries(waterways)) {
  for (const { width, points, fall } of streams) {
    if (!Number.isFinite(width) || width <= 0 || points.length < 2 ||
      points.some(p => p.length !== 2 || !p.every(Number.isFinite))) {
      throw new Error(`Invalid stream in ${id}`);
    }
    if (fall && (![fall.height, fall.width, fall.run].every(Number.isFinite) ||
      fall.height <= 0 || fall.width <= 0 || fall.width > width || fall.run <= 0)) {
      throw new Error(`Invalid headwater fall in ${id}`);
    }
    const radius = width / 2;
    const pool = fall ? radius + 1.1 : radius;
    const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
    const segments = [];
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1], dx = points[i][0] - x, dz = points[i][1] - z;
      const lengthSq = dx * dx + dz * dz;
      if (!lengthSq) throw new Error(`Zero length stream segment in ${id}`);
      segments.push({ x, z, dx, dz, lengthSq });
    }
    channels.push({ segments, radius, pool, left: Math.min(...xs) - pool, right: Math.max(...xs) + pool,
      north: Math.min(...zs) - pool, south: Math.max(...zs) + pool });
  }
}

export function streamBank(x, z) {
  let nearest = Infinity;
  for (const c of channels) {
    // Beyond the audible reach of the water there is no need to sample its bends.
    if (x < c.left - 12 || x > c.right + 12 || z < c.north - 12 || z > c.south + 12) continue;
    const head = c.segments[0];
    nearest = Math.min(nearest, Math.hypot(x - head.x, z - head.z) - c.pool);
    let bestSq = Infinity;
    for (const s of c.segments) {
      const u = x - s.x, v = z - s.z;
      const t = Math.max(0, Math.min(1, (u * s.dx + v * s.dz) / s.lengthSq));
      bestSq = Math.min(bestSq, (u - t * s.dx) ** 2 + (v - t * s.dz) ** 2);
    }
    nearest = Math.min(nearest, Math.sqrt(bestSq) - c.radius);
  }
  return nearest;
}
