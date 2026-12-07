// Soccer Showdown — renderer: the pitch, the crowd, the players, the ball,
// the scoreboard and every screen overlay. All art is drawn in code.

import { VIEW, PITCH, PLAYER, BALL } from './config.js';

const STRIPES = 12;

// The crowd: a fixed set of seats around the pitch, each a coloured dot
// that jumps when its side scores. Positions are seeded once, so the
// stands look the same every frame.
export function makeCrowd(rng) {
  const dots = [];
  const palette = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff9f1c', '#8ecae6', '#ffb703'];
  const rows = 5;
  const gap = 13;
  for (let side = 0; side < 4; side++) {
    for (let r = 0; r < rows; r++) {
      const step = side < 2 ? 26 : 30;
      const count = side < 2 ? 42 : 34;
      for (let i = 0; i < count; i++) {
        let x;
        let y;
        if (side === 0) {
          x = 60 + i * step;
          y = 22 + r * gap;
        } else if (side === 1) {
          x = 60 + i * step;
          y = 678 + r * gap;
        } else if (side === 2) {
          x = 18 + r * gap;
          y = 110 + i * step;
        } else {
          x = 1252 - r * gap;
          y = 110 + i * step;
        }
        dots.push({
          x,
          y,
          color: palette[Math.floor(rng() * palette.length)],
          phase: rng() * Math.PI * 2,
          excitement: 0,
        });
      }
    }
  }
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mown stripes.
  const stripeW = (PITCH.right - PITCH.left) / STRIPES;
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3aa655' : '#35994e';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  // Surround: darker green apron between pitch and stands.
  ctx.strokeStyle = '#2c7a3f';
  ctx.lineWidth = 10;
  ctx.strokeRect(PITCH.left - 5, PITCH.top - 5, PITCH.right - PITCH.left + 10, PITCH.bottom - PITCH.top + 10);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = PITCH.lineWidth;
  const cx = (PITCH.left + PITCH.right) / 2;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  // Touchlines and halfway line.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.top);
  ctx.lineTo(cx, PITCH.bottom);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.left : PITCH.right;
    const dir = side < 0 ? 1 : -1;
    ctx.strokeRect(side < 0 ? gx : gx - 150, cy - 130, 150, 260);
    ctx.strokeRect(side < 0 ? gx : gx - 64, cy - 74, 64, 148);
    ctx.beginPath();
    ctx.arc(gx + dir * 104, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 104, cy, 62, side < 0 ? -0.9 : Math.PI - 0.9, side < 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const top of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(gx, top, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  for (const side of [-1, 1]) {
    const gx = side < 0 ? PITCH.left : PITCH.right;
    const nx = side < 0 ? gx - PITCH.goalDepth : gx;
    // Net: white mesh on a dark backing.
    ctx.fillStyle = 'rgba(10,30,16,0.85)';
    ctx.fillRect(nx, cy - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let y = cy - PITCH.goalHalf; y <= cy + PITCH.goalHalf; y += 12) {
      ctx.beginPath();
      ctx.moveTo(nx, y);
      ctx.lineTo(nx + PITCH.goalDepth, y);
      ctx.stroke();
    }
    for (let x = nx; x <= nx + PITCH.goalDepth; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, cy - PITCH.goalHalf);
      ctx.lineTo(x, cy + PITCH.goalHalf);
      ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - PITCH.goalHalf);
    ctx.lineTo(nx, cy - PITCH.goalHalf);
    ctx.lineTo(nx, cy + PITCH.goalHalf);
    ctx.lineTo(gx, cy + PITCH.goalHalf);
    ctx.stroke();
    for (const py of [cy - PITCH.goalHalf, cy + PITCH.goalHalf]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrowd(ctx, crowd, time, celebrating) {
  for (const dot of crowd) {
    const jump = celebrating
      ? Math.abs(Math.sin(time * 9 + dot.phase)) * 9 * dot.excitement
      : Math.abs(Math.sin(time * 1.6 + dot.phase)) * 1.5;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, time, isControlled, hasBall) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Control ring under the human's player.
  if (isControlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 7 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // A little marker above the head.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 14);
    ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 24);
    ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 24);
    ctx.closePath();
    ctx.fill();
  }

  // Body: a running figure — circle torso, head, and two swinging legs.
  const runPhase = Math.hypot(p.vx, p.vy) > 30 ? time * 14 : time * 2;
  const swing = Math.sin(runPhase) * 6;
  const dirX = Math.hypot(p.vx, p.vy) > 10 ? p.vx / Math.hypot(p.vx, p.vy) : p.team.attacksRight ? 1 : -1;
  const dirY = Math.hypot(p.vx, p.vy) > 10 ? p.vy / Math.hypot(p.vx, p.vy) : 0;
  ctx.strokeStyle = '#1d3557';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + 8);
  ctx.lineTo(p.x - dirX * 7 + swing * 0.4, p.y + 16);
  ctx.moveTo(p.x, p.y + 8);
  ctx.lineTo(p.x - dirX * 7 - swing * 0.4, p.y + 16);
  ctx.stroke();

  ctx.fillStyle = p.team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + dirX * 3, p.y - PLAYER.radius - 2, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath();
  ctx.arc(p.x + dirX * 3, p.y - PLAYER.radius - 5, 6.5, Math.PI, Math.PI * 2);
  ctx.fill();

  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);

  // Ball-at-feet glow when this player has it.
  if (hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 7, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon dots that spin as the ball rolls.
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5, ball.y + Math.sin(a) * 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  const w = 560;
  const h = 52;
  const x = (VIEW.width - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(8,24,14,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillStyle = '#ff8fa3';
  ctx.textAlign = 'right';
  ctx.fillText(state.home.name, x + 168, y + h / 2);
  ctx.fillStyle = '#8db4ff';
  ctx.textAlign = 'left';
  ctx.fillText(state.away.name, x + w - 168, y + h / 2);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, x + w / 2, y + h / 2 + 1);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatClock(state.timeLeft), x + w / 2, y + h + 18);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText(state.halfLabel, x + w / 2, y + h + 36);
}

function drawStaminaBar(ctx, controlled) {
  if (!controlled) return;
  const w = 150;
  const h = 10;
  const x = 20;
  const y = VIEW.height - 30;
  ctx.fillStyle = 'rgba(8,24,14,0.8)';
  roundRect(ctx, x - 6, y - 18, w + 12, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x, y - 10);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = controlled.stamina > 30 ? '#06d6a0' : '#ef476f';
  roundRect(ctx, x, y, Math.max(6, (w * controlled.stamina) / 100), h, 5);
  ctx.fill();
}

function drawHints(ctx, state) {
  ctx.fillStyle = 'rgba(8,24,14,0.8)';
  const text = 'WASD / Arrows move · Shift sprint · Space shoot · Click pass · P pause · M mute';
  ctx.font = '13px Arial, sans-serif';
  const tw = ctx.measureText(text).width;
  roundRect(ctx, VIEW.width - tw - 36, VIEW.height - 34, tw + 24, 24, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width - tw - 24, VIEW.height - 22);
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(4,18,10,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function bigTitle(ctx, text, y, size, color) {
  ctx.font = `bold ${size}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.strokeText(text, VIEW.width / 2, y);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW.width / 2, y);
}

export function render(ctx, game) {
  const { state, players, ball, crowd, time } = game;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0b3d1e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const celebrating = state.phase === 'goal';
  drawCrowd(ctx, crowd, time, celebrating);
  drawPitch(ctx);
  drawGoals(ctx);

  // Players, sorted so lower ones draw on top.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    drawPlayer(ctx, p, time, p === state.controlled, ball.owner === p);
  }
  drawBall(ctx, ball);
  drawScoreboard(ctx, state);
  drawStaminaBar(ctx, state.controlled);
  if (state.phase === 'play' || state.phase === 'goal' || state.phase === 'paused') {
    drawHints(ctx, state);
  }

  if (state.phase === 'title') {
    overlay(ctx, 0.55);
    bigTitle(ctx, 'SOCCER SHOWDOWN', 190, 72, '#ffd166');
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Crimson Comets  vs  Azure Arrows', VIEW.width / 2, 258);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('5 v 5 arcade soccer — 2-minute match, first to glory', VIEW.width / 2, 300);
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 380);
    ctx.font = '17px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Move: WASD or Arrow keys    Sprint: Shift', VIEW.width / 2, 440);
    ctx.fillText('Shoot: Space    Pass: click a spot or press X', VIEW.width / 2, 470);
    ctx.fillText('Pause: P    Mute: M    Restart: R', VIEW.width / 2, 500);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = '#9ec7a8';
    ctx.fillText('You play the Comets (red) — the yellow ring marks your player.', VIEW.width / 2, 560);
  } else if (state.phase === 'countdown') {
    overlay(ctx, 0.25);
    bigTitle(ctx, String(state.countdown), 330, 120, '#ffffff');
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Get ready…', VIEW.width / 2, 440);
  } else if (state.phase === 'goal') {
    bigTitle(ctx, 'GOAL!', 300, 110, '#ffd166');
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${state.lastScorer} find the net!`, VIEW.width / 2, 380);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText(`${state.score.home}  -  ${state.score.away}`, VIEW.width / 2, 420);
  } else if (state.phase === 'paused') {
    overlay(ctx, 0.55);
    bigTitle(ctx, 'PAUSED', 300, 64, '#ffffff');
    ctx.font = '20px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('Press P or click to resume', VIEW.width / 2, 380);
  } else if (state.phase === 'fulltime') {
    overlay(ctx, 0.62);
    bigTitle(ctx, 'FULL TIME', 170, 64, '#ffd166');
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${state.home.name}  ${state.score.home}  -  ${state.score.away}  ${state.away.name}`, VIEW.width / 2, 260);
    const result =
      state.score.home > state.score.away
        ? 'The Comets win it!'
        : state.score.away > state.score.home
          ? 'The Arrows take the match!'
          : 'Dead level — a draw!';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(result, VIEW.width / 2, 330);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('Press R or click to play again', VIEW.width / 2, 410);
  }
}
