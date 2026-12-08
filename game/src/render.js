// Canvas rendering for Golden Boot Cup: floodlit pitch, crowd, two kits,
// scoreboard and clock, banners, menu and full-time screens. All drawn in
// code — the game ships no image files.

import { VIEW, PITCH, GOAL, TEAMS, clockText, resultText } from './match.js';
import { isMuted } from './audio.js';

const KITS = [
  { shirt: '#1d7fe0', stripe: '#bfe3ff', shorts: '#0b2c52', skin: '#f2c79b', hair: '#2b1c12' },
  { shirt: '#d92b3a', stripe: '#ffd9dc', shorts: '#3d0a12', skin: '#c98a5e', hair: '#120d0b' },
];
const GK_KITS = [
  { shirt: '#ffd23f', stripe: '#fff3b0', shorts: '#222222', skin: '#8a5a3b', hair: '#0d0d0d' },
  { shirt: '#39d98a', stripe: '#d2ffe6', shorts: '#123524', skin: '#f2c79b', hair: '#4a2c14' },
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, value, x, y, size, color, align = 'center', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawStands(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#07182b');
  grad.addColorStop(0.5, '#0b2e22');
  grad.addColorStop(1, '#06150f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Crowd: deterministic dots above and below the pitch, gently bobbing.
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 150; i++) {
      const x = 14 + i * 8.45 + ((row * 37) % 5);
      const bob = Math.sin(time * 2.4 + i * 0.7 + row) * 1.1;
      const hue = (i * 53 + row * 91) % 360;
      ctx.fillStyle = `hsl(${hue} 55% ${38 + ((i + row) % 4) * 9}%)`;
      ctx.beginPath(); ctx.arc(x, 18 + row * 15 + bob, 3.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, VIEW.h - 18 - row * 15 - bob, 3.1, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Ad boards.
  const boards = ['GOLDEN BOOT CUP', 'HARBOR AZURE', 'CRIMSON COMETS', 'FIVE-A-SIDE FINAL'];
  boards.forEach((label, i) => {
    const x = 70 + i * 292;
    ctx.fillStyle = i % 2 ? '#f4f7fb' : '#123a6d';
    rr(ctx, x, 84, 272, 28, 6); ctx.fill();
    text(ctx, label, x + 136, 99, 16, i % 2 ? '#123a6d' : '#ffffff');
    ctx.fillStyle = i % 2 ? '#7a1020' : '#f4f7fb';
    rr(ctx, x, VIEW.h - 114, 272, 26, 6); ctx.fill();
    text(ctx, boards[(i + 2) % boards.length], x + 136, VIEW.h - 100, 16, i % 2 ? '#ffffff' : '#7a1020');
  });
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#177a43';
  rr(ctx, x - 26, y - 18, w + 52, h + 36, 18); ctx.fill();
  ctx.restore();
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#1b8a4b' : '#15703d';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  const glow = ctx.createRadialGradient(VIEW.w / 2, y + h / 2, 120, VIEW.w / 2, y + h / 2, 760);
  glow.addColorStop(0, 'rgba(255,255,220,0.13)');
  glow.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(VIEW.w / 2, y); ctx.lineTo(VIEW.w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(VIEW.w / 2, y + h / 2, 82, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(VIEW.w / 2, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();
  // Boxes and spots.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - 150;
    ctx.strokeRect(bx, y + h / 2 - 150, 150, 300);
    const sx = side === 0 ? x : x + w - 62;
    ctx.strokeRect(sx, y + h / 2 - 82, 62, 164);
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 104 : x + w - 104, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 150 : x + w - 150, y + h / 2, 58,
      side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  // Corner arcs and flags.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2); ctx.stroke();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 22); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx + 13, cy - 17); ctx.lineTo(cx, cy - 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 3;
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    ctx.fillStyle = 'rgba(240,248,255,0.2)';
    ctx.fillRect(gx, cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL.depth / 4) * i, cy - GOAL.mouth / 2);
      ctx.lineTo(gx + (GOAL.depth / 4) * i, cy + GOAL.mouth / 2);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      const yy = cy - GOAL.mouth / 2 + (GOAL.mouth / 7) * i;
      ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + GOAL.depth, yy); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(gx, cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
  }
}

function drawPlayer(ctx, p, state, time) {
  const kit = p.role === 'GK' ? GK_KITS[p.team] : KITS[p.team];
  const speed = Math.hypot(p.vx, p.vy);
  const bob = Math.sin(p.runPhase * 2) * Math.min(2.4, speed * 0.008);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 17, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Active-player marker.
  if (p.id === state.activeId && state.phase === 'play') {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 15, 23, 9, 0, 0, Math.PI * 2); ctx.stroke();
    const ay = p.y - 40 + Math.sin(time * 6) * 3;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x - 8, ay); ctx.lineTo(p.x + 8, ay); ctx.lineTo(p.x, ay + 11);
    ctx.closePath(); ctx.fill();
  }
  // Legs in stride.
  const stride = Math.sin(p.runPhase * 2) * Math.min(9, speed * 0.035);
  ctx.strokeStyle = kit.shorts;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y + 8 + bob * 0.3); ctx.lineTo(p.x - 6 + stride * 0.4, p.y + 18);
  ctx.moveTo(p.x + 5, p.y + 8 + bob * 0.3); ctx.lineTo(p.x + 6 - stride * 0.4, p.y + 18);
  ctx.stroke();
  // Body: kit shirt with a sash stripe and shirt number.
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.35);
  ctx.fillStyle = kit.shirt;
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.clip();
  ctx.save();
  ctx.rotate(p.face + Math.PI / 2);
  ctx.fillStyle = kit.stripe;
  ctx.fillRect(-16, -4, 32, 8);
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob * 0.35, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 3; text(ctx, String(p.num), p.x, p.y + bob * 0.35 + 5, 14, '#ffffff'); ctx.restore();
  // Head with hair, offset toward facing so direction reads at a glance.
  const hx = p.x + Math.cos(p.face) * 4;
  const hy = p.y - 15 + bob * 0.35 + Math.sin(p.face) * 2;
  ctx.fillStyle = kit.skin;
  ctx.beginPath(); ctx.arc(hx, hy, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kit.hair;
  ctx.beginPath(); ctx.arc(hx, hy - 2.5, 8.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  if (p.stun > 0) text(ctx, '✦', p.x + 13, p.y - 24, 15, '#ffd23f');
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 9, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17202b';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * 4.6, py = Math.sin(a) * 4.6;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + 0.63;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 9.4, Math.sin(a) * 9.4, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, 11, 0, Math.PI * 2); ctx.stroke();
}

function drawScoreboard(ctx, state) {
  const w = 560, x = VIEW.w / 2 - w / 2, y = 22;
  ctx.fillStyle = 'rgba(5,18,32,0.9)';
  rr(ctx, x, y, w, 58, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, 58, 14); ctx.stroke();
  ctx.fillStyle = '#1d7fe0'; rr(ctx, x + 14, y + 12, 150, 34, 8); ctx.fill();
  ctx.fillStyle = '#d92b3a'; rr(ctx, x + w - 164, y + 12, 150, 34, 8); ctx.fill();
  text(ctx, TEAMS[0].short, x + 62, y + 30, 21, '#ffffff');
  text(ctx, TEAMS[1].short, x + w - 62, y + 30, 21, '#ffffff');
  text(ctx, `${state.score[0]} – ${state.score[1]}`, VIEW.w / 2 - 58, y + 30, 32, '#ffffff');
  ctx.fillStyle = '#ffd23f';
  rr(ctx, VIEW.w / 2 + 34, y + 12, 92, 34, 8); ctx.fill();
  text(ctx, clockText(state), VIEW.w / 2 + 80, y + 30, 22, '#14202e');
}

function drawHud(ctx, state) {
  // Stamina and shot charge, bottom-left; controls along the bottom.
  ctx.fillStyle = 'rgba(5,18,32,0.82)';
  rr(ctx, 34, VIEW.h - 64, 300, 46, 10); ctx.fill();
  text(ctx, 'SPRINT', 78, VIEW.h - 41, 13, '#bfe3ff', 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rr(ctx, 140, VIEW.h - 52, 176, 12, 6); ctx.fill();
  ctx.fillStyle = state.stamina > 0.25 ? '#39d98a' : '#ff5964';
  rr(ctx, 140, VIEW.h - 52, 176 * state.stamina, 12, 6); ctx.fill();
  if (state.charging) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    rr(ctx, 140, VIEW.h - 34, 176, 10, 5); ctx.fill();
    ctx.fillStyle = state.charge > 0.85 ? '#ff5964' : '#ffd23f';
    rr(ctx, 140, VIEW.h - 34, 176 * state.charge, 10, 5); ctx.fill();
    text(ctx, 'SHOT', 78, VIEW.h - 28, 13, '#ffe9a8', 'left');
  }
  ctx.fillStyle = 'rgba(5,18,32,0.82)';
  rr(ctx, 356, VIEW.h - 64, 890, 46, 10); ctx.fill();
  text(ctx,
    'WASD move · Shift sprint · E pass · Hold Space/mouse to shoot · Space tackle · Q switch · P pause · M ' +
      (isMuted() ? 'unmute' : 'mute'),
    801, VIEW.h - 41, 15.5, '#eaf4ff');
}

function drawBanner(ctx, state) {
  if (state.bannerT <= 0 || !state.banner) return;
  const scale = state.banner === 'GOAL!' ? 1 + Math.sin(Math.min(1, state.bannerT) * Math.PI) * 0.08 : 1;
  ctx.save();
  ctx.translate(VIEW.w / 2, 238);
  ctx.scale(scale, scale);
  ctx.fillStyle = state.banner === 'GOAL!' ? 'rgba(255,210,63,0.95)' : 'rgba(5,18,32,0.88)';
  rr(ctx, -290, -48, 580, 96, 20); ctx.fill();
  ctx.strokeStyle = state.banner === 'GOAL!' ? '#ffffff' : '#ffd23f';
  ctx.lineWidth = 3;
  rr(ctx, -290, -48, 580, 96, 20); ctx.stroke();
  text(ctx, state.banner, 0, -14, state.banner === 'GOAL!' ? 58 : 42,
    state.banner === 'GOAL!' ? '#7a1020' : '#ffffff');
  if (state.bannerSub) text(ctx, state.bannerSub, 0, 30, 21,
    state.banner === 'GOAL!' ? '#3d0a12' : '#ffe9a8');
  ctx.restore();
}

function drawMenu(ctx, state, time) {
  ctx.fillStyle = 'rgba(4,14,24,0.58)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 760, h = 430, x = VIEW.w / 2 - w / 2, y = 128;
  ctx.fillStyle = 'rgba(6,24,40,0.94)';
  rr(ctx, x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 26); ctx.stroke();
  text(ctx, '⚽ GOLDEN BOOT CUP', VIEW.w / 2, y + 58, 52, '#ffd23f');
  text(ctx, 'Five-a-side soccer · Harbor Azure vs Crimson Comets · 90-minute match', VIEW.w / 2, y + 102, 20, '#d9ecff', 'center', 600);
  text(ctx, 'You control the gold-ringed Azure player. Attack the right-hand goal!', VIEW.w / 2, y + 136, 20, '#ffffff', 'center', 700);
  const lines = [
    'WASD / Arrow keys — move        Shift — sprint',
    'E — pass to a teammate          Q — switch player',
    'Hold Space or mouse — charge shot, release to fire',
    'Space while defending — sliding tackle',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, y + 182 + i * 34, 20, '#bfe3ff', 'center', 600));
  // Difficulty buttons (also keys 1/2/3).
  const labels = [['rookie', '1 ROOKIE'], ['pro', '2 PRO'], ['legend', '3 LEGEND']];
  labels.forEach(([key, label], i) => {
    const bx = VIEW.w / 2 - 270 + i * 190;
    const selected = state.difficulty === key;
    ctx.fillStyle = selected ? '#ffd23f' : 'rgba(255,255,255,0.12)';
    rr(ctx, bx, y + 322, 170, 44, 12); ctx.fill();
    text(ctx, label, bx + 85, y + 345, 19, selected ? '#14202e' : '#ffffff');
  });
  const pulse = 1 + Math.sin(time * 4) * 0.025;
  ctx.save();
  ctx.translate(VIEW.w / 2, y + h - 6);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#1d7fe0';
  rr(ctx, -170, -30, 340, 60, 16); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
  rr(ctx, -170, -30, 340, 60, 16); ctx.stroke();
  text(ctx, '▶  KICK OFF  (Enter)', 0, 1, 25, '#ffffff');
  ctx.restore();
}

function drawFulltime(ctx, state) {
  ctx.fillStyle = 'rgba(4,14,24,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 720, h = 400, x = VIEW.w / 2 - w / 2, y = 142;
  ctx.fillStyle = 'rgba(6,24,40,0.95)';
  rr(ctx, x, y, w, h, 26); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 26); ctx.stroke();
  text(ctx, 'FULL TIME', VIEW.w / 2, y + 52, 44, '#ffd23f');
  text(ctx, `${TEAMS[0].name}  ${state.score[0]} – ${state.score[1]}  ${TEAMS[1].name}`,
    VIEW.w / 2, y + 108, 30, '#ffffff');
  text(ctx, resultText(state), VIEW.w / 2, y + 152, 24, '#ffe9a8');
  const possTotal = Math.max(1, state.stats.possession[0] + state.stats.possession[1]);
  const poss = Math.round((state.stats.possession[0] / possTotal) * 100);
  const rows = [
    ['Shots', state.stats.shots[0], state.stats.shots[1]],
    ['Possession', `${poss}%`, `${100 - poss}%`],
    ['Tackles won', state.stats.tackles[0], state.stats.tackles[1]],
  ];
  rows.forEach(([label, a, b], i) => {
    const ry = y + 205 + i * 42;
    text(ctx, String(a), VIEW.w / 2 - 190, ry, 24, '#7cc4ff');
    text(ctx, label, VIEW.w / 2, ry, 20, '#d9ecff', 'center', 600);
    text(ctx, String(b), VIEW.w / 2 + 190, ry, 24, '#ff9aa4');
  });
  ctx.fillStyle = '#1d7fe0';
  rr(ctx, VIEW.w / 2 - 190, y + h - 58, 380, 48, 14); ctx.fill();
  text(ctx, '↻  PLAY AGAIN  (Enter / R)', VIEW.w / 2, y + h - 33, 22, '#ffffff');
}

export function render(ctx, state, time) {
  drawStands(ctx, time);
  drawPitch(ctx);
  drawGoals(ctx);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, state, time);
  drawBall(ctx, state.ball);
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = `hsl(${c.hue} 90% 62%)`;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  drawScoreboard(ctx, state);
  if (state.phase === 'play' || state.phase === 'goal') drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.paused && state.phase === 'play') {
    ctx.fillStyle = 'rgba(4,14,24,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'PAUSED', VIEW.w / 2, VIEW.h / 2 - 16, 54, '#ffffff');
    text(ctx, 'Press P to resume', VIEW.w / 2, VIEW.h / 2 + 34, 22, '#d9ecff', 'center', 600);
  }
  if (state.phase === 'menu') drawMenu(ctx, state, time);
  if (state.phase === 'fulltime') drawFulltime(ctx, state);
}
