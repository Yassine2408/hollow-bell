# Hollow Bell

A third-person 3D action RPG that runs in the browser. The game uses Three.js r128 from cdnjs. No build step is required.

**Play:** keep the project files together and open `index.html` with an internet connection. Alternatively, run `python -m http.server 8000` in the project directory and open http://localhost:8000.

## Controls
WASD move, mouse camera, left click light combo, right click heavy, Shift dodge, hold Space guard (tap just before a hit to parry), Q / R special and ultimate, E interact, Tab lock-on, Esc pause.

## Credits
- Characters and animations: **KayKit Adventurers** and **KayKit Skeletons** character packs by Kay Lousberg (https://kaylousberg.com), licensed **CC0**. Models are embedded in `models.js` (textures downsampled, unused animations removed).
- Three.js (MIT). World, effects, music and sound are generated in code.

## Project layout

- `engine.js` contains the existing Three.js loaders and effects helpers.
- `game.js` runs the world, animation, combat, quest state, controls, sound and saves.
- `direction.js` handles arena surfaces, camera placement, costumes and boss effects.
- `valley.js` builds the scenery, foliage, architecture and ambient motion.
- `craft.js` builds the district props, villagers, instruments, koi pond and blossom clusters. Static parts share geometry and instance batches.
- `style.css` contains the presentation overrides.

## Testing

From the repository root, install Python Playwright with `python -m pip install playwright`, run `python -m playwright install chromium`, then run `python tests/campaign.py`. Optional environment variables `BROWSER_BIN` and `THREE_JS` select a local browser executable and a local copy of Three.js r128.

The test drives a fresh browser profile with seeded randomness. It checks floor heights and attack indicators, then runs the Normal campaign through both shards, five patrols, three memories, the chest and the final bell. It advances simulation ticks without drawing every frame. Check performance, mouse capture, audio and visual quality separately in a real-time browser session.

## Places to revisit

Use E near Toma and Nao at the camp. Their dialogue changes after collecting a shard. Spin the prayer wheel south of the plaza for a direction hint. Once the Courtyard is clear, play the training drums on its northern side. The Graveyard lights change after the eastern shard is recovered. The pond is past the bamboo trail northwest of the Courtyard.

The final checks in `tests/scenery.js` run after victory inside the isolated test profile.

## Visual controls

Use **Detail** on the title or pause screen to select Low, Medium, High or Ultra. The selection persists in this browser. Low disables rain streaks. Higher presets extend ground cover distance and increase the shadow resolution up to 2048. **Graphics** independently toggles Cinematic post-processing.

The stance gauge tracks a locked enemy or boss. Gold indicates an unblockable windup. The small timing bar counts down to the attack animation, so account for projectile travel and distance.

The materials, vegetation buffers, weather and combat indicators live in `look.js`. The scenery tests also check detail switching, the weather transition, stance and guard/dodge cues.

## Exploring Vael

Follow amber lamps west to the training hall and turquoise lamps east to the willow. The two diamonds on the northern seal light up independently as you recover the western and eastern shards. The paved paths follow the terrain and the original combat routes. The new architecture, gate surroundings, market and stonework are defined in `world.js`.

## Environment checks

Run `python tests/environment.py` from the project root with Playwright and Chromium installed. Use the same optional `BROWSER_BIN` and `THREE_JS` overrides as the campaign test. Captures go to `views/` or the directory in `VIEW_DIR`. Pass view names for a smaller run, for example `python tests/environment.py fork path north`.

The script positions the camera at ten landmarks and captures the rendered canvas without the HTML HUD. It reports draw calls and triangles for each view and checks WebGL errors. These are still-frame comparisons. Use `tests/campaign.py` for actual progression, gate state, combat and interaction coverage.

## Ren's crescent techniques

Both skills are available immediately. Shadow Step (F, 15 Ki, 3 seconds) lunges up to six units and stabs. Use Tab to pick a target. The dash respects solid obstacles and does not grant invincibility.

Moonfall (X, 25 Ki, 6 seconds) cuts in a full circle. A successful Shadow Step, perfect dodge or parry gives a three-second gold charge. Start Moonfall during the charge for increased damage and stagger. Hitting at least one enemy with a charged sweep immediately refreshes Shadow Step and restores 15 Ki once, regardless of the number of enemies struck.

The campaign test runs the isolated combat checks in `tests/moon.js` after the scenery checks.

## Light and materials

Cinematic applies the scene grade in linear light before sRGB output. The grade shifts with the graveyard storm, corruption and dawn. Standard uses the Three.js tone mapper and keeps the same 3D foliage, paper lamps, woven hats, faceted pickups, terrain contact shading and rain response.

The meshes and material helpers are in `studio.js`. Petals share an instanced mesh. Static terrain contacts use one mask baked at startup, excluding moving residents and gates. Fog, firefly glows and light halos still use transparent effects.

To check the Standard renderer separately, set `GRAPHICS=standard` when running `tests/environment.py`. The default tests Cinematic and fails on an unexpected fallback.
