# Screenshot QC log

Vision check per screenshot (Kimi and GLM legs returned provider 503, so the
OpenRouter free vision fallback judged each frame):

- 1-start.jpg: PASS. Polished colourful 3D toy maze, readable HUD, maze visible behind the menu, no broken geometry or blank areas.
- 2-play.jpg: PASS. Polished colourful 3D maze, readable HUD with level info, map and controls, no broken geometry or blank areas.
- 3-end.jpg: PASS. Polished colourful 3D toy maze, readable stats, map and controls, intact geometry, no blank areas.
- 4-night.jpg: PASS. Polished colourful 3D toy maze style, clear HUD, visible maze structure, intact geometry, no blank areas.

Browser play-test (headless Chromium, SwiftShader): 0 console errors.
Headless autopilot: 60 pass, 0 fail across 6 seeds and all 10 levels.
Dossier: main.ts exit 0, byte-identical across two runs.
