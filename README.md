# Planet Alpha

An independent, explorable rebuild of the Alpha forest. It uses Three.js r170,
WebGL 2 and Vite. The world, textures and Sun Heart models are generated locally.
There are no requests to the previous project, game services or an asset CDN.
The winged explorer is a navigation aid. Ambient elves, insects and garden
animals have no dialogue, quests or AI.

## Run

Use Node 22.12 or newer and a WebGL 2 browser.

On Windows, double-click [start.bat](./start.bat). It installs dependencies if
needed and opens http://127.0.0.1:5174/ in your browser. If Planet Alpha is
already running there, it reuses that server. Otherwise, keep the launcher
window open and press Ctrl+C there to stop the server.

To start from a terminal instead:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. `npm test` runs the Node tests. `npm run build`
produces a static site in `dist`; serve it at the web root with `npm run preview`
or another HTTP server. Opening the HTML directly from disk is not supported.

## Explore

- Use the bottom-left menu to visit sixteen viewpoints. Travel resets the camera and enables flight.
- The north-up map above the menu shows the forest, village and creek. The red dot follows your position
  on the ground and in flight. Drag the map to move it. Click or tap to enlarge it in the centre;
  use **Local** / **World** to switch between nearby streets and the five hubs.
  Click a point on the enlarged map to show its world X/Z coordinates for two seconds.
  Hold the left mouse button and drag to pan. Scroll to zoom in or out at the pointer.
  Zoom all the way out to recenter the full world edge to edge. Panning stops at the world edges.
  After panning or zooming, the view stays put as you move. Switching presets resets the view.
  Use the top-right map icon or press Escape to restore its previous position.
- **Lightways** toggles the routes and stations over the existing map (off by default).
  Tap a station on the enlarged map to inspect it. Near a station, click the glowing ring,
  choose **Lightway**, or press F when prompted. Pick a direction and destination, then **Grab**.
  The ride follows the current automatically. F stops at the next station; Space or **Release**
  switches to free flight. Arrival restores walking. See the [Chinese transit design](zh/transportation.md).
- Purple **C** tubes run nonstop between hubs only. Choose the destination code:
  **C1** Dewdrop Village, **C2** Mushroom Village, **C3** Saguaro Village,
  **C4** Sky Lakes or **C5** Flower Fairy Valley. Yellow **L** lines connect major local landmarks; blue or
  green **V** loops serve individual neighbourhoods.
- In the southwest, explore Saguaro Village's cactus homes, sandstone arch and
  yucca gardens. In the southeast, walk the bridges between the three major
  Sky Lakes islands or take V4 to the three residential islands. The explorer
  matches the local yellow-green or aqua elves and returns to green in the forest.
- In the northeast, visit **Flower Fairy Valley** for seven rainbow glass prisms,
  pink and mint elves and an open petal market. There are no L or V lines here.
  Walk south from C5 to the Flower Market canopy. Press **F**, select a stop or
  **Full loop**, then **Board**. The crystal cart visits Peach Grove, Cherry Grove,
  Peony Court, Rose Garden and Hydrangea Garden. F requests the next stop;
  Space releases you into flight. Try the softly glowing tracks at night.
- Move with WASD, arrows or the touch stick. Hold Shift to run. Drag to orbit; scroll or pinch to zoom.
  Press **C** to reset the camera behind the hero, looking in their current direction. This also
  works while riding or seated and closes an enlarged map or inspection view.
- Space switches between walking and flying. Hold Q to rise or E to descend while flying. On touch screens use the vertical arrows.
- F or the contextual button operates nearby doors and fixtures. In Dewdrop Village,
  approach the centre house, press F to swing the doors out, then walk in with W.
  At the back, use F on the left to open or return a book, in the centre to
  toggle the pendant, or on the right to sit. F or Esc gets you back up.
- Cross the southwest bridge from Dewdrop Village or go south from the Mushroom
  Village arrival point. The travel menu also takes you directly to Dewdrop
  Square and Mooncap Square. Each has three homes and four public buildings:
  look for the book, council columns, fruit and flower signs above the doors.
- Travel to Windleaf · Starlight Hall. Press F by the central orrery to pause or
  resume it, by either entrance lamp to switch the hall lights, or by either side
  chair to sit and stargaze. While seated, drag to look around and scroll or
  pinch to zoom. F or Esc restores your previous standing view.
- Travel to Mushroom Village in the northwest hollow. Cross the spring bridge to
  enter the mushroom homes, press F by the giant Mother Mooncap to calm or awaken
  its drifting spores, or sit on the spring-bank mushroom stool.
- Use the top-right controls for day, dusk, night and graphics quality.
  Low renders directly; Medium adds bloom; High also enables shadows.
- Sound starts on the first click, tap or key press. In **Settings**, toggle or
  adjust **Map music** and **Nature & motion** independently. Both can play
  together, and the browser remembers your settings. Music crossfades between
  Dewdrop Village and its forest, Mushroom Village, Saguaro, Sky Lakes and
  Flower Fairy Valley using [local tracks](./asset/bgm).
  Listen for footsteps, wings, lightways, wind and night crickets. Approach a
  creek, waterfall or campfire to hear it get louder. Look for fires left of
  Fern Cottage in Thousand Leaves, between the library and Flower House in
  Mooncap Square, west of Saguaro Village's hub, northwest of the Sky Lakes
  hub and just across the entrance bridge in Flower Fairy Valley.

## Extend the world

[main.js](./main.js) binds the HUD. [GameEngine](./engine/GameEngine.js) owns
the render loop. The movement, lighting, collision and interaction managers
are independent of the region content. Coordinates are Y-up, angles are radians,
and one world unit is approximately a metre.

1. Register a dynamic import in [geography.js](./world/geography.js) at the
   cell containing the new region. Each cell is 40 units wide, centred at
   `(40 * i, 40 * j)` in X/Z. The key is `key(cell(x), cell(z))`.
   For an occupied cell, extend its existing builder instead of replacing it.
   Keep cross-cell height and creek functions in this shared module.
2. Export `build(batch)` from the new region. Use absolute world coordinates.
   Place structures and their colliders in the same batch; assign bridges to
   one owner only. See [heartwood.js](./regions/heartwood.js) for the village.
3. Use [architecture.js](./generators/architecture.js) to assemble buildings
   from dimensions. Each house has a hollow shell, walkable floor and outward
   swinging doors. Allow at least 2.4 units each for width and depth and 3 for
   height. The building origin is the foundation centre; the finished floor is
   0.16 above it. Yaw zero faces positive Z. Keep the swing and approach clear.
   Pass an array of interior component functions as the third argument to
   `house` for a custom interior, as in [the observatory](./regions/orchard.js).
   Assign a stable, unique `id` to each building. Optional `door` dimensions
   use world units, and `door.openAngle` uses degrees (90–120), unlike `yaw`.

```js
import { house } from '../generators/architecture.js';
import { ground } from '../world/geography.js';

export function build(batch) {
  const x = -42, z = 32;
  house(batch, {
    name: 'Moss Cottage', kind: 'cottage', x, y: ground(x, z), z,
    width: 5, depth: 4, height: 6, yaw: .4, tiers: 2, color: 0x3b9772
  });
}
```

Use `kind: 'drop'` or `'dome'` with `ribs` for glass structures, or `'mushroom'`
for spotted mushroom-cap homes. Use
`bridge(batch, { start, end, width, arch })` for a span between XYZ endpoints.
The planks, walking surface and continuous side rail colliders share a height
function. Leave both ends open and overlap the full walking width with the landings.

### Connect a settlement to the map

For a generated district, add a definition to `generateSettlements` in
[geography.js](./world/geography.js). The [settlement planner](./generators/settlement.js)
places the four default amenities and the requested housing groups around a
walkable plaza. Use `cluster` for neighbouring homes or `scatter` for seeded
mixed lots. The resulting recipes feed the map, travel menu and chunk builder
automatically. See the [configuration example](./zh/architecture.md#44-批量生成聚集地).

For streams, register X/Z polylines in [waterways.js](./world/waterways.js)
and reference the basin by `water` in one settlement. `fall` creates a source
waterfall at a stream's first point. Each crossing goes from a bank to another
bank or to `'plaza'` for a raised landing. See the `moon` and `petal` recipes.
Terrain, water sounds and map artwork use the same shoreline. Water planes
load automatically wherever the terrain drops below sea level.

For a hand-placed settlement, keep its arrival point, map label and building recipes
together in [geography.js](./world/geography.js), like `village`. For example:

```js
export const mossGrove = {
  name: 'Moss Grove', at: [80, ground(80, 6), 6], pitch: .14,
  map: { label: 'Moss Grove' },
  buildings: [
    { name: 'Moss Cottage', kind: 'cottage', x: 80, y: ground(80, 0), z: 0,
      width: 5, depth: 4, height: 6, color: 0x3b9772 }
  ]
};
```

Add `mossGrove` to `sites` and register its region under `'2,0'`. In the
region's `build(batch)`, import the settlement and run
`for (const recipe of mossGrove.buildings) house(batch, recipe);`.
Check that the arrival point is clear, reserve space in the vegetation
generator, and add foundations where the terrain slopes.

The travel menu reads `sites`. [Minimap](./engine/Minimap.js) draws buildings
for sites with `map`, even before their 3D regions load. Labels default to the
arrival X/Z; set `map.anchor: [x, z]` to offset a label, or `map.expandedOnly`
to reduce clutter. The enlarged view fits registered labels. The terrain
art uses `bank` and `path`; tree symbols and bridge illustrations are
schematic. The red dot uses the explorer's X/Z, not the camera or altitude.
Static map art is built at startup, not from live scene edits.

### Streaming and ownership

[ChunkManager](./engine/ChunkManager.js) keeps nine detailed cells around the
explorer and sixteen cheaper terrain/tree cells around those. Crossing a cell
boundary replaces detail levels and retires unneeded batches. Region modules
load for detailed cells only. The 720 × 480 world spans X = -360 to 360 and
Z = -120 to 360. `bounds` in [land.js](./world/land.js) controls movement and map coverage;
`FLIGHT_CEILING` controls altitude. Raising the ceiling does not create sky
content. Use `deck(batch, x, y, z, radius, true)` for a floating platform,
then place buildings at its floor height. The current streamer groups all
heights in one X/Z cell; the map does not yet separate altitude layers.

[AssetManager](./engine/AssetManager.js) owns shared geometry and materials.
[InstanceManager](./engine/InstanceManager.js) groups static parts by geometry
and material per cell. Put per-frame effects in `batch.animations`, local
cleanup in `batch.releases`, surfaces and obstacles in `batch.shapes`, and
proximity actions in `batch.actions`. Interactions use the nearest 3D position
within its radius. Supply `trigger()` for an instant action or `eye` and
`target` for a fixed inspection camera.

[Building](./engine/Building.js) mounts [components](./components/) by player
distance, including altitude. Interiors load within 10 units and unload past
13. Detailed exteriors load within 30 and switch to a non-interactive outline
past 34. Leaving a detailed chunk releases the entire building. Door, light, book
and orrery states survive these transitions in memory until the page reloads.

[Sun Garden](./regions/sun.js) demonstrates lazy GLB loading. The low-detail
Sun Heart loads first. The detailed version loads within 16 units of the camera
and is released beyond 22.4 units. Rebuild both original binaries with
`node scripts/sun-heart.js` after editing [the model source](./scripts/sun-heart.js).
