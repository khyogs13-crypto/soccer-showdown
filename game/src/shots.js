// Soccer Showdown — screenshot staging. `?shot=start|play|goal|end&seed=N`
// arranges a fixed, readable scene for each shot, so the screenshots the
// entry ships are real renders of the game's own code, staged deterministically.

import { PITCH, MATCH } from './config.js';
import { makeRng, range, hashString } from './rng.js';
import { centreBall } from './physics.js';

function scatterPlayers(game, rng) {
  const { players } = game;
  for (const p of players) {
    // Jitter each player around a midfield-biased spot, keeping both teams
    // spread across the pitch the way a real match looks.
    const spreadX = range(rng, -140, 140);
    const spreadY = range(rng, -120, 120);
    p.x = Math.max(PITCH.left + 30, Math.min(PITCH.right - 30, p.anchorX * 0.75 + 320 + spreadX));
    p.y = Math.max(PITCH.top + 30, Math.min(PITCH.bottom - 30, p.anchorY + spreadY));
    p.vx = range(rng, -40, 40);
    p.vy = range(rng, -30, 30);
  }
}

export function applyShot(game, shot, seedText) {
  const rng = makeRng(hashString(seedText || 'soccer-showdown'));
  const { state, ball, players } = game;

  if (shot === 'start') {
    state.phase = 'title';
    state.timeLeft = MATCH.seconds;
    state.score = { home: 0, away: 0 };
    centreBall(ball);
    for (const p of players) {
      p.x = p.anchorX;
      p.y = p.anchorY;
      p.vx = 0;
      p.vy = 0;
    }
    return;
  }

  if (shot === 'play') {
    state.phase = 'play';
    state.timeLeft = 72; // 1:12 left — deep into the match
    state.score = { home: 1, away: 0 };
    state.halfLabel = '2nd half — Comets lead';
    scatterPlayers(game, rng);
    // The ball is at the feet of a Comet midfielder, mid-attack.
    const carrier = players.find((p) => p.team.id === 'home' && p.role === 'MF');
    ball.owner = carrier;
    ball.x = carrier.x + 16;
    ball.y = carrier.y + 6;
    ball.vx = 0;
    ball.vy = 0;
    return;
  }

  if (shot === 'goal') {
    state.phase = 'goal';
    state.goalTimer = 2.2;
    state.timeLeft = 48;
    state.score = { home: 2, away: 1 };
    state.lastScorer = 'Crimson Comets';
    state.halfLabel = '2nd half — Comets lead';
    scatterPlayers(game, rng);
    // The ball is in the back of the Arrows' net.
    ball.owner = null;
    ball.x = PITCH.right + 14;
    ball.y = (PITCH.top + PITCH.bottom) / 2 + 12;
    ball.vx = 0;
    ball.vy = 0;
    for (const dot of game.crowd) dot.excitement = 1;
    return;
  }

  if (shot === 'end') {
    state.phase = 'fulltime';
    state.timeLeft = 0;
    state.score = { home: 3, away: 2 };
    state.halfLabel = 'Full time';
    scatterPlayers(game, rng);
    centreBall(ball);
    for (const dot of game.crowd) dot.excitement = 0.4;
  }
}
