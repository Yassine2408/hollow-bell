# Hollow Bell • Unity practice court

This is a first Windows prototype. The Three.js campaign one directory up stays independent.
The Unity scene is generated on first use. The editor and game have yet to be tested in Unity.

## Open the project

1. Open the repository root in Codex Desktop on branch feature/unity-court.
2. Install Unity 6.0 LTS with Unity Hub. The project targets 6000.0.62f1 and URP 17.0.3.
3. With this project closed, run Unity/OpenCourt.cmd on Windows. For a custom install set UNITY_EDITOR to the full Unity.exe path. Alternatively add the Unity folder in Hub and select Hollow Bell → Create practice scene after importing packages.
4. Press Play in Practice. The character is constructed at runtime. Click to capture the mouse. The prototype uses Unity's classic input axes. Enable Input Manager or Both if the editor was configured for the new input system only.

WASD moves, mouse orbits, left click queues up to three strikes, Space guards, Shift dodges, Escape releases the cursor, and R resets the drill. The sentinel stays in place. Watch for the sweep and try guarding or dodging inside its reach.

## Pipeline

Court.blend is editable in Blender 4.3.2. The FBX and compressed character data are checked in, so neither Blender nor Python is needed to play. Tools/court.py rebuilds the courtyard from scratch and replaces Court.blend and the FBX. Save manual edits separately before regenerating.

From this directory, run python Tools/check.py for the offline rig checks. To regenerate Ren install Python Playwright and its Chromium browser, then run python Tools/capture.py. Set THREE_JS to a local Three.js r128 file for offline use and BROWSER_BIN for a custom Chromium executable. The exporter samples the adjacent game scripts and the original KayKit animations credited in the repository README. It preserves joint motion and the painted textures. Dynamic cloth vertex deformation and web-specific shaders are not transferred.

## Next verification in Codex

Open the project with the installed Unity editor, inspect Editor.log for compiler and import errors, and fix them before extending the slice. Verify a 24 × 32 metre court, Ren facing the gate, planted feet during idle, correct sword hand and visibility, and front, rear and side camera views. Check 10/11/13 combo damage, 18 unguarded, 2 guarded and 0 during the first 0.30 seconds of a dodge. Test restart and replay. Capture actual Game view evidence and measure draw calls before optimizing or migrating the village. Keep the browser campaign intact.
