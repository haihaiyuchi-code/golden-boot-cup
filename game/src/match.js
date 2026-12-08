// Match simulation for Golden Boot Cup: 5-a-side soccer with two AI teams,
// one human-controlled Azure player, ball physics, tackles, set pieces and a
// 90-second match clock shown as 90 match minutes. Pure logic, no rendering.

export const VIEW = { w: 1280, h: 720 };
export const PITCH = { x: 110, y: 132, w: 1060, h: 452 };
export const GOAL = { mouth: 168, depth: 34 };
export const MATCH_SECONDS = 90;

export const TEAMS = [
  { key: 'azure', name: 'HARBOR AZURE', short: 'AZU', attack: 1 },
  { key: 'crimson', name: 'CRIMSON COMETS', short: 'CRI', attack: -1 },
];

const FORMATION = [
  { role: 'GK', num: 1, dx: 52, dy: 0 },
  { role: 'DF', num: 4, dx: 225, dy: -138 },
  { role: 'DF', num: 5, dx: 225, dy: 138 },
  { role: 'MF', num: 8, dx: 405, dy: 0 },
  { role: 'FW', num: 9, dx: 505, dy: -52 },
];

const DIFFICULTY = {
  rookie: { label: 'ROOKIE', aiSpeed: 0.82, press: 0.75, tackle: 0.35, shootRange: 300 },
  pro: { label: 'PRO', aiSpeed: 0.92, press: 0.94, tackle: 0.48, shootRange: 330 },
  legend: { label: 'LEGEND', aiSpeed: 1.03, press: 1.1, tackle: 0.64, shootRange: 390 },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const len = (x, y) => Math.hypot(x, y) || 1;

function homeFor(team, slot) {
  const cy = PITCH.y + PITCH.h / 2;
  if (team === 0) return { x: PITCH.x + slot.dx, y: cy + slot.dy };
  return { x: PITCH.x + PITCH.w - slot.dx, y: cy - slot.dy };
}

function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((slot, i) => {
      const home = homeFor(team, slot);
      players.push({
        id: team * 5 + i, team, role: slot.role, num: slot.num,
        x: home.x, y: home.y, vx: 0, vy: 0,
        homeX: home.x, homeY: home.y,
        face: team === 0 ? 0 : Math.PI,
        cooldown: 0, stun: 0, protect: 0, decide: Math.random() * 0.6,
        runPhase: Math.random() * Math.PI * 2,
      });
    });
  }
  return players;
}

export function createMatch(difficulty = 'pro') {
  const state = {
    phase: 'menu', difficulty, diff: DIFFICULTY[difficulty] || DIFFICULTY.pro,
    clock: 0, score: [0, 0], players: makePlayers(),
    ball: { x: VIEW.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, owner: null, receiver: null, spin: 0, lastTouch: 0, ignoreId: null, ignoreT: 0 },
    activeId: 3, manualLockT: 0, charge: 0, charging: false, stamina: 1,
    banner: '', bannerSub: '', bannerT: 0, goalT: 0, scorerTeam: null,
    stats: { shots: [0, 0], possession: [0, 0], tackles: [0, 0] },
    confetti: [], message: 'Press Enter or click Kick Off',
    paused: false, lastScorer: '',
  };
  resetKickoff(state, 0, true);
  state.phase = 'menu';
  return state;
}

export function setDifficulty(state, difficulty) {
  if (!DIFFICULTY[difficulty]) return;
  state.difficulty = difficulty;
  state.diff = DIFFICULTY[difficulty];
}

export function resetKickoff(state, teamWithBall, silent = false) {
  for (const p of state.players) {
    const slot = FORMATION[p.id % 5];
    const home = homeFor(p.team, slot);
    p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0;
    p.face = p.team === 0 ? 0 : Math.PI;
    p.cooldown = 0; p.stun = 0; p.protect = 0;
  }
  const cy = PITCH.y + PITCH.h / 2;
  state.ball.x = VIEW.w / 2; state.ball.y = cy;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.receiver = null;
  const taker = state.players[teamWithBall * 5 + 3];
  taker.x = VIEW.w / 2 - TEAMS[teamWithBall].attack * 26;
  taker.y = cy;
  state.ball.owner = taker.id;
  state.ball.lastTouch = teamWithBall;
  taker.protect = 0.7;
  state.activeId = teamWithBall === 0 ? taker.id : 3;
  state.charge = 0; state.charging = false;
  if (!silent) showBanner(state, 'KICK OFF', `${TEAMS[teamWithBall].name} to restart`, 1.1);
}

export function startMatch(state) {
  state.clock = 0;
  state.score = [0, 0];
  state.stats = { shots: [0, 0], possession: [0, 0], tackles: [0, 0] };
  state.stamina = 1;
  state.paused = false;
  state.manualLockT = 0;
  state.confetti = [];
  resetKickoff(state, 0, true);
  state.phase = 'play';
  showBanner(state, 'KICK OFF', 'Harbor Azure attack the right-hand goal', 1.4);
}

function showBanner(state, text, sub = '', seconds = 1.6) {
  state.banner = text;
  state.bannerSub = sub;
  state.bannerT = seconds;
}

function goalCenterY() { return PITCH.y + PITCH.h / 2; }
function attackingGoalX(team) { return team === 0 ? PITCH.x + PITCH.w : PITCH.x; }
function ownGoalX(team) { return team === 0 ? PITCH.x : PITCH.x + PITCH.w; }

function moveToward(p, tx, ty, speed, dt, arrive = 8) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < arrive) {
    p.vx *= Math.max(0, 1 - dt * 8);
    p.vy *= Math.max(0, 1 - dt * 8);
    return d;
  }
  const want = Math.min(speed, d * 4.2);
  p.vx += ((dx / d) * want - p.vx) * Math.min(1, dt * 7);
  p.vy += ((dy / d) * want - p.vy) * Math.min(1, dt * 7);
  p.face = Math.atan2(p.vy, p.vx);
  return d;
}

function integratePlayer(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - 18, PITCH.x + PITCH.w + 18);
  p.y = clamp(p.y, PITCH.y - 14, PITCH.y + PITCH.h + 14);
  p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.055;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.stun = Math.max(0, p.stun - dt);
  p.protect = Math.max(0, p.protect - dt);
}

function nearestOutfield(state, team, point) {
  let best = null, bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p, point);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function updateActive(state) {
  const owner = state.ball.owner != null ? state.players[state.ball.owner] : null;
  if (owner && owner.team === 0 && owner.role !== 'GK') {
    state.activeId = owner.id;
    return;
  }
  // A manual Q switch holds for a moment instead of being overridden.
  if (state.manualLockT > 0) return;
  if (state.ball.receiver != null) {
    const r = state.players[state.ball.receiver];
    if (r.team === 0 && r.role !== 'GK') { state.activeId = r.id; return; }
  }
  const near = nearestOutfield(state, 0, state.ball);
  if (near) state.activeId = near.id;
}

function giveBall(state, player, events, kind = 'gain') {
  state.ball.owner = player.id;
  state.ball.receiver = null;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.lastTouch = player.team;
  player.protect = Math.max(player.protect, 0.38);
  player.face = player.team === 0 ? 0 : Math.PI;
  if (kind === 'save') events.push('save');
  updateActive(state);
}

function releaseBall(state, from, angle, speed, receiver = null) {
  state.ball.owner = null;
  state.ball.receiver = receiver;
  state.ball.x = from.x + Math.cos(angle) * 24;
  state.ball.y = from.y + Math.sin(angle) * 24;
  state.ball.vx = Math.cos(angle) * speed;
  state.ball.vy = Math.sin(angle) * speed;
  state.ball.lastTouch = from.team;
  // The passer cannot instantly re-collect their own ball (goalkeepers
  // especially: their catch radius is larger than the release distance).
  state.ball.ignoreId = from.id;
  state.ball.ignoreT = 0.5;
  from.protect = 0;
}

function passBall(state, from, aim, events) {
  const mates = state.players.filter((p) => p.team === from.team && p.id !== from.id && p.role !== 'GK');
  let best = mates[0], bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - from.x, dy = mate.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const dot = aim ? (dx / d) * aim.x + (dy / d) * aim.y : TEAMS[from.team].attack * (dx / d);
    const forward = TEAMS[from.team].attack * dx;
    const score = dot * 320 + forward * 0.35 - d * 0.22;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  const lead = 0.32;
  const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
  const angle = Math.atan2(ty - from.y, tx - from.x);
  const d = Math.hypot(tx - from.x, ty - from.y);
  releaseBall(state, from, angle, clamp(d * 2.5, 330, 620), best.id);
  from.face = angle;
  events.push('pass');
}

function shootBall(state, from, aim, power, events) {
  const gx = attackingGoalX(from.team);
  const gy = goalCenterY();
  let angle;
  if (aim && Math.hypot(aim.x, aim.y) > 0.1) {
    angle = Math.atan2(aim.y, aim.x);
    // Keep honest shots honest: clamp wild aim toward the goal half.
    const toGoal = Math.atan2(gy - from.y, gx - from.x);
    let diff = angle - toGoal;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    angle = toGoal + clamp(diff, -0.9, 0.9);
  } else {
    const corner = gy + (from.y < gy ? GOAL.mouth / 2 - 18 : -GOAL.mouth / 2 + 18);
    angle = Math.atan2(corner - from.y, gx - from.x);
  }
  releaseBall(state, from, angle, 540 + power * 560);
  from.face = angle;
  state.stats.shots[from.team]++;
  events.push('shoot');
}

function tackle(state, tackler, events) {
  if (tackler.cooldown > 0 || tackler.stun > 0) return;
  const owner = state.ball.owner != null ? state.players[state.ball.owner] : null;
  tackler.cooldown = 0.85;
  const dir = owner
    ? Math.atan2(owner.y - tackler.y, owner.x - tackler.x)
    : Math.atan2(state.ball.y - tackler.y, state.ball.x - tackler.x);
  tackler.face = dir;
  tackler.vx += Math.cos(dir) * 330;
  tackler.vy += Math.sin(dir) * 330;
  events.push('tackle');
  if (!owner || owner.team === tackler.team || owner.protect > 0) return;
  const d = dist(tackler, owner);
  const skill = tackler.team === 0 ? 0.82 : state.diff.tackle;
  if (d < 46 && Math.random() < skill) {
    state.stats.tackles[tackler.team]++;
    owner.stun = 0.45;
    giveBall(state, tackler, events);
    showBanner(state, 'TACKLE WON', `${TEAMS[tackler.team].name} steal possession`, 0.9);
  } else if (d < 58) {
    tackler.stun = 0.5;
  }
}

function aiOwner(state, p, dt, events) {
  p.decide -= dt;
  const gx = attackingGoalX(p.team);
  const gy = goalCenterY();
  const goalDist = Math.hypot(gx - p.x, gy - p.y);
  const nearestFoe = nearestOutfield(state, 1 - p.team, p);
  const foeDist = nearestFoe ? dist(p, nearestFoe) : 999;

  if (p.role === 'GK') {
    if (p.decide <= 0) {
      const mate = state.players[p.team * 5 + 3];
      const angle = Math.atan2(mate.y - p.y, mate.x - p.x);
      releaseBall(state, p, angle, 560, mate.id);
      events.push('pass');
    }
    return;
  }
  // From a corner flag, cross it instead of shooting from no angle.
  if (Math.abs(p.y - gy) > 185 && goalDist < 300 && p.decide <= 0) {
    passBall(state, p, { x: TEAMS[p.team].attack * 0.4, y: (gy - p.y) / 220 }, events);
    p.decide = 0.9;
    return;
  }
  if (goalDist < state.diff.shootRange && Math.abs(p.y - gy) < 250 && p.decide <= 0) {
    const cornerY = gy + (Math.random() < 0.5 ? -1 : 1) * (GOAL.mouth / 2 - 22);
    const aim = { x: gx - p.x, y: cornerY - p.y };
    const n = len(aim.x, aim.y);
    shootBall(state, p, { x: aim.x / n, y: aim.y / n }, 0.32 + Math.random() * 0.32, events);
    p.decide = 1;
    return;
  }
  if (foeDist < 92 && p.decide <= 0 && Math.random() < 0.62) {
    passBall(state, p, { x: TEAMS[p.team].attack, y: (gy - p.y) / 420 }, events);
    p.decide = 0.8;
    return;
  }
  // Dribble: head for goal, veering away from the nearest defender.
  let tx = gx - TEAMS[p.team].attack * 30;
  let ty = gy + clamp((p.y - gy) * 0.45, -120, 120);
  if (nearestFoe && foeDist < 150) {
    tx += (p.x - nearestFoe.x) * 0.55;
    ty += (p.y - nearestFoe.y) * 1.15;
  }
  moveToward(p, tx, ty, 238 * state.diff.aiSpeed, dt, 4);
}

function aiOffBall(state, p, dt, events) {
  const ball = state.ball;
  const owner = ball.owner != null ? state.players[ball.owner] : null;
  const shift = clamp((ball.x - VIEW.w / 2) * 0.34, -190, 190);
  const baseSpeed = (p.role === 'GK' ? 292 : 232) * (p.team === 1 ? state.diff.aiSpeed : 0.98);

  if (p.role === 'GK') {
    const gx = ownGoalX(p.team) + TEAMS[p.team].attack * 42;
    const ty = clamp(ball.y, goalCenterY() - GOAL.mouth / 2 - 26, goalCenterY() + GOAL.mouth / 2 + 26);
    moveToward(p, gx, ty, baseSpeed, dt, 3);
    return;
  }

  const myTeamHasBall = owner && owner.team === p.team;
  const foeHasBall = owner && owner.team !== p.team;

  if (foeHasBall) {
    const presser = nearestOutfield(state, p.team, owner);
    const second = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK' && q.id !== presser.id)
      .sort((a, b) => dist(a, owner) - dist(b, owner))[0];
    if (p.id === presser.id) {
      const lead = 0.16;
      moveToward(p, owner.x + owner.vx * lead, owner.y + owner.vy * lead,
        baseSpeed * (p.team === 1 ? state.diff.press : 1), dt, 6);
      if (p.team === 1 && dist(p, owner) < 52 && p.cooldown <= 0) tackle(state, p, events);
      return;
    }
    if (second && p.id === second.id && p.team === 1) {
      moveToward(p, owner.x - TEAMS[p.team].attack * 95, owner.y + (p.y < owner.y ? -70 : 70), baseSpeed, dt, 10);
      return;
    }
  }

  if (!owner && ball.receiver == null) {
    const chaser = nearestOutfield(state, p.team, ball);
    if (chaser && p.id === chaser.id) {
      moveToward(p, ball.x + ball.vx * 0.18, ball.y + ball.vy * 0.18, baseSpeed * 1.04, dt, 4);
      return;
    }
  }
  if (!owner && ball.receiver === p.id) {
    moveToward(p, ball.x, ball.y, baseSpeed * 1.02, dt, 4);
    return;
  }

  let tx = p.homeX + shift;
  let ty = p.homeY + clamp((ball.y - goalCenterY()) * 0.22, -70, 70);
  if (myTeamHasBall && p.role === 'FW') tx += TEAMS[p.team].attack * 85;
  if (myTeamHasBall && p.role === 'MF') tx += TEAMS[p.team].attack * 45;
  if (foeHasBall) tx -= TEAMS[p.team].attack * 55;
  moveToward(p, clamp(tx, PITCH.x + 35, PITCH.x + PITCH.w - 35),
    clamp(ty, PITCH.y + 35, PITCH.y + PITCH.h - 35), baseSpeed, dt, 12);
}

function humanControl(state, input, dt, events) {
  const p = state.players[state.activeId];
  if (!p || p.stun > 0) return;
  const owner = state.ball.owner != null ? state.players[state.ball.owner] : null;
  const iHaveBall = owner && owner.id === p.id;
  const sprinting = input.sprint && state.stamina > 0.02 && (input.mx || input.my);
  state.stamina = clamp(state.stamina + (sprinting ? -dt * 0.42 : dt * 0.24), 0, 1);
  const speed = (iHaveBall ? 240 : 262) * (sprinting ? 1.3 : 1);
  if (input.mx || input.my) {
    const n = len(input.mx, input.my);
    p.vx += ((input.mx / n) * speed - p.vx) * Math.min(1, dt * 9);
    p.vy += ((input.my / n) * speed - p.vy) * Math.min(1, dt * 9);
    p.face = Math.atan2(input.my, input.mx);
  } else {
    p.vx *= Math.max(0, 1 - dt * 7);
    p.vy *= Math.max(0, 1 - dt * 7);
  }

  if (input.switchPressed) {
    const mates = state.players.filter((q) => q.team === 0 && q.role !== 'GK' && q.id !== p.id)
      .sort((a, b) => dist(a, state.ball) - dist(b, state.ball));
    if (mates[0]) {
      state.activeId = mates[0].id;
      state.manualLockT = 1.4;
    }
    return;
  }
  if (!iHaveBall) {
    state.charging = false; state.charge = 0;
    if (input.tacklePressed) tackle(state, p, events);
    return;
  }
  if (input.passPressed) {
    passBall(state, p, input.aim, events);
    state.charging = false; state.charge = 0;
    return;
  }
  if (input.shootHeld) {
    state.charging = true;
    state.charge = clamp(state.charge + dt * 1.15, 0, 1);
  }
  if (input.shootReleased && state.charging) {
    shootBall(state, p, input.aim, 0.25 + state.charge * 0.75, events);
    state.charging = false;
    state.charge = 0;
  }
}

function awardGoal(state, team, events) {
  state.score[team]++;
  state.scorerTeam = team;
  state.phase = 'goal';
  state.goalT = 2.5;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.lastScorer = TEAMS[team].name;
  showBanner(state, 'GOAL!', `${TEAMS[team].name}  ${state.score[0]} – ${state.score[1]}`, 2.4);
  events.push('goal');
  const gx = attackingGoalX(team);
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x: gx, y: goalCenterY() + (Math.random() - 0.5) * GOAL.mouth,
      vx: -TEAMS[team].attack * (60 + Math.random() * 320),
      vy: -260 + Math.random() * 300,
      life: 1.4 + Math.random() * 1.1, hue: Math.random() * 360,
      size: 3 + Math.random() * 5, rot: Math.random() * Math.PI,
    });
  }
}

function setPiece(state, kind, team, x, y, events) {
  const taker = kind === 'goal-kick'
    ? state.players[team * 5]
    : nearestOutfield(state, team, { x, y });
  taker.x = clamp(x, PITCH.x + 24, PITCH.x + PITCH.w - 24);
  taker.y = clamp(y, PITCH.y + 24, PITCH.y + PITCH.h - 24);
  taker.vx = 0; taker.vy = 0;
  state.ball.x = taker.x; state.ball.y = taker.y;
  giveBall(state, taker, events);
  taker.protect = 0.9;
  if (taker.role === 'GK') taker.decide = 0.85;
  const label = kind === 'throw-in' ? 'THROW-IN' : kind === 'corner' ? 'CORNER' : 'GOAL KICK';
  showBanner(state, label, `${TEAMS[team].name} ball`, 0.95);
  events.push('whistle');
}

function updateBall(state, dt, events) {
  const ball = state.ball;
  if (ball.owner != null) {
    const owner = state.players[ball.owner];
    state.stats.possession[owner.team] += dt;
    const dribble = 23;
    ball.x = owner.x + Math.cos(owner.face) * dribble;
    ball.y = owner.y + Math.sin(owner.face) * dribble;
    ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 0.045;
    ball.x = clamp(ball.x, PITCH.x - 8, PITCH.x + PITCH.w + 8);
    ball.y = clamp(ball.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
    return;
  }

  ball.ignoreT = Math.max(0, ball.ignoreT - dt);
  if (ball.ignoreT <= 0) ball.ignoreId = null;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.04;
  const friction = Math.max(0, 1 - dt * 0.85);
  ball.vx *= friction;
  ball.vy *= friction;

  const gy = goalCenterY();
  const inMouth = Math.abs(ball.y - gy) < GOAL.mouth / 2 - 4;
  // Goal posts bounce.
  for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const py of [gy - GOAL.mouth / 2, gy + GOAL.mouth / 2]) {
      const d = Math.hypot(ball.x - gx, ball.y - py);
      if (d < 15 && d > 0.01) {
        const nx = (ball.x - gx) / d, ny = (ball.y - py) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
        ball.x = gx + nx * 16;
        ball.y = py + ny * 16;
        events.push('post');
      }
    }
  }

  if (ball.x > PITCH.x + PITCH.w + 12 && inMouth) return awardGoal(state, 0, events);
  if (ball.x < PITCH.x - 12 && inMouth) return awardGoal(state, 1, events);

  // Pickups, interceptions and goalkeeper saves.
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const p of state.players) {
    if (p.stun > 0 || p.id === ball.ignoreId) continue;
    const d = dist(p, ball);
    const reach = p.role === 'GK' ? 41 : 24;
    if (d > reach) continue;
    if (p.role === 'GK' && speed > 560) {
      // Parry fast shots away from goal instead of catching cleanly.
      const away = TEAMS[p.team].attack;
      ball.vx = away * (260 + Math.random() * 160);
      ball.vy = (ball.y < gy ? -1 : 1) * (190 + Math.random() * 170);
      ball.receiver = null;
      ball.lastTouch = p.team;
      ball.ignoreId = p.id;
      ball.ignoreT = 0.55;
      showBanner(state, 'SAVED!', `${TEAMS[p.team].name} goalkeeper parries it away`, 1);
      events.push('save');
      return;
    }
    if (speed < 640 || ball.receiver === p.id) {
      giveBall(state, p, events, p.role === 'GK' && speed > 380 ? 'save' : 'gain');
      if (p.role === 'GK') p.decide = 0.85;
      return;
    }
  }

  // Out of play.
  if (ball.y < PITCH.y - 10 || ball.y > PITCH.y + PITCH.h + 10) {
    const team = 1 - ball.lastTouch;
    const y = ball.y < PITCH.y ? PITCH.y + 26 : PITCH.y + PITCH.h - 26;
    setPiece(state, 'throw-in', team, clamp(ball.x, PITCH.x + 40, PITCH.x + PITCH.w - 40), y, events);
    return;
  }
  if (ball.x < PITCH.x - 14 || ball.x > PITCH.x + PITCH.w + 14) {
    const rightSide = ball.x > PITCH.x + PITCH.w;
    const defendingTeam = rightSide ? 1 : 0;
    if (ball.lastTouch === defendingTeam) {
      const team = 1 - defendingTeam;
      const x = rightSide ? PITCH.x + PITCH.w - 30 : PITCH.x + 30;
      const y = ball.y < gy ? PITCH.y + 30 : PITCH.y + PITCH.h - 30;
      setPiece(state, 'corner', team, x, y, events);
    } else {
      setPiece(state, 'goal-kick', defendingTeam,
        ownGoalX(defendingTeam) + TEAMS[defendingTeam].attack * 70, gy, events);
    }
  }
}

export function updateMatch(state, input, dt) {
  const events = [];
  state.bannerT = Math.max(0, state.bannerT - dt);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.vy += 330 * dt; c.vx *= Math.max(0, 1 - dt * 1.4);
    c.life -= dt; c.rot += dt * 7;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0);

  if (state.phase === 'goal') {
    state.goalT -= dt;
    for (const p of state.players) integratePlayer(p, dt);
    if (state.goalT <= 0) {
      if (state.clock >= MATCH_SECONDS) {
        state.phase = 'fulltime';
        events.push('fulltime');
      } else {
        resetKickoff(state, 1 - state.scorerTeam);
        state.phase = 'play';
        events.push('whistle');
      }
    }
    return events;
  }
  if (state.phase !== 'play' || state.paused) return events;

  state.clock += dt;
  state.manualLockT = Math.max(0, state.manualLockT - dt);
  updateActive(state);
  humanControl(state, input, dt, events);

  for (const p of state.players) {
    if (p.id === state.activeId && p.team === 0) continue;
    if (p.stun > 0) {
      p.vx *= Math.max(0, 1 - dt * 5);
      p.vy *= Math.max(0, 1 - dt * 5);
      continue;
    }
    if (state.ball.owner === p.id) aiOwner(state, p, dt, events);
    else aiOffBall(state, p, dt, events);
  }
  for (const p of state.players) integratePlayer(p, dt);
  updateBall(state, dt, events);
  updateActive(state);

  if (state.clock >= MATCH_SECONDS && state.phase === 'play') {
    state.clock = MATCH_SECONDS;
    state.phase = 'fulltime';
    state.ball.owner = null;
    showBanner(state, 'FULL TIME', `${TEAMS[0].name} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].name}`, 3);
    events.push('fulltime');
  }
  return events;
}

export function clockText(state) {
  const minutes = Math.floor(state.clock);
  const seconds = Math.floor((state.clock - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function resultText(state) {
  if (state.score[0] > state.score[1]) return 'HARBOR AZURE WIN THE CUP';
  if (state.score[1] > state.score[0]) return 'CRIMSON COMETS TAKE IT';
  return 'HONOURS EVEN — A DRAW';
}

// Deterministic scenes for the four hand-in screenshots: real match states
// arranged so each frame shows the complete game at a glance.
export function setupShot(state, name) {
  startMatch(state);
  const cy = goalCenterY();
  if (name === 'cover') {
    state.phase = 'menu';
    state.clock = 0;
    state.score = [0, 0];
    const spots = [
      [185, cy], [330, 285], [330, 500], [520, 392], [585, 300],
      [1095, cy], [950, 500], [950, 285], [760, 392], [700, 500],
    ];
    state.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.vx = 0; p.vy = 0; });
    state.ball.owner = null;
    state.ball.x = VIEW.w / 2; state.ball.y = cy;
    return;
  }
  if (name === 'play') {
    state.clock = 37.4;
    state.score = [1, 0];
    state.stats.shots = [4, 3];
    state.stats.possession = [21, 16];
    const spots = [
      [190, cy], [390, 300], [405, 470], [690, 385], [845, 300],
      [1090, cy], [905, 455], [895, 255], [735, 470], [560, 330],
    ];
    state.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.vx = 0; p.vy = 0; });
    const fw = state.players[4];
    fw.face = -0.25;
    state.ball.owner = fw.id;
    state.ball.x = fw.x + 24; state.ball.y = fw.y - 6;
    state.activeId = fw.id;
    state.stamina = 0.72;
    showBanner(state, '', '', 0);
    return;
  }
  if (name === 'goal') {
    state.clock = 63.2;
    state.score = [2, 1];
    state.stats.shots = [7, 6];
    state.stats.possession = [35, 28];
    const spots = [
      [190, cy], [430, 320], [450, 475], [760, 430], [1015, 335],
      [1105, cy + 38], [940, 470], [905, 300], [800, 330], [610, 455],
    ];
    state.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.vx = 0; p.vy = 0; });
    state.players[4].face = -0.5;
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w + 18;
    state.ball.y = cy - 34;
    state.activeId = 4;
    state.phase = 'goal';
    state.goalT = 2.4;
    state.scorerTeam = 0;
    showBanner(state, 'GOAL!', 'HARBOR AZURE  2 – 1', 2.4);
    for (let i = 0; i < 110; i++) {
      const a = (i / 110) * Math.PI * 2;
      state.confetti.push({
        x: PITCH.x + PITCH.w - 30 + Math.cos(a) * (30 + (i % 7) * 22),
        y: cy - 40 + Math.sin(a) * (24 + (i % 5) * 20),
        vx: 0, vy: 0, life: 2, hue: (i * 47) % 360, size: 4 + (i % 4), rot: a,
      });
    }
    return;
  }
  if (name === 'end') {
    state.clock = MATCH_SECONDS;
    state.score = [2, 1];
    state.stats.shots = [8, 7];
    state.stats.possession = [49, 41];
    state.stats.tackles = [5, 4];
    state.phase = 'fulltime';
    showBanner(state, '', '', 0);
  }
}
