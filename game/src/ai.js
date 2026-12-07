// Soccer Showdown — team AI: formations, chasing, pressing, passing,
// shooting and goalkeeper dives. The human controls one red player; every
// other player on the pitch is driven here.

import { PITCH, PLAYER, BALL, TEAMS, PLAYER_NUMBERS } from './config.js';
import { tryTakeControl, tryTackle, kickBall, aimAtGoal } from './physics.js';

export function makePlayers() {
  const players = [];
  for (const team of TEAMS) {
    team.formation.forEach((slot, i) => {
      players.push({
        team,
        role: slot.role,
        number: PLAYER_NUMBERS[i],
        // Anchor: where this player stands when play is neutral.
        anchorX: PITCH.left + slot.x * (PITCH.right - PITCH.left),
        anchorY: PITCH.top + slot.y * (PITCH.bottom - PITCH.top),
        x: PITCH.left + slot.x * (PITCH.right - PITCH.left),
        y: PITCH.top + slot.y * (PITCH.bottom - PITCH.top),
        vx: 0,
        vy: 0,
        stamina: PLAYER.staminaMax,
        kickCooldownUntil: 0,
        stealCooldownUntil: 0,
        controlled: false,
        dive: 0, // goalkeeper dive timer; >0 while diving
        diveDir: 0,
        thinkAt: Math.random() * 0.4, // staggered decisions, not all at once
      });
    });
  }
  return players;
}

function clampToPitch(p) {
  const m = PLAYER.radius;
  p.x = Math.max(PITCH.left - 14 + m * 0.4, Math.min(PITCH.right + 14 - m * 0.4, p.x));
  p.y = Math.max(PITCH.top + m, Math.min(PITCH.bottom - m, p.y));
}

// Steer a player toward a point with acceleration and a speed cap.
function steer(p, tx, ty, dt, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= Math.exp(-6 * dt);
    p.vy *= Math.exp(-6 * dt);
    return;
  }
  const ax = (dx / d) * PLAYER.accel;
  const ay = (dy / d) * PLAYER.accel;
  p.vx += ax * dt;
  p.vy += ay * dt;
  const s = Math.hypot(p.vx, p.vy);
  if (s > speed) {
    p.vx = (p.vx / s) * speed;
    p.vy = (p.vy / s) * speed;
  }
}

function movePlayer(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
}

// The most open teammate to pass to: furthest from any opponent, weighted
// toward the goal the team attacks.
function bestPassTarget(carrier, players) {
  const mates = players.filter((q) => q.team === carrier.team && q !== carrier && q.role !== 'GK');
  if (mates.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    let nearestFoe = Infinity;
    for (const q of players) {
      if (q.team === carrier.team) continue;
      nearestFoe = Math.min(nearestFoe, Math.hypot(q.x - m.x, q.y - m.y));
    }
    const goalX = carrier.team.attacksRight ? PITCH.right : PITCH.left;
    const advance = carrier.team.attacksRight ? m.x - carrier.x : carrier.x - m.x;
    const score = nearestFoe * 1.2 + advance * 0.6 + (Math.abs(goalX - m.x) < 420 ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function nearestOpponentTo(p, players) {
  let best = null;
  let bestD = Infinity;
  for (const q of players) {
    if (q.team === p.team) continue;
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return { player: best, dist: bestD };
}

// One AI decision tick for a player who holds the ball.
function decideWithBall(p, players, ball, now, sound) {
  if (p.thinkAt > now) return;
  p.thinkAt = now + 0.25 + Math.random() * 0.25;
  const goalX = p.team.attacksRight ? PITCH.right : PITCH.left;
  const goalDist = Math.abs(goalX - p.x);
  const foe = nearestOpponentTo(p, players);
  const pressured = foe.dist < 62;

  if (goalDist < 300 && Math.abs(p.y - (PITCH.top + PITCH.bottom) / 2) < 190) {
    // Close enough and central enough: take the shot.
    const aim = aimAtGoal(p, 0.7);
    kickBall(ball, p, aim.x, aim.y, BALL.shootSpeed * (0.85 + Math.random() * 0.25));
    sound.kick(1);
    return;
  }
  if (pressured && Math.random() < 0.75) {
    const target = bestPassTarget(p, players);
    if (target) {
      kickBall(ball, p, target.x, target.y, BALL.passSpeed);
      sound.kick(0.6);
    }
  }
}

// The goalkeeper: hold the line, track the ball, dive at a close shot.
function updateGoalkeeper(p, ball, dt, now) {
  const goalX = p.team.attacksRight ? PITCH.right + 6 : PITCH.left - 6;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  if (p.dive > 0) {
    p.dive -= dt;
    p.y += p.diveDir * 520 * dt;
    p.y = Math.max(cy - PITCH.goalHalf - 10, Math.min(cy + PITCH.goalHalf + 10, p.y));
    return;
  }
  // Ball screaming toward this goal and close: dive at it.
  const towardGoal = p.team.attacksRight ? ball.vx > 260 : ball.vx < -260;
  const ballClose = Math.abs(ball.x - goalX) < 330;
  if (!ball.owner && towardGoal && ballClose && Math.abs(ball.y - p.y) < 130) {
    p.dive = 0.45;
    p.diveDir = ball.y > p.y ? 1 : -1;
    return;
  }
  const targetY = cy + (ball.y - cy) * 0.45;
  steer(p, goalX, targetY, dt, PLAYER.walkSpeed * 0.9);
  movePlayer(p, dt);
}

// Pick which red outfield player the human controls: the one nearest the
// ball, or the ball carrier when the reds have it.
export function pickControlled(players, ball) {
  if (ball.owner && ball.owner.team.id === 'home' && ball.owner.role !== 'GK') {
    return ball.owner;
  }
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team.id !== 'home' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Drive every non-controlled player for one frame.
export function updateAI(players, ball, dt, now, sound) {
  const homeHasBall = ball.owner && ball.owner.team.id === 'home';
  const awayHasBall = ball.owner && ball.owner.team.id === 'away';
  const ballLoose = !ball.owner;

  for (const p of players) {
    if (p.controlled) continue;
    if (p.role === 'GK') {
      updateGoalkeeper(p, ball, dt, now);
      continue;
    }

    const myTeamHasBall = (p.team.id === 'home' && homeHasBall) || (p.team.id === 'away' && awayHasBall);
    const foeHasBall = (p.team.id === 'home' && awayHasBall) || (p.team.id === 'away' && homeHasBall);
    const ballX = ball.x;
    const ballY = ball.y;

    // Shift the formation toward the ball: the team leans as a unit.
    const lean = 0.22;
    const shiftX = (ballX - (PITCH.left + PITCH.right) / 2) * lean;
    const shiftY = (ballY - (PITCH.top + PITCH.bottom) / 2) * lean * 0.5;
    let tx = p.anchorX + shiftX;
    let ty = p.anchorY + shiftY;
    let speed = PLAYER.walkSpeed;

    if (ball.owner === p) {
      // I have the ball: dribble at the goal I attack.
      const goalX = p.team.attacksRight ? PITCH.right - 40 : PITCH.left + 40;
      const cy = (PITCH.top + PITCH.bottom) / 2;
      const laneY = p.y + (cy - p.y) * 0.25;
      steer(p, goalX, laneY, dt, PLAYER.walkSpeed * 0.92);
      movePlayer(p, dt);
      decideWithBall(p, players, ball, now, sound);
      continue;
    }

    if (ballLoose) {
      // Loose ball: my team's nearest outfield player goes and gets it.
      const mates = players.filter(
        (q) => q.team === p.team && q.role !== 'GK' && !q.controlled,
      );
      let nearest = mates[0];
      let nearestD = Infinity;
      for (const m of mates) {
        const d = Math.hypot(m.x - ballX, m.y - ballY);
        if (d < nearestD) {
          nearestD = d;
          nearest = m;
        }
      }
      if (nearest === p) {
        steer(p, ballX, ballY, dt, PLAYER.sprintSpeed * 0.92);
        movePlayer(p, dt);
        tryTakeControl(ball, p, now);
        continue;
      }
    } else if (foeHasBall) {
      // They have it: the nearest player presses the carrier, the rest
      // drop back toward their own goal.
      const carrier = ball.owner;
      const mates = players.filter((q) => q.team === p.team && q.role !== 'GK' && !q.controlled);
      let nearest = mates[0];
      let nearestD = Infinity;
      for (const m of mates) {
        const d = Math.hypot(m.x - carrier.x, m.y - carrier.y);
        if (d < nearestD) {
          nearestD = d;
          nearest = m;
        }
      }
      if (nearest === p) {
        steer(p, carrier.x, carrier.y, dt, PLAYER.sprintSpeed * 0.92);
        movePlayer(p, dt);
        tryTackle(ball, p, now);
        continue;
      }
      const ownGoalX = p.team.attacksRight ? PITCH.left : PITCH.right;
      tx = p.anchorX * 0.7 + ownGoalX * 0.3 + shiftX * 0.5;
      ty = p.anchorY + shiftY * 0.5;
      speed = PLAYER.walkSpeed * 0.95;
    } else if (myTeamHasBall) {
      // We have it: push up and offer a passing lane.
      const goalX = p.team.attacksRight ? PITCH.right : PITCH.left;
      tx = p.anchorX * 0.6 + goalX * 0.4 + shiftX;
      ty = p.anchorY + shiftY;
      speed = PLAYER.walkSpeed * 0.95;
    }

    steer(p, tx, ty, dt, speed);
    movePlayer(p, dt);
    if (ballLoose) tryTakeControl(ball, p, now);
  }
}

// The human's player: keyboard movement, sprint stamina, dribbling.
export function updateControlled(p, input, dt) {
  const sprinting = input.sprint && p.stamina > 1 && (input.moveX !== 0 || input.moveY !== 0);
  if (sprinting) {
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const ax = input.moveX * PLAYER.accel;
  const ay = input.moveY * PLAYER.accel;
  p.vx += ax * dt;
  p.vy += ay * dt;
  const s = Math.hypot(p.vx, p.vy);
  if (s > speed) {
    p.vx = (p.vx / s) * speed;
    p.vy = (p.vy / s) * speed;
  }
  if (input.moveX === 0 && input.moveY === 0) {
    p.vx *= Math.exp(-8 * dt);
    p.vy *= Math.exp(-8 * dt);
  }
  movePlayer(p, dt);
}
