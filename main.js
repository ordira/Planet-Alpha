import { Raycaster, Sphere, Vector3 } from 'three';
import { GameEngine } from './engine/GameEngine.js';
import { bindAudio } from './engine/AudioManager.js';
import { createMinimap } from './engine/Minimap.js';
import { createPlacesMenu } from './engine/PlacesMenu.js';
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
  const sit = $('sit');
  const toggleLie = () => {
    if (interactions.focused?.recline) interactions.focused = null;
    else movement.recline();
    focus();
  };
  const toggleSit = () => {
    if (interactions.focused?.spotSit) movement.standUp();
    else movement.sit();
    focus();
  };
  lie.onclick = toggleLie;
  sit.onclick = toggleSit;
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
    if (interactions.focused?.spotSit) {
      movement.standUp();
      focus();
      return;
    }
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
  const placesMenu = createPlacesMenu({
    places,
    travel: $('travel'),
    placeLabel: $('place'),
    onSelect: (_station, target) => travelTo(target)
  });
  function menu(open) {
    placesMenu.setOpen(open);
  }
  $('travel').onclick = () => placesMenu.toggle();
  const canvas = $('world');
  const elfChat = $('elf-chat');
  const elfName = $('elf-name');
  const elfLine = $('elf-line');
  let elfChatTimer = null;
  if (elfChat) {
    elfChat.onclick = () => {
      elfChat.hidden = true;
      clearTimeout(elfChatTimer);
    };
  }
  const elfProbe = new Vector3();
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
    const ray = new Raycaster();
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, engine.camera);
    const station = movement.nearbyStation();
    if (station && station.kind !== 'cart' && ray.ray.intersectsSphere(new Sphere(station.halo, 1))) {
      showStation(station);
      return;
    }
    let hitKind = null, hitTarget = null, bestDist = Infinity;
    for (const chunk of engine.chunks.loaded.values()) {
      for (const elf of chunk.elves) {
        if (!elf.visible) continue;
        elf.getWorldPosition(elfProbe);
        if (!ray.ray.intersectsSphere(new Sphere(elfProbe, .95))) continue;
        const dist = engine.camera.position.distanceTo(elfProbe);
        if (dist < bestDist) {
          bestDist = dist;
          hitKind = 'elf';
          hitTarget = elf;
        }
      }
      for (const animal of chunk.animals) {
        if (!animal.visible) continue;
        animal.getWorldPosition(elfProbe);
        const info = animal.userData.animal;
        const size = info?.size ?? 1;
        elfProbe.y += info?.hitOffset ?? .42 * size;
        if (!ray.ray.intersectsSphere(new Sphere(elfProbe, info?.hitRadius ?? .72 * size))) continue;
        const dist = engine.camera.position.distanceTo(elfProbe);
        if (dist < bestDist && dist < 38) {
          bestDist = dist;
          hitKind = 'animal';
          hitTarget = animal;
        }
      }
    }
    if (hitKind === 'elf' && hitTarget?.userData.elf) {
      const { id, name, text } = hitTarget.userData.elf;
      hitTarget.userData.talkUntil = engine.assets.time.value + 4;
      if (elfChat && elfName && elfLine) {
        elfName.textContent = name;
        elfLine.textContent = text;
        elfChat.hidden = false;
        clearTimeout(elfChatTimer);
        elfChatTimer = setTimeout(() => { elfChat.hidden = true; }, 4500);
      }
      updateAudio.speakElf?.(id);
    } else if (hitKind === 'animal' && hitTarget?.userData.animal) {
      const now = engine.assets.time.value;
      hitTarget.userData.reactStart = now;
      hitTarget.userData.reactUntil = now + 1.8;
      updateAudio.playAnimalSound?.(hitTarget.userData.animal.kind);
    }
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
    sit,
    onAction: activate,
    onBoard: openBoard,
    onStop: stopNext,
    onLie: toggleLie,
    onSit: toggleSit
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
  movement.bind($('world'), activate, toggle, toggleLie, toggleSit);
  $('motion').onclick = toggle;
  action.onclick = activate;
  await engine.travel(sites[0]);
  loading.textContent = 'Lighting the canopy…';
  let prompt, flying, seated, spotWasSeated, riding, boarding, trip, reclining, sittingPrompt, lightMode = lighting.mode;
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
    placesMenu.sync(pos, ride);
    const sitting = Boolean(interactions.focused?.seat);
    const spotSeated = Boolean(interactions.focused?.spotSit);
    const ridePrompt = mobile.ridePromptState(ride);
    if (movement.flying !== flying || sitting !== seated || spotSeated !== spotWasSeated || riding !== ride) {
      flying = movement.flying;
      seated = sitting;
      spotWasSeated = spotSeated;
      riding = ride;
      $('riding').dataset.cart = String(Boolean(ride?.route.cart));
      $('riding').dataset.compact = String(ridePrompt.compact);
      $('tips').querySelector('kbd').textContent = ride ? 'F' : spotSeated ? 'X' : seated ? 'F' : 'WASD';
      $('move-hint').textContent = ride ? 'Stop next' : seated ? 'Stand up' : 'Move';
      $('motion').querySelector('span').textContent = ride ? 'Release' : flying ? 'Flying' : 'Walking';
      $('motion').title = ride ? 'Release into flight (Space)' : 'Toggle flight (Space)';
      $('motion').disabled = seated;
    }
    if ($('riding').hidden === ridePrompt.visible) $('riding').hidden = !ridePrompt.visible;
    if ($('trip').hidden === ridePrompt.showTrip) $('trip').hidden = !ridePrompt.showTrip;
    if (stop.hidden === ridePrompt.showStop) stop.hidden = !ridePrompt.showStop;
    if (ridePrompt.text !== trip) {
      trip = ridePrompt.text;
      $('trip').textContent = trip;
    }
    const station = movement.nearbyStation();
    const nearFixture = fixture(station);
    const label = ride || spotSeated ? null : interactions.focused
      ? interactions.focused.returnLabel ?? 'Return to exploration'
      : nearFixture?.label;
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
    const sitText = spotSeated
      ? mobile.formatSitPrompt(true)
      : (!nearFixture?.seat && movement.canSit())
        ? mobile.formatSitPrompt(false)
        : null;
    if (sitText !== sittingPrompt) {
      sittingPrompt = sitText;
      sit.hidden = !sitText;
      sit.textContent = sitText ?? '';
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
