import { Raycaster, Sphere } from 'three';
import { GameEngine } from './engine/GameEngine.js';
import { bindAudio } from './engine/AudioManager.js';
import { createMinimap } from './engine/Minimap.js';
import { MobileEngine } from './engine/mobile.js';
import { sites } from './world/geography.js';
import { departures } from './world/lightways.js';

const $ = id => document.getElementById(id);
const loading = $('loading');

function showError(error) {
  console.error(error);
  loading.textContent = `Unable to render Planet Alpha: ${error.message}`;
  loading.hidden = false;
}

async function boot() {
  const engine = new GameEngine($('world'));
  const { movement, interactions, lighting } = engine;
  const places = $('places'), action = $('action'), quality = $('quality');
  let mobile;
  const focus = () => {
    if (!mobile?.active) $('world').focus({ preventScroll: true });
  };
  const stationDialog = $('station');
  stationDialog.onclose = focus;
  stationDialog.onkeydown = e => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    stationDialog.close();
  };
  function showStation(station, restoreMap) {
    const nearby = movement.nearbyStation();
    const choices = departures(station);
    $('station-name').textContent = station.code ? `${station.code} · ${station.name}` : station.name;
    const list = $('departures');
    list.replaceChildren();
    const cart = station.kind === 'cart';
    const hint = cart
      ? mobile?.active
        ? 'Choose a garden or take the full loop. Tap Stop next to get off at the next stop.'
        : 'Choose a garden or take the full loop. Press F to get off at the next stop.'
      : station.code === 'C5' ? 'For the Crystal Flower Cart, walk south to the flower canopy by the market.'
        : 'Choose a direction and stop. Take the light to depart.';
    $('station-info').textContent = nearby === station ? hint
      : `Board at the ${cart ? 'flower canopy' : 'glowing ring'} · ${Math.round(movement.position.distanceTo(station.position))} m away`;
    for (const choice of choices) {
      const { route, legs } = choice;
      const section = document.createElement('section');
      section.style.setProperty('--route', route.color);
      const direction = route.loop ? `via ${legs[0].to.name}` : `to ${legs.at(-1).to.name}`;
      section.textContent = cart ? route.name : route.trunk ? `${route.id} · Direct to ${route.name}` : `${route.id} · ${route.name} · ${direction}`;
      if (nearby === station) {
        const row = document.createElement('div'), select = document.createElement('select');
        row.className = 'row';
        select.setAttribute('aria-label', section.textContent);
        for (const leg of legs) select.add(new Option(leg.to === station ? `Full loop · ${station.name}` : leg.to.name));
        const take = document.createElement('button');
        take.textContent = cart ? 'Board' : 'Take';
        take.onclick = () => {
          if (!movement.board(choice, select.selectedIndex)) {
            $('station-info').textContent = `Move closer to the ${cart ? 'flower stop' : 'ring'} with a clear path to board.`;
            return;
          }
          stationDialog.close();
          restoreMap?.();
        };
        if (route.trunk) {
          section.classList.add('direct');
          section.append(take);
        } else {
          row.append(select, take);
          section.append(row);
        }
      }
      list.append(section);
    }
    movement.keys.clear();
    mobile?.resetControls();
    stationDialog.showModal();
  }
  const travelTo = site => {
    menu(false);
    engine.travel(site).catch(showError);
    focus();
  };
  const updateMap = createMinimap($('minimap'), focus, showStation, travelTo, () => movement.faceNorth());
  const board = $('board');
  const stop = $('stop');
  const lie = $('lie');
  const toggleLie = () => {
    if (interactions.focused?.recline) interactions.focused = null;
    else movement.recline();
    focus();
  };
  lie.onclick = toggleLie;
  const openBoard = () => {
    const station = movement.nearbyStation();
    if (station) showStation(station);
  };
  const stopNext = () => {
    if (movement.ride) movement.ride.legs.length = 1;
    focus();
  };
  board.onclick = openBoard;
  stop.onclick = stopNext;
  const fixture = station => {
    if (station && station.position.distanceTo(movement.position) < 1.1) return null;
    return interactions.nearest(movement.position);
  };
  const activate = () => {
    if (movement.ride) return stopNext();
    const station = movement.nearbyStation();
    if (station && !fixture(station)) return openBoard();
    interactions.activate(movement.position);
    focus();
  };
  const toggle = () => {
    if (interactions.focused?.seat) return;
    if (movement.ride) movement.ride = null;
    else movement.flying = !movement.flying;
    focus();
  };
  function menu(open) {
    places.hidden = !open;
    $('travel').setAttribute('aria-expanded', String(open));
  }
  for (const site of sites) {
    const button = document.createElement('button');
    button.textContent = site.name;
    button.onclick = () => travelTo(site);
    places.append(button);
  }
  $('travel').onclick = () => menu(places.hidden);
  const canvas = $('world');
  let tap;
  canvas.addEventListener('pointerdown', e => {
    menu(false);
    tap = e.isPrimary && e.button === 0 ? e : null;
  });
  canvas.addEventListener('pointermove', e => {
    if (tap && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) > 5) tap = null;
  });
  canvas.addEventListener('pointerup', e => {
    if (tap?.pointerId !== e.pointerId) return;
    tap = null;
    const station = movement.nearbyStation();
    if (!station || station.kind === 'cart') return;
    const ray = new Raycaster();
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, engine.camera);
    if (ray.ray.intersectsSphere(new Sphere(station.halo, 1))) showStation(station);
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
  $('settings').onclick = () => {
    menu(false);
    movement.keys.clear();
    mobile?.resetControls();
    $('options').showModal();
  };
  $('options').onclose = focus;
  mobile = new MobileEngine({
    movement,
    interactions,
    stick: $('stick'),
    vertical: $('vertical'),
    action,
    board,
    stop,
    lie,
    onAction: activate,
    onBoard: openBoard,
    onStop: stopNext,
    onLie: toggleLie
  });
  const loadDefaults = mobile.loadDefaults;
  if (loadDefaults) quality.value = loadDefaults.quality;
  const updateAudio = bindAudio(engine, loadDefaults
    ? { musicPreset: loadDefaults.musicVolume, naturePreset: loadDefaults.natureVolume }
    : undefined);
  engine.quality = quality.value;
  quality.onchange = () => {
    engine.quality = quality.value;
    engine.resize();
  };
  const syncLightButtons = () => {
    for (const el of $('light').children) {
      el.setAttribute('aria-pressed', String(el.dataset.mode === lighting.mode));
    }
  };
  syncLightButtons();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && lighting.syncLocalTime()) syncLightButtons();
  });
  for (const button of $('light').children) {
    button.onclick = () => {
      lighting.setMode(button.dataset.mode);
      syncLightButtons();
      focus();
    };
  }
  movement.bind($('world'), activate, toggle, toggleLie);
  $('motion').onclick = toggle;
  action.onclick = activate;
  await engine.travel(sites[0]);
  loading.textContent = 'Lighting the canopy…';
  let current, prompt, flying, seated, riding, boarding, trip, reclining, lightMode = lighting.mode;
  await engine.start(() => {
    mobile.update();
    if (lighting.mode !== lightMode) {
      lightMode = lighting.mode;
      syncLightButtons();
    }
    const pos = movement.position;
    const ride = movement.ride;
    updateAudio();
    updateMap(interactions.focused?.seat ?? pos, ride, movement.headingYaw());
    const distance = ({ at }) => Math.hypot(pos.x - at[0], pos.y - at[1], pos.z - at[2]);
    const site = sites.reduce((a, b) => distance(a) < distance(b) ? a : b);
    if (site !== current) {
      current = site;
      $('place').textContent = site.name;
      sites.forEach((s, i) => places.children[i].setAttribute('aria-current', String(s === site)));
    }
    const sitting = Boolean(interactions.focused?.seat);
    const showRidePrompt = mobile.shouldShowRidePrompt(ride);
    if (movement.flying !== flying || sitting !== seated || riding !== ride) {
      flying = movement.flying;
      seated = sitting;
      riding = ride;
      $('riding').dataset.cart = String(Boolean(ride?.route.cart));
      $('riding').hidden = !showRidePrompt;
      $('tips').querySelector('kbd').textContent = ride || seated ? 'F' : 'WASD';
      $('move-hint').textContent = ride ? 'Stop next' : seated ? 'Stand up' : 'Move';
      $('motion').querySelector('span').textContent = ride ? 'Release' : flying ? 'Flying' : 'Walking';
      $('motion').title = ride ? 'Release into flight (Space)' : 'Toggle flight (Space)';
      $('motion').disabled = seated;
    } else if ($('riding').hidden === showRidePrompt) {
      $('riding').hidden = !showRidePrompt;
    }
    if (ride) {
      const next = ride.legs[0].to, end = ride.legs.at(-1).to;
      const text = `${ride.route.id} · Next: ${next.name}${next === end ? '' : ` → ${end.name}`}`;
      if (text !== trip) {
        trip = text;
        $('trip').textContent = text;
        stop.hidden = next === end;
      }
    }
    const station = movement.nearbyStation();
    const label = ride ? null : interactions.focused
      ? interactions.focused.returnLabel ?? 'Return to exploration'
      : fixture(station)?.label;
    const service = station?.kind === 'cart' ? 'Flower Cart' : 'Lightway';
    const departure = station ? mobile.formatBoardPrompt(service, station.name, Boolean(label)) : null;
    if (boarding !== departure) {
      boarding = departure;
      board.hidden = !boarding;
      board.textContent = boarding ?? '';
    }
    const actionText = mobile.formatActionPrompt(label);
    if (actionText !== prompt) {
      prompt = actionText;
      action.hidden = !actionText;
      action.textContent = actionText;
    }
    const lieText = movement.canRecline() ? mobile.formatLiePrompt() : null;
    if (lieText !== reclining) {
      reclining = lieText;
      lie.hidden = !lieText;
      lie.textContent = lieText ?? '';
    }
    loading.hidden = true;
  });
}

window.addEventListener('unhandledrejection', event => showError(event.reason));
boot().catch(showError);
