# bramblewick-post-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/naufalumer/bramblewick-post-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/naufalumer/bramblewick-post-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Bramblewick Post is a complete 3D maze game for the desktop browser. Pip, a round toy hedgehog postman in a red cap, has to deliver his letters through ten hedge gardens that grew into mazes overnight.

Every garden is a seeded maze you can see from an orbit camera that swings to all sides. Collect every letter, fetch brass keys to open locked garden gates, splash through puddles that slow your paws, avoid thorn patches that cost time, and dodge patrolling beetles that bump you back to the burrow. A snail, a mole and an owl keep you company along the way. The map in the corner fills in only where you have walked, every run is timed and step-counted, and score bonuses reward fast, tidy rounds. Six garden themes carry the campaign from dawn lanes through frost and firefly nights to the final round, with a windmill, lanterns, mushrooms and flower beds dressing every lane.

All art is built in code as rounded toy models, and all sound is synthesised live with WebAudio: a music-box melody, wind and birdsong ambience, and soft round effects for steps, splashes, letters, keys, gates and deliveries. No network requests, no build step.

## Controls

- WASD or arrow keys: walk the maze (relative to the camera)
- Drag with the mouse, or Q and E: orbit the camera
- Scroll: zoom
- M: music on or off
- R: restart the level

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

To build the entry dossier the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=bye4mn13&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
