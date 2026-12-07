// Soccer Showdown — configuration: pitch geometry, teams, match rules.
// Every number the game balances on lives here, so tuning never touches logic.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the stands. Goals open on the left and right edges.
export const PITCH = {
  left: 76,
  top: 104,
  right: 1204,
  bottom: 648,
  goalDepth: 26, // how far the net sticks out past the goal line
  goalHalf: 78, // half the height of the goal mouth
  lineWidth: 3,
};

export const MATCH = {
  seconds: 120, // a 2-minute match
  goalCelebrationSeconds: 3.0,
  countdownSeconds: 3, // 3-2-1 before kickoff
  kickoffResetSeconds: 1.2,
};

export const BALL = {
  radius: 9,
  friction: 0.42, // velocity lost per second (exponential damping)
  maxSpeed: 980,
  dribbleSpeed: 250,
  passSpeed: 560,
  shootSpeed: 880,
  stealCooldown: 0.6,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 335,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 34, // per second while sprinting
  staminaRegen: 22, // per second while not sprinting
  tackleRange: 30,
  controlRadius: 26, // how close the ball must be to take control
  kickCooldown: 0.35,
};

// 5v5 formations, given as fractions of the pitch (x across, y down).
// Home attacks to the right, away attacks to the left.
export const TEAMS = [
  {
    id: 'home',
    name: 'Crimson Comets',
    short: 'COMETS',
    shirt: '#e63946',
    shirtDark: '#a8232f',
    shorts: '#ffffff',
    socks: '#e63946',
    attacksRight: true,
    formation: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DF', x: 0.24, y: 0.28 },
      { role: 'DF', x: 0.24, y: 0.72 },
      { role: 'MF', x: 0.48, y: 0.50 },
      { role: 'FW', x: 0.66, y: 0.50 },
    ],
  },
  {
    id: 'away',
    name: 'Azure Arrows',
    short: 'ARROWS',
    shirt: '#2563eb',
    shirtDark: '#173f9e',
    shorts: '#ffffff',
    socks: '#2563eb',
    attacksRight: false,
    formation: [
      { role: 'GK', x: 0.96, y: 0.50 },
      { role: 'DF', x: 0.76, y: 0.28 },
      { role: 'DF', x: 0.76, y: 0.72 },
      { role: 'MF', x: 0.52, y: 0.50 },
      { role: 'FW', x: 0.34, y: 0.50 },
    ],
  },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 9];
