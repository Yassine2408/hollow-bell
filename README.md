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
- `style.css` contains the presentation overrides.

## Testing

From the repository root, install Python Playwright with `python -m pip install playwright`, run `python -m playwright install chromium`, then run `python tests/campaign.py`. Optional environment variables `BROWSER_BIN` and `THREE_JS` select a local browser executable and a local copy of Three.js r128.

The test drives a fresh browser profile with seeded randomness. It checks floor heights and attack indicators, then runs the Normal campaign through both shards, five patrols, three memories, the chest and the final bell. It advances simulation ticks without drawing every frame. Check performance, mouse capture, audio and visual quality separately in a real-time browser session.
