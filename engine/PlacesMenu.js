import { cities, stations, stationTarget } from '../world/lightways.js';

function dotColor(color) {
  if (typeof color === 'number') return `#${color.toString(16).padStart(6, '0')}`;
  return color ?? '#ffe4a1';
}

function makeEl(doc, tag, className) {
  const el = doc.createElement(tag);
  if (className) el.className = className;
  return el;
}

function makeSvg(doc, tag, attrs = {}) {
  const el = doc.createElementNS
    ? doc.createElementNS('http://www.w3.org/2000/svg', tag)
    : doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function resolveActiveStation(position, ride) {
  if (ride?.legs?.length) {
    return ride.landing ? ride.legs[0].to : ride.legs[0].from;
  }
  let nearest = stations[0];
  let best = Infinity;
  for (const station of stations) {
    const p = station.position;
    const d = Math.hypot(position.x - p.x, position.y - p.y, position.z - p.z);
    if (d < best) {
      best = d;
      nearest = station;
    }
  }
  return nearest;
}

export function createPlacesMenu({ places, travel, placeLabel, onSelect, doc = document }) {
  places.replaceChildren();
  const groupById = new Map();
  const stationEntries = new Map();
  let expandedId = null;
  let currentStation = null;

  function expandCity(cityId) {
    expandedId = cityId ?? null;
    for (const [id, { toggle, list }] of groupById) {
      const open = id === expandedId;
      toggle.setAttribute('aria-expanded', String(open));
      list.hidden = !open;
    }
  }

  function setOpen(open) {
    places.hidden = !open;
    travel.setAttribute('aria-expanded', String(open));
    if (open && currentStation) {
      const entry = stationEntries.get(currentStation);
      if (entry) {
        expandCity(entry.city.id);
        entry.button.scrollIntoView?.({ block: 'nearest' });
      }
    }
  }

  function toggle() {
    setOpen(places.hidden);
  }

  for (const city of cities) {
    const section = makeEl(doc, 'section', 'city-group');
    section.dataset.city = city.id;
    section.dataset.active = 'false';

    const toggleBtn = makeEl(doc, 'button', 'city-toggle');
    toggleBtn.type = 'button';
    toggleBtn.setAttribute('aria-expanded', 'false');

    const code = makeEl(doc, 'span', 'city-code');
    code.textContent = city.code;
    const name = makeEl(doc, 'span', 'city-name');
    name.textContent = city.name;
    const count = makeEl(doc, 'span', 'city-count');
    count.textContent = String(city.stations.length);
    const chevron = makeSvg(doc, 'svg', { class: 'city-chevron', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
    chevron.append(makeSvg(doc, 'path', { d: 'm6 9 6 6 6-6' }));

    toggleBtn.append(code, name, count, chevron);
    toggleBtn.onclick = () => expandCity(expandedId === city.id ? null : city.id);

    const list = makeEl(doc, 'div', 'city-stations');
    list.hidden = true;

    for (const station of city.stations) {
      const item = makeEl(doc, 'button', 'station-item');
      item.type = 'button';
      item.dataset.kind = station.kind;
      item.setAttribute('aria-current', 'false');

      const dot = makeEl(doc, 'span', 'station-dot');
      dot.style.setProperty('--dot', dotColor(station.color));
      const label = makeEl(doc, 'span', 'station-name');
      label.textContent = station.name;

      item.append(dot, label);
      item.onclick = () => {
        setOpen(false);
        onSelect(station, stationTarget(station));
      };
      list.append(item);
      stationEntries.set(station, { city, section, button: item });
    }

    section.append(toggleBtn, list);
    places.append(section);
    groupById.set(city.id, { city, section, toggle: toggleBtn, list });
  }

  function sync(position, ride) {
    const station = resolveActiveStation(position, ride);
    if (station === currentStation) return;
    if (currentStation) {
      const prev = stationEntries.get(currentStation);
      if (prev) {
        prev.button.setAttribute('aria-current', 'false');
        prev.section.dataset.active = 'false';
      }
    }
    currentStation = station;
    placeLabel.textContent = station.name;
    const next = stationEntries.get(station);
    if (next) {
      next.button.setAttribute('aria-current', 'true');
      next.section.dataset.active = 'true';
      expandCity(next.city.id);
      if (!places.hidden) next.button.scrollIntoView?.({ block: 'nearest' });
    }
  }

  return {
    setOpen,
    toggle,
    sync,
    expandCity,
    get current() { return currentStation; }
  };
}
