import { allBuildings, bank, biome, bounds, desert, desertStops, extraSites, FLIGHT_CEILING, ground, inWorld, mesa, nearSettlement, path, random, saguaroMesas, settlements, sites, skyBridges, skyMeditation, tau, valleyCenter, valleyDistance, valleyTerraces, wetland } from '../world/geography.js';
import { hubs, lines, localBlue, railColor, stations, stationTarget, trunkColor } from '../world/lightways.js';
import { flowerRail, flowerStops, onRing } from '../world/flowerRail.js';

const worldWidth = bounds.east - bounds.west, worldHeight = bounds.south - bounds.north;
// The small map uses the padded artwork, but the expanded view fits only the playable world.
const width = worldWidth * 1.2, height = worldHeight * 1.2;
const centerZ = (bounds.north + bounds.south) / 2;
const allSites = [...sites, ...extraSites];
const mapped = allSites.filter(site => site.map);
const buildings = [
  ...mapped,
  ...settlements.filter(s => !mapped.some(site => site.id === s.id))
].flatMap(site => site.buildings ?? []).concat(skyMeditation);
const landmarks = mapped.map(({ at, map }) => map.anchor ?? [at[0], at[2]]);

const floatingByName = new Map(settlements.filter(s => s.floating && s.id !== 'sky').map(s => [s.name, s]));
const siteTarget = site => ({ name: site.name, at: [...site.at], yaw: site.yaw ?? 0, pitch: site.pitch ?? .14 });
const floatingTarget = s => ({ name: s.name, at: [s.at[0], s.at[1] + 1.4, s.at[2]], yaw: 0, pitch: s.pitch ?? .18 });

const pointTargets = [
  ...stations.map(station => ({ x: station.position.x, z: station.position.z, target: stationTarget(station) })),
  ...allSites.map(site => ({ x: site.at[0], z: site.at[2], detail: Boolean(site.map?.expandedOnly), target: siteTarget(site) })),
  ...[...floatingByName.values()].map(s => ({ x: s.at[0], z: s.at[2], target: floatingTarget(s) }))
];
const labelTargets = [
  ...mapped.map((site, i) => ({
    x: landmarks[i][0], z: landmarks[i][1],
    hub: Boolean(hubs.find(h => h.name === site.name)),
    target: siteTarget(site)
  })),
  ...flowerStops.map(stop => {
    const { x, z } = onRing(stop.angle, 33, 1);
    return { x, z, hub: false, target: stationTarget(stop) };
  }),
  ...desertStops.flatMap(({ name, at: [x, , z] }) => {
    const match = stations.find(s => s.name === name);
    return match ? [{ x, z: z + 6, hub: false, target: stationTarget(match) }] : [];
  }),
  ...[...floatingByName.values()].map(s => ({ x: s.at[0], z: s.at[2] + 6, hub: false, target: floatingTarget(s) }))
];

export function resolveMapTarget(x, z, rect, { overview = false, transitVisible = true } = {}) {
  const pxX = rect.width / width, pxZ = rect.height / height;
  let bestPoint = null, bestDistance = 18;
  for (const candidate of pointTargets) {
    if (overview && candidate.detail) continue;
    const d = Math.hypot((x - candidate.x) * pxX, (z - candidate.z) * pxZ);
    if (d <= bestDistance) {
      bestDistance = d;
      bestPoint = candidate.target;
    }
  }
  if (bestPoint) return bestPoint;

  let bestLabel = null, bestScore = 1;
  for (const candidate of labelTargets) {
    if (overview && !candidate.hub) continue;
    const rx = candidate.hub ? 44 : 36, ry = candidate.hub ? 16 : 14;
    const score = Math.hypot((x - candidate.x) * pxX / rx, (z - candidate.z) * pxZ / ry);
    if (score <= bestScore) {
      bestScore = score;
      bestLabel = candidate.target;
    }
  }
  if (bestLabel) return bestLabel;

  if (!inWorld(x, z)) return null;
  let y = Math.max(0, ground(x, z)) + 2.5;
  for (const b of allBuildings) {
    if (Math.hypot(x - b.x, z - b.z) <= Math.max(b.width, b.depth) + 1) {
      y = Math.max(y, b.y + b.height + 1.5);
    }
  }
  y = Math.min(FLIGHT_CEILING - 1, y);
  return { name: `X ${Math.round(x)}, Z ${Math.round(z)}`, at: [x, y, z], yaw: 0, pitch: .14 };
}

const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_RADIUS = 24;
const STATION_CLICK_DELAY_MS = 260;

function preset({ x, z }, local) {
  if (!local) return { x: 0, z: centerZ, scale: 1 };
  if (valleyDistance(x, z) < 34) [x, , z] = valleyCenter;
  return boundedView(x, z, worldWidth / 168);
}

function boundedView(x, z, scale) {
  const halfWidth = worldWidth / (2 * scale), halfHeight = worldHeight / (2 * scale);
  return {
    x: Math.max(bounds.west + halfWidth, Math.min(bounds.east - halfWidth, x)),
    z: Math.max(bounds.north + halfHeight, Math.min(bounds.south - halfHeight, z)),
    scale
  };
}

export function zoomAt(view, anchor, factor) {
  const scale = Math.max(1, Math.min(12, view.scale * factor));
  const ratio = view.scale / scale;
  return boundedView(anchor.x + (view.x - anchor.x) * ratio, anchor.z + (view.z - anchor.z) * ratio, scale);
}

export function projectPosition(position, expanded = false, local = false, view = preset(position, local)) {
  const { x, z } = position;
  const unitX = expanded ? 100 * view.scale / worldWidth : 100 / 112;
  const unitZ = expanded ? 100 * view.scale / worldHeight : 100 / 112;
  const follow = n => Math.sign(n) * Math.max(0, Math.abs(n) - 18);
  const originX = 50 - (expanded ? view.x : follow(x)) * unitX;
  const originZ = 50 - (expanded ? view.z : follow(z)) * unitZ;
  return { left: originX + x * unitX, top: originZ + z * unitZ, unitX, unitZ, originX, originZ };
}

export function unprojectPosition({ clientX, clientY }, rect) {
  return {
    x: ((clientX - rect.left) / rect.width - .5) * width,
    z: ((clientY - rect.top) / rect.height - .5) * height + centerZ
  };
}

function drawLand(canvas) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width, scale = size / width;
  const rand = random(71203);
  const pixels = ctx.createImageData(size, canvas.height);
  const shades = [
    [42, 138, 158], [75, 182, 191], [154, 222, 208], [243, 217, 155],
    [226, 190, 125], [164, 191, 111], [122, 166, 99], [84, 139, 91],
    [239, 186, 112], [199, 105, 63], [107, 187, 146], [28, 67, 70], [172, 213, 130]
  ];
  for (let j = 0; j < canvas.height; j++) {
    const z = j / scale - height / 2 + centerZ;
    for (let i = 0; i < size; i++) {
      const x = i / scale - width / 2;
      const shore = bank(x, z);
      let tone;
      if (!inWorld(x, z)) tone = 11;
      else if (shore < -2) tone = 0;
      else if (shore < -.4) tone = 1;
      else if (shore < 0) tone = 2;
      else if (shore < 1.1) tone = 3;
      else if (path(x, z) < 1.2) tone = 4;
      else if (desert(x, z) > .5) tone = mesa(x, z) > 3 ? 9 : 8;
      else if (wetland(x, z) > .5) tone = 10;
      else if (valleyDistance(x, z) < 48) tone = 12;
      else {
        const hills = Math.sin(x * .16) + Math.cos(z * .25) + .5 * Math.sin(.4 * x + .23 * z);
        tone = hills < -.65 ? 7 : hills < .8 ? 6 : 5;
      }
      const offset = (j * size + i) * 4, grain = rand() * 15 - 7;
      const color = shades[tone];
      for (let k = 0; k < 3; k++) pixels.data[offset + k] = color[k] + grain;
      pixels.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.translate(size / 2, canvas.height / 2 - centerZ * scale);
  ctx.scale(scale, scale);
  function circle(x, z, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, z, r, 0, tau);
    ctx.fill();
  }
  function tree(x, z, r) {
    circle(x, z + r * .32, r, '#275d45');
    circle(x, z, r, rand() > .5 ? '#408456' : '#30755a');
    circle(x - r * .22, z - r * .27, r * .65, rand() > .5 ? '#88b852' : '#66a557');
  }
  for (let i = 0; i < 13500; i++) {
    const x = (rand() - .5) * width, z = (rand() - .5) * height + centerZ;
    if (!inWorld(x, z, 4) || valleyDistance(x, z) < 48) continue;
    if (bank(x, z) < 3 || path(x, z) < 3 || nearSettlement(x, z, 2) || Math.hypot(x, z) < 34) continue;
    const dry = desert(x, z), marsh = wetland(x, z);
    if (dry > 0 || marsh > 0) {
      if (dry > .6 && i % 10 === 0) {
        ctx.fillStyle = '#477b45';
        ctx.fillRect(x - .6, z - 3, 1.2, 5);
        ctx.fillRect(x - 2, z - .6, 4, 1);
        ctx.fillRect(x - 2, z - 1.6, .9, 1.6);
        ctx.fillRect(x + 1.1, z - 2, .9, 2);
        continue;
      }
      if (rand() < dry + marsh * .94) continue;
    }
    if (Math.hypot(x + 79, z + 76) < 16.5) continue;
    if (Math.abs(z) < 15 && Math.abs(x) < 49) continue;
    tree(x, z, 1.4 + rand() * 2.2);
  }
  for (let i = 0; i < 15; i++) tree(-35 + Math.cos(i * .38) * 10, -6 - Math.sin(i * .38) * 12, 3.6);
  for (const x of [32, 36, 42, 46]) {
    for (const z of [-10, -5, 0, 5, 10]) tree(x, z, 1.9);
  }
  tree(0, -12, 6.4);
  for (const [x, z, r, shade] of [
    [-85.8, -69.5, 3.3, '#4fd8eb'], [-90.5, -77.5, 2.7, '#7c4dff'],
    [-81.5, -91.2, 2.8, '#9b5de5'], [-73.2, -89.6, 2.3, '#e35d7a'],
    [-66.2, -82.8, 2.5, '#5e60ce'], [-62.8, -74.5, 2.1, '#48bfe3']
  ]) {
    circle(x, z + r * .28, r, '#243a4c');
    circle(x, z, r, shade);
    circle(x - r * .28, z - r * .24, r * .34, '#fff3c8');
  }
  for (const [x, z, width] of [[-8, 7, 18], [-1.5, 18, 13]]) {
    ctx.fillStyle = '#815133';
    ctx.fillRect(x, z - 1.6, width, 3.2);
    ctx.fillStyle = '#ffda95';
    ctx.fillRect(x, z - .9, width, 1.8);
  }
  function drawBridge({ start, end, width }) {
    ctx.beginPath();
    ctx.moveTo(start[0], start[2]);
    ctx.lineTo(end[0], end[2]);
    ctx.strokeStyle = '#744832';
    ctx.lineWidth = width + .6;
    ctx.stroke();
    ctx.strokeStyle = '#ffda95';
    ctx.lineWidth = width - .65;
    ctx.stroke();
  }
  for (const site of mapped) site.bridges?.forEach(drawBridge);
  drawBridge(saguaroMesas.bridge);
  ctx.strokeStyle = '#ffe4a1';
  ctx.lineWidth = 2.8;
  for (const { start, end } of skyBridges) {
    ctx.beginPath();
    ctx.moveTo(start[0], start[2]);
    ctx.lineTo(end[0], end[2]);
    ctx.stroke();
  }
  for (const [cx, , cz, r, fill] of [
    [...saguaroMesas.sunAt, 7.4, '#f2b867'],
    [...saguaroMesas.councilAt, 8.6, '#f2b867'],
    [...valleyTerraces.assembly.at, valleyTerraces.assembly.radius, '#a6d978'],
    [...valleyTerraces.performance.at, valleyTerraces.performance.radius, '#a6d978'],
    ...skyMeditation.map(m => [m.x, m.y, m.z, 7.4, '#7ae8ce'])
  ]) {
    circle(cx, cz, r, '#815133');
    circle(cx, cz, r - .55, fill);
  }
  for (const { at } of desertStops) circle(at[0], at[2], 2, '#955030');
  for (const { angle, color } of flowerStops) {
    for (let i = 0; i < 16; i++) {
      const { x, z } = onRing(angle + (i % 8 - 3.5) * .12, i < 8 ? 28 : 32, 1);
      if (bank(x, z) < 2.5 || nearSettlement(x, z, 1)) continue;
      circle(x, z, 2.5, '#458769');
      circle(x, z, 1.95, `#${color.toString(16)}`);
    }
  }
  ctx.strokeStyle = '#ffe6ff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const leg of flowerRail.legs) {
    for (const p of leg.curve.getSpacedPoints(18)) ctx.lineTo(p.x, p.z);
  }
  ctx.stroke();
  for (const { at, radius, buildings, bridge, floating, water } of settlements) {
    water.bridges.forEach(drawBridge);
    for (const { x, z, width, run } of water.falls) {
      ctx.fillStyle = '#4c6866';
      ctx.fillRect(x - width, z - 1, width * 2, 2);
      ctx.fillStyle = '#b2fbff';
      ctx.fillRect(x - width / 2, z, width, run);
      circle(x, z + run, width * .55, '#e0ffff');
    }
    const [x, , z] = at;
    circle(x, z, radius, '#815133');
    circle(x, z, radius - .6, floating ? '#7ae8ce' : biome(x, z) === 'desert' ? '#f2b867' : '#88b852');
    ctx.strokeStyle = '#ffda95';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const plot of buildings) {
      ctx.moveTo(x, z);
      ctx.lineTo(plot.x, plot.z);
    }
    if (bridge) {
      ctx.moveTo(x, z);
      ctx.lineTo(bridge.start[0], bridge.start[2]);
    }
    for (const link of water.bridges) {
      if (!link.toPlaza) continue;
      ctx.moveTo(x, z);
      ctx.lineTo(link.end[0], link.end[2]);
    }
    ctx.stroke();
    circle(x, z, 1.6, '#ffda95');
  }
  for (const { x, z, kind, color, role } of buildings) {
    ctx.fillStyle = '#70462f';
    ctx.fillRect(x - 2, z - 1, 4, 4);
    ctx.fillStyle = '#ffe6a6';
    ctx.fillRect(x - 1.5, z - .6, 3, 3);
    if (kind === 'mushroom') {
      ctx.fillStyle = `#${(color ?? 0x8b5cf6).toString(16).padStart(6, '0')}`;
      ctx.beginPath();
      ctx.arc(x, z - .2, 3.1, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      circle(x - 1.1, z - 1.4, .55, '#fff3c8');
      circle(x + 1, z - 1.7, .45, '#fff3c8');
    } else {
      ctx.fillStyle = role && color ? `#${color.toString(16).padStart(6, '0')}` : '#b95230';
      ctx.beginPath();
      ctx.moveTo(x - 3, z);
      ctx.lineTo(x, z - 3.3);
      ctx.lineTo(x + 3, z);
      ctx.fill();
    }
  }
}

function drawTransit(canvas, expanded, route, next, destination) {
  const ctx = canvas.getContext('2d'), size = canvas.width, scale = size / width;
  ctx.resetTransform();
  ctx.clearRect(0, 0, size, canvas.height);
  ctx.translate(size / 2, canvas.height / 2 - centerZ * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  for (const line of [...lines, flowerRail]) {
    const stroke = line.trunk ? 3 : expanded ? 1 : 1.65;
    ctx.globalAlpha = route && route !== line && !(route.trunk && line.trunk) ? .42 : 1;
    ctx.beginPath();
    for (const leg of line.legs) {
      if (leg.direction < 0) continue;
      ctx.moveTo(leg.curve.points[0].x, leg.curve.points[0].z);
      for (const p of leg.curve.getSpacedPoints(Math.ceil(leg.length))) ctx.lineTo(p.x, p.z);
    }
    ctx.lineWidth = stroke + .85;
    ctx.strokeStyle = '#143542';
    ctx.stroke();
    ctx.lineWidth = stroke;
    ctx.strokeStyle = line.color;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const station of stations) {
    const { position: { x, z }, kind } = station;
    const r = (kind === 'hub' ? 2.35 : kind === 'local' ? 1.25 : 1.8) * (expanded ? 1 : 1.18);
    ctx.beginPath();
    ctx.arc(x, z, r, 0, tau);
    ctx.lineWidth = .75;
    ctx.strokeStyle = '#153545';
    ctx.fillStyle = station === next ? '#ffda54' : kind === 'cart' ? flowerRail.color : '#fffde3';
    ctx.fill();
    ctx.stroke();
    if (kind === 'hub') {
      ctx.beginPath();
      ctx.arc(x, z, r * .5, 0, tau);
      ctx.stroke();
    }
    if (station === destination) {
      ctx.fillStyle = '#ffdc60';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('★', x, z - 3);
      ctx.fillText('★', x, z - 3);
    }
  }
}

export function createMinimap(map, focusWorld, showStation, travelTo, resetNorth) {
  const panel = map.parentElement;
  const land = map.querySelector('canvas');
  drawLand(land);
  const transit = map.querySelector('#map-transit');
  const layers = panel.querySelector('#map-toggle'), legend = panel.querySelector('#map-legend');
  for (const [label, color] of [['C · Hub', trunkColor], ['L · Rail', railColor], ['V · Local', localBlue], ['Cart', flowerRail.color]]) {
    const item = document.createElement('span');
    item.textContent = label;
    item.style.setProperty('--route', color);
    legend.append(item);
  }
  const dot = map.querySelector('#map-player');
  const coordinates = map.querySelector('#map-coordinates');
  const restore = map.querySelector('svg');
  for (const { name, angle } of flowerStops) {
    const label = document.createElement('span');
    const { x, z } = onRing(angle, 33, 1);
    label.className = 'map-label map-detail map-stop';
    label.style.setProperty('--x', x);
    label.style.setProperty('--z', z);
    label.textContent = name;
    map.insertBefore(label, dot);
  }
  for (const { name, at: [x, , z] } of [...desertStops, ...settlements.filter(s => s.floating && s.id !== 'sky')]) {
    const label = document.createElement('span');
    label.className = 'map-label map-detail map-stop';
    label.style.setProperty('--x', x);
    label.style.setProperty('--z', z + 6);
    label.textContent = name;
    map.insertBefore(label, dot);
  }
  mapped.forEach((site, i) => {
    const label = document.createElement('span');
    const [x, z] = landmarks[i];
    const hub = hubs.find(h => h.name === site.name);
    label.className = 'map-label';
    label.style.setProperty('--x', x);
    label.style.setProperty('--z', z);
    if (site.map.expandedOnly) label.classList.add('map-detail');
    if (site.map.align === 'right') label.classList.add('map-river');
    else if (!site.map.anchor) label.classList.add('map-settlement');
    label.textContent = site.map.label ?? site.name;
    if (hub) {
      label.classList.add('map-hub');
      label.dataset.code = hub.code;
    }
    map.insertBefore(label, dot);
  });
  let expanded = false, collapsed = false, side = 'left', pointer, dragged = false, location;
  const player = { x: 0, z: 0 };
  let coordinateTimer, local = false, view;
  let lastTap = null, singleClickTimer = null;
  function clearPendingTap() {
    clearTimeout(singleClickTimer);
    singleClickTimer = null;
    lastTap = null;
  }
  const zoom = panel.querySelector('#map-zoom');
  const collapse = panel.querySelector('#map-collapse');
  const compass = panel.querySelector('#map-compass');
  let heading = 0;
  function updateHeading(yaw = 0) {
    heading = Number.isFinite(yaw) ? yaw : 0;
    if (!compass) return;
    const normalized = Math.atan2(Math.sin(heading), Math.cos(heading));
    const angle = Math.abs(normalized) < .001 ? 0 : normalized;
    compass.style.setProperty('--heading', `${angle}rad`);
    compass.dataset.aligned = String(Math.abs(angle) < .02);
  }
  if (compass) {
    compass.onpointerdown = e => e.stopPropagation();
    compass.onclick = e => {
      e.stopPropagation();
      resetNorth?.();
      updateHeading(0);
      focusWorld();
    };
  }
  function setPreset(useLocal) {
    clearPendingTap();
    local = useLocal;
    view = undefined;
    clearTimeout(coordinateTimer);
    coordinates.hidden = true;
    zoom.textContent = local ? 'World' : 'Local';
    render();
  }
  zoom.onclick = () => {
    setPreset(!local);
    focusWorld();
  };
  let route, next, destination;
  function refreshTransit() {
    if (!transit.hidden) drawTransit(transit, expanded, route, next, destination);
  }
  legend.hidden = transit.hidden;
  layers.setAttribute('aria-pressed', String(!transit.hidden));
  layers.onclick = () => {
    legend.hidden = transit.hidden = !transit.hidden;
    layers.setAttribute('aria-pressed', String(!transit.hidden));
    refreshTransit();
    focusWorld();
  };

  function updateSide(left, mapWidth) {
    const viewWidth = globalThis.innerWidth || 0;
    if (!viewWidth) return;
    side = left + mapWidth / 2 > viewWidth / 2 ? 'right' : 'left';
    panel.dataset.side = side;
  }
  function place(x, y) {
    const mapWidth = map.offsetWidth || 142, mapHeight = map.offsetHeight || 142;
    const left = Math.max(0, Math.min(x, innerWidth - mapWidth));
    const top = Math.max(0, Math.min(y, innerHeight - mapHeight));
    location = { left, top };
    updateSide(left, mapWidth);
    panel.style.left = `${left}px`;
    panel.style.right = 'auto';
    panel.style.top = `${top}px`;
    panel.style.bottom = 'auto';
  }
  function applyCollapsedPosition() {
    panel.style.left = panel.style.right = '';
    if (location) {
      const tabHeight = collapse?.offsetHeight || 46;
      const minTop = 64;
      const maxTop = Math.max(minTop, (globalThis.innerHeight || 800) - tabHeight - 82);
      const centeredTop = location.top + (142 - tabHeight) / 2;
      panel.style.top = `${Math.round(Math.max(minTop, Math.min(centeredTop, maxTop)))}px`;
      panel.style.bottom = 'auto';
    } else {
      panel.style.top = panel.style.bottom = '';
    }
  }
  function setCollapsed(nextState) {
    if (collapsed === nextState) return;
    clearPendingTap();
    if (nextState && expanded) toggle();
    if (pointer) {
      map.releasePointerCapture?.(pointer.id);
      pointer = null;
    }
    if (nextState && !location) {
      const rect = panel.getBoundingClientRect?.();
      if (rect?.width) updateSide(rect.left, rect.width);
    }
    collapsed = nextState;
    panel.classList.toggle('collapsed', collapsed);
    panel.dataset.side = side;
    if (collapse) {
      const label = collapsed ? 'Open map' : 'Collapse map';
      collapse.setAttribute('aria-label', label);
      collapse.title = label;
    }
    if (collapsed) {
      coordinates.hidden = true;
      clearTimeout(coordinateTimer);
      applyCollapsedPosition();
    } else {
      panel.style.left = panel.style.right = panel.style.top = panel.style.bottom = '';
      if (location) place(location.left, location.top);
      render();
      refreshTransit();
      updateHeading(heading);
    }
    focusWorld();
  }
  if (collapse) {
    collapse.onpointerdown = e => e.stopPropagation();
    collapse.onclick = e => {
      e.stopPropagation();
      setCollapsed(!collapsed);
    };
  }
  function toggle() {
    if (collapsed) return setCollapsed(false);
    clearPendingTap();
    if (pointer) map.releasePointerCapture(pointer.id);
    pointer = null;
    expanded = !expanded;
    setPreset(false);
    map.setAttribute('aria-expanded', String(expanded));
    map.setAttribute('aria-label', expanded ? 'Restore map' : 'Enlarge map');
    map.title = expanded ? '' : 'Drag to move · Click to enlarge';
    if (expanded) {
      panel.style.left = panel.style.right = panel.style.top = panel.style.bottom = '';
    } else if (location) place(location.left, location.top);
    refreshTransit();
    focusWorld();
  }
  map.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    if (expanded && restore.contains(e.target)) return;
    const rect = (expanded ? land : map).getBoundingClientRect();
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, rect, view: currentView() };
    map.setPointerCapture(e.pointerId);
  };
  map.onpointermove = e => {
    if (pointer?.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    dragged = true;
    clearPendingTap();
    const { rect, view: start } = pointer;
    if (!expanded) return place(rect.left + dx, rect.top + dy);
    coordinates.hidden = true;
    view = boundedView(start.x - dx * width / rect.width, start.z - dy * height / rect.height, start.scale);
    render();
  };
  map.onlostpointercapture = e => {
    if (pointer?.id === e.pointerId) pointer = null;
    if (dragged) focusWorld();
  };
  map.onwheel = e => {
    if (!expanded) return;
    e.preventDefault();
    clearPendingTap();
    if (pointer || !e.deltaY) return;
    const anchor = unprojectPosition(e, land.getBoundingClientRect());
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? map.clientHeight : 1);
    const start = currentView();
    const nextView = zoomAt(start, anchor, Math.exp(-pixels * .002));
    if (nextView.scale === start.scale) return;
    if (nextView.scale === 1) return setPreset(false);
    coordinates.hidden = true;
    view = nextView;
    render();
  };
  map.onclick = e => {
    if (dragged && e.detail !== 0) return;
    if (!expanded || e.detail === 0 || restore.contains(e.target)) return toggle();
    const bounds = land.getBoundingClientRect();
    const { x, z } = unprojectPosition(e, bounds);
    const now = performance.now();
    const cx = e.clientX ?? 0, cy = e.clientY ?? 0;
    const isDouble = Boolean(
      travelTo
      && lastTap
      && now - lastTap.time <= DOUBLE_TAP_MS
      && Math.hypot(cx - lastTap.x, cy - lastTap.y) <= DOUBLE_TAP_RADIUS
    );
    if (isDouble) {
      clearPendingTap();
      clearTimeout(coordinateTimer);
      coordinates.hidden = true;
      const target = resolveMapTarget(x, z, bounds, {
        overview: map.classList.contains('overview'),
        transitVisible: !transit.hidden
      });
      if (target) {
        toggle();
        travelTo(target);
      }
      return;
    }
    lastTap = { time: now, x: cx, y: cy };
    if (!inWorld(x, z)) {
      coordinates.hidden = true;
      clearTimeout(singleClickTimer);
      singleClickTimer = null;
      return;
    }
    if (!transit.hidden) {
      let distance = 12 * width / bounds.width, nearest;
      for (const station of stations) {
        const d = Math.hypot(x - station.position.x, z - station.position.z);
        if (d < distance) {
          distance = d;
          nearest = station;
        }
      }
      if (nearest) {
        coordinates.hidden = true;
        clearTimeout(singleClickTimer);
        if (travelTo) {
          singleClickTimer = setTimeout(() => {
            singleClickTimer = null;
            lastTap = null;
            if (expanded) showStation(nearest, toggle);
          }, STATION_CLICK_DELAY_MS);
        } else {
          showStation(nearest, toggle);
        }
        return;
      }
    }
    const format = value => (Math.round(value * 10) / 10).toFixed(1);
    coordinates.textContent = `X: ${format(x)}  Z: ${format(z)}`;
    coordinates.style.setProperty('--x', x);
    coordinates.style.setProperty('--z', z);
    coordinates.classList.toggle('below', e.offsetY < 76);
    coordinates.hidden = false;
    clearTimeout(coordinateTimer);
    coordinateTimer = setTimeout(() => { coordinates.hidden = true; }, 2000);
    focusWorld();
  };
  window.addEventListener('keydown', e => {
    const focusHero = e.code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (expanded && (e.key === 'Escape' || focusHero) && !document.querySelector('dialog[open]')) toggle();
  });
  window.addEventListener('resize', () => {
    if (collapsed) applyCollapsedPosition();
    else if (!expanded && location) place(location.left, location.top);
  });

  function currentView() {
    return view ?? preset(player, local);
  }
  function render() {
    const camera = currentView();
    const { left, top, unitX, unitZ, originX, originZ } = projectPosition(player, expanded, local, camera);
    map.classList.toggle('overview', expanded && camera.scale < 3);
    map.style.setProperty('--unit-x', `${unitX}%`);
    map.style.setProperty('--unit-z', `${unitZ}%`);
    map.style.setProperty('--origin-x', `${originX}%`);
    map.style.setProperty('--origin-z', `${originZ}%`);
    map.style.setProperty('--land-width', `${unitX * width}%`);
    map.style.setProperty('--land-height', `${unitZ * height}%`);
    map.style.setProperty('--land-left', `${originX - unitX * width / 2}%`);
    map.style.setProperty('--land-top', `${originZ + unitZ * (centerZ - height / 2)}%`);
    const marker = p => p >= 0 && p <= 100 ? `clamp(15px, ${p}%, 100% - 15px)` : `${p}%`;
    dot.style.left = marker(left);
    dot.style.top = marker(top);
  }

  render();
  refreshTransit();
  updateHeading(0);
  return (position, ride, yaw) => {
    if (Number.isFinite(yaw) && yaw !== heading) {
      heading = yaw;
      if (!collapsed) updateHeading(heading);
    }
    if (route !== ride?.route || next !== ride?.legs[0].to || destination !== ride?.legs.at(-1).to) {
      route = ride?.route;
      next = ride?.legs[0].to;
      destination = ride?.legs.at(-1).to;
      if (!collapsed) refreshTransit();
    }
    if (position.x === player.x && position.z === player.z) return;
    player.x = position.x;
    player.z = position.z;
    if (!collapsed) render();
  };
}
