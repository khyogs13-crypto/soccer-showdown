// Soccer Showdown — entry point: the match state machine, the game loop,
// kickoff and goal handling, and the player's shoot / pass actions.

import { VIEW, PITCH, MATCH, BALL, TEAMS } from './config.js';
import { makeRng, hashString } from './rng.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { makeBall, centreBall, updateBall, tryTakeControl, tryTackle, kickBall, aimAtGoal } from './physics.js';
import { makePlayers, pickControlled, updateAI, updateControlled } from './ai.js';
import { makeCrowd, render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Fit the 1280x720 view into the window, letterboxed, keeping the game's
// own coordinates stable for input and screenshots.
function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function toGameCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}

const sound = new SoundEngine();
const input = new Input(canvas, toGameCoords);

const game = {
  time: 0,
  state: {
    phase: 'title', // title | countdown | play | goal | paused | fulltime
    home: TEAMS[0],
    away: TEAMS[1],
    score: { home: 0, away: 0 },
    timeLeft: MATCH.seconds,
    countdown: MATCH.countdownSeconds,
    countdownTimer: 0,
    goalTimer: 0,
    lastScorer: '',
    halfLabel: '1st half',
    controlled: null,
  },
  players: makePlayers(),
  ball: makeBall(),
  crowd: makeCrowd(makeRng(hashString('soccer-showdown-crowd'))),
};

// Exposed for automated play-testing (and nothing else): the harness reads
// phase, score and clock, and can drive the match.
window.__game = game;

function resetPositions(kickoffTeamId, graceSeconds = 1.0) {
  for (const p of game.players) {
    p.x = p.anchorX;
    p.y = p.anchorY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
    p.dive = 0;
  }
  centreBall(game.ball);
  // A short grace after kickoff: the taker cannot be tackled at once.
  game.ball.noTackleUntil = game.time + graceSeconds;
  // The conceding team kicks off: their forward takes the ball.
  const kickoffTeam = game.players.find(
    (p) => p.team.id === kickoffTeamId && p.role === 'FW',
  );
  if (kickoffTeam) {
    game.ball.owner = kickoffTeam;
    game.ball.x = kickoffTeam.x + (kickoffTeam.team.attacksRight ? 16 : -16);
    game.ball.y = kickoffTeam.y + 6;
  }
}

function startMatch() {
  game.state.score = { home: 0, away: 0 };
  game.state.timeLeft = MATCH.seconds;
  game.state.halfLabel = '1st half';
  resetPositions('home', MATCH.countdownSeconds + 1.0);
  game.state.phase = 'countdown';
  game.state.countdown = MATCH.countdownSeconds;
  game.state.countdownTimer = 0;
  sound.ensure();
  sound.startCrowd();
  announce('Match started. Crimson Comets versus Azure Arrows.');
}

function onGoal(scoringTeamId) {
  const scorer = scoringTeamId === 'home' ? game.state.home : game.state.away;
  game.state.score[scoringTeamId === 'home' ? 'home' : 'away'] += 1;
  game.state.lastScorer = scorer.name;
  game.state.phase = 'goal';
  game.state.goalTimer = MATCH.goalCelebrationSeconds;
  game.ball.vx = 0; // the ball stays in the net for the celebration
  game.ball.vy = 0;
  for (const dot of game.crowd) dot.excitement = 1;
  sound.cheer();
  sound.whistle(1);
  announce(`Goal! ${scorer.name} score. ${game.state.score.home} - ${game.state.score.away}.`);
}

function endMatch() {
  game.state.phase = 'fulltime';
  game.state.timeLeft = 0;
  game.state.halfLabel = 'Full time';
  sound.whistle(2);
  const { home, away } = game.state.score;
  announce(
    home > away
      ? `Full time. Crimson Comets win ${home} to ${away}.`
      : away > home
        ? `Full time. Azure Arrows win ${away} to ${home}.`
        : `Full time. A ${home} all draw.`,
  );
}

function announce(text) {
  statusEl.textContent = text;
}

// The player's actions: Space shoots at goal, X or a click passes.
function playerShoot() {
  const p = game.state.controlled;
  const ball = game.ball;
  if (!p || ball.owner !== p) return;
  if (p.kickCooldownUntil > game.time) return;
  const aim = aimAtGoal(p, 0.5);
  kickBall(ball, p, aim.x, aim.y, BALL.shootSpeed);
  sound.kick(1);
}

function playerPass(targetX, targetY) {
  const p = game.state.controlled;
  const ball = game.ball;
  if (!p || ball.owner !== p) return;
  if (p.kickCooldownUntil > game.time) return;
  let tx = targetX;
  let ty = targetY;
  if (tx === undefined) {
    // X key: pass to the most open teammate.
    const mates = game.players.filter((q) => q.team === p.team && q !== p && q.role !== 'GK');
    let best = mates[0];
    let bestScore = -Infinity;
    for (const m of mates) {
      let nearestFoe = Infinity;
      for (const q of game.players) {
        if (q.team === p.team) continue;
        nearestFoe = Math.min(nearestFoe, Math.hypot(q.x - m.x, q.y - m.y));
      }
      const advance = p.team.attacksRight ? m.x - p.x : p.x - m.x;
      const score = nearestFoe + advance * 0.8;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (!best) return;
    tx = best.x;
    ty = best.y;
  }
  kickBall(ball, p, tx, ty, BALL.passSpeed);
  sound.kick(0.6);
}

function handleInput() {
  const phase = game.state.phase;
  if (input.wasPressed('Enter') || input.mouse.clicked) {
    sound.ensure();
    if (phase === 'title') {
      startMatch();
    } else if (phase === 'paused') {
      game.state.phase = 'play';
    } else if (phase === 'fulltime') {
      startMatch();
    }
  }
  if (input.wasPressed('p') || input.wasPressed('Escape')) {
    if (phase === 'play') game.state.phase = 'paused';
    else if (phase === 'paused') game.state.phase = 'play';
  }
  if (input.wasPressed('r')) {
    if (phase === 'play' || phase === 'paused' || phase === 'fulltime' || phase === 'goal') {
      startMatch();
    }
  }
  if (input.wasPressed('m')) {
    sound.ensure();
    sound.setMuted(!sound.muted);
  }
  if (phase === 'play') {
    if (input.wasPressed(' ')) playerShoot();
    if (input.wasPressed('x')) playerPass();
    if (input.mouse.clicked) playerPass(input.mouse.x, input.mouse.y);
  }
}

function update(dt) {
  const state = game.state;
  game.time += dt;

  if (state.phase === 'countdown') {
    state.countdownTimer += dt;
    const shown = MATCH.countdownSeconds - Math.floor(state.countdownTimer);
    state.countdown = Math.max(1, shown);
    if (state.countdownTimer >= MATCH.countdownSeconds) {
      state.phase = 'play';
      sound.whistle(1);
    }
    return;
  }

  if (state.phase !== 'play' && state.phase !== 'goal') return;

  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    state.timeLeft -= dt; // the clock runs through celebrations
    if (state.timeLeft <= 0) {
      endMatch();
      return;
    }
    // Let the ball settle in the net, then kick off again.
    updateBall(game.ball, dt);
    if (state.goalTimer <= 0) {
      const conceded = state.lastScorer === state.home.name ? 'away' : 'home';
      resetPositions(conceded, 1.0);
      state.phase = 'play';
      for (const dot of game.crowd) dot.excitement = 0;
    }
    return;
  }

  // Play: the clock runs, and the match can end.
  state.timeLeft -= dt;
  if (state.timeLeft <= 60 && state.halfLabel === '1st half') {
    state.halfLabel = '2nd half';
  }
  if (state.timeLeft <= 0) {
    endMatch();
    return;
  }

  input.poll();
  state.controlled = pickControlled(game.players, game.ball);
  for (const p of game.players) p.controlled = p === state.controlled;

  if (state.controlled) updateControlled(state.controlled, input, dt);
  updateAI(game.players, game.ball, dt, game.time, sound);

  // Loose-ball pickups and tackles for the human's player too.
  for (const p of game.players) {
    if (p.controlled) {
      tryTakeControl(game.ball, p, game.time);
      tryTackle(game.ball, p, game.time);
    }
  }

  const goal = updateBall(game.ball, dt);
  if (goal) onGoal(goal);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleInput();
  update(dt);
  render(ctx, game);
  input.consumePressed();
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=start|play|goal|end&seed=N freezes a scene
// instead of starting at the title screen.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot, params.get('seed') || '1');
  game.state.controlled = pickControlled(game.players, game.ball);
  for (const p of game.players) p.controlled = p === game.state.controlled;
  render(ctx, game);
} else {
  requestAnimationFrame(frame);
}
