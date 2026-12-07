// Soccer Showdown — ball physics: friction, wall and post bounces, goal
// detection, dribbling, passing, shooting and tackling. No player logic
// lives here, only the ball and what touches it.

import { PITCH, BALL } from './config.js';

export function makeBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    vx: 0,
    vy: 0,
    owner: null, // the player currently dribbling, or null for a loose ball
    lastTouch: null,
    spin: 0, // visual rotation for the renderer's pentagon dots
    noTackleUntil: 0, // kickoff grace: nobody may tackle before this time
  };
}

export function centreBall(ball) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.lastTouch = null;
}

function postPositions() {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  return [
    { x: PITCH.left, y: cy - PITCH.goalHalf },
    { x: PITCH.left, y: cy + PITCH.goalHalf },
    { x: PITCH.right, y: cy - PITCH.goalHalf },
    { x: PITCH.right, y: cy + PITCH.goalHalf },
  ];
}

// Move the ball one frame. Returns 'home' | 'away' | null when a goal is scored.
export function updateBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides just ahead of its owner's feet.
    const p = ball.owner;
    const mx = p.vx;
    const my = p.vy;
    const speed = Math.hypot(mx, my);
    if (speed > 20) {
      const nx = mx / speed;
      const ny = my / speed;
      ball.x = p.x + nx * (BALL.dribbleSpeed * 0.09);
      ball.y = p.y + ny * (BALL.dribbleSpeed * 0.09);
    } else {
      ball.x = p.x + (p.team.attacksRight ? 16 : -16);
      ball.y = p.y + 6;
    }
    ball.vx = mx;
    ball.vy = my;
    ball.spin += speed * dt * 0.02;
    return null;
  }

  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += speed * dt * 0.01;

  const cy = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(ball.y - cy) < PITCH.goalHalf - BALL.radius;

  // Goal! The ball crossed a goal line inside the mouth.
  if (ball.x - BALL.radius < PITCH.left && inMouth) return 'away';
  if (ball.x + BALL.radius > PITCH.right && inMouth) return 'home';

  // Side walls: the ball bounces off the touchlines and the goal-line
  // outside the mouth, so play never stops for a throw-in.
  if (ball.y - BALL.radius < PITCH.top) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + BALL.radius > PITCH.bottom) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  if (ball.x - BALL.radius < PITCH.left && !inMouth) {
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.72;
  }
  if (ball.x + BALL.radius > PITCH.right && !inMouth) {
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }
  // Inside the goal net, behind the line: bounce off the back of the net.
  if (ball.x - BALL.radius < PITCH.left - PITCH.goalDepth) {
    ball.x = PITCH.left - PITCH.goalDepth + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.4;
  }
  if (ball.x + BALL.radius > PITCH.right + PITCH.goalDepth) {
    ball.x = PITCH.right + PITCH.goalDepth - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.4;
  }

  // The four posts are small hard circles; the ball pings off them.
  for (const post of postPositions()) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = BALL.radius + 5;
    if (d > 0.01 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.8;
        ball.vy *= 0.8;
      }
    }
  }
  return null;
}

// A loose ball close to a player's feet is theirs to dribble.
export function tryTakeControl(ball, player, now) {
  if (ball.owner) return false;
  if (player.stealCooldownUntil > now) return false;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (Math.hypot(dx, dy) < 26 && speed < 640) {
    ball.owner = player;
    ball.lastTouch = player;
    return true;
  }
  return false;
}

// Steal the ball from a dribbling opponent by running into them.
export function tryTackle(ball, defender, now) {
  if (!ball.owner || ball.owner.team === defender.team) return false;
  if (ball.noTackleUntil > now) return false; // kickoff grace
  if (defender.stealCooldownUntil > now) return false;
  const dx = ball.owner.x - defender.x;
  const dy = ball.owner.y - defender.y;
  if (Math.hypot(dx, dy) < 30) {
    ball.owner.stealCooldownUntil = now + BALL.stealCooldown;
    ball.owner = defender;
    ball.lastTouch = defender;
    defender.stealCooldownUntil = now + 0.25;
    return true;
  }
  return false;
}

// Kick the ball the carrier holds: a pass toward a point, or a shot.
export function kickBall(ball, player, tx, ty, speed) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.lastTouch = player;
  player.kickCooldownUntil = performance.now() / 1000 + 0.35;
  player.stealCooldownUntil = performance.now() / 1000 + 0.2;
}

// Where a shooter aims: the far corner of the goal they attack, with a
// little wobble so not every shot is identical.
export function aimAtGoal(player, wobble = 0.5) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const goalX = player.team.attacksRight ? PITCH.right : PITCH.left;
  const corner = Math.random() < 0.5 ? -1 : 1;
  const targetY = cy + corner * (PITCH.goalHalf - 18) + (Math.random() - 0.5) * 24 * wobble;
  return { x: goalX, y: targetY };
}
