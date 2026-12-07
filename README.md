[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/khyogs13-crypto/soccer-showdown/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/khyogs13-crypto/soccer-showdown/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Soccer Showdown — a fast 5v5 arcade soccer game that plays offline in a desktop browser. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network requests, everything loads from `game/`.

## How to play

You are the Crimson Comets (red), against the Azure Arrows (blue), in a 2-minute 5v5 match.

- **Move:** WASD or arrow keys — the yellow ring marks your player
- **Sprint:** Shift (drains stamina, shown bottom-left)
- **Shoot:** Space — aim at the far corner
- **Pass:** click anywhere on the pitch, or press X for the most open teammate
- **Pause:** P · **Mute:** M · **Restart:** R

The AI chases, presses, passes and shoots; goalkeepers dive at close shots. Score, celebrate, and hear the whistle at full time.

## Shots

`screenshots/` holds real renders of the game. The game also stages them itself: open `?shot=start`, `?shot=play`, `?shot=goal` or `?shot=end` (with `&seed=N`) for the title, mid-match, goal and full-time scenes.

<sub>Entered on [make.fun](https://make.fun/?ref=kn9de2q1&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
