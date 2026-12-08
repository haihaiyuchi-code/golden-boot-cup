// Golden Boot Cup entry point: keyboard + mouse input, the game loop,
// sound cues for match events, and deterministic ?shot= scenes used for
// the hand-in screenshots.

import { VIEW, createMatch, startMatch, setDifficulty, updateMatch, setupShot } from './match.js';
import { render } from './render.js';
import {
  unlockAudio, toggleMute, playKick, playPass, playTackle, playPost,
  playWhistle, playGoal, playClick, playSave,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = createMatch('pro');
if (shot) setupShot(state, shot);

const keys = new Set();
const pressed = new Set();
let mouse = { x: VIEW.w * 0.78, y: VIEW.h / 2, down: false, released: false };
let suppressShoot = false;

function announce(message) { status.textContent = message; }

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2;
  const oy = (rect.height - VIEW.h * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VIEW.w * dpr);
  canvas.height = Math.round(VIEW.h * dpr);
}
fitCanvas();
addEventListener('resize', fitCanvas);

function beginMatch() {
  unlockAudio();
  startMatch(state);
  playWhistle(false);
  announce('Kick off. Harbor Azure attack the right-hand goal.');
}

function handleMenuClick(point) {
  // Difficulty buttons drawn by render.js.
  const labels = ['rookie', 'pro', 'legend'];
  labels.forEach((key, i) => {
    const bx = VIEW.w / 2 - 270 + i * 190;
    if (point.x >= bx && point.x <= bx + 170 && point.y >= 450 && point.y <= 494) {
      setDifficulty(state, key);
      playClick();
      announce(`Difficulty ${key}`);
    }
  });
  if (point.x >= VIEW.w / 2 - 170 && point.x <= VIEW.w / 2 + 170 &&
      point.y >= 522 && point.y <= 582) beginMatch();
}

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) event.preventDefault();
  if (!keys.has(key)) pressed.add(key);
  keys.add(key);
  unlockAudio();
  if (state.phase === 'menu') {
    if (key === '1') setDifficulty(state, 'rookie');
    if (key === '2') setDifficulty(state, 'pro');
    if (key === '3') setDifficulty(state, 'legend');
    if (key === 'enter' || key === ' ') {
      beginMatch();
      if (key === ' ') suppressShoot = true;
    }
  } else if (state.phase === 'fulltime') {
    if (key === 'enter' || key === 'r') beginMatch();
  } else {
    if (key === 'p' || key === 'escape') state.paused = !state.paused;
    if (key === 'r') beginMatch();
  }
  if (key === 'm') announce(toggleMute() ? 'Sound off' : 'Sound on');
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); mouse.down = false; });

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  mouse.x = point.x; mouse.y = point.y;
});
canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  const point = canvasPoint(event);
  mouse.x = point.x; mouse.y = point.y;
  if (state.phase === 'menu') { handleMenuClick(point); return; }
  if (state.phase === 'fulltime') {
    if (point.x >= VIEW.w / 2 - 190 && point.x <= VIEW.w / 2 + 190 &&
        point.y >= 484 && point.y <= 532) beginMatch();
    return;
  }
  mouse.down = true;
});
addEventListener('pointerup', () => {
  if (mouse.down) mouse.released = true;
  mouse.down = false;
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

function readInput() {
  let mx = 0, my = 0;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  const active = state.players[state.activeId];
  const aimRaw = { x: mouse.x - active.x, y: mouse.y - active.y };
  const aimLen = Math.hypot(aimRaw.x, aimRaw.y);
  const aim = aimLen > 24 ? { x: aimRaw.x / aimLen, y: aimRaw.y / aimLen } : null;
  const owner = state.ball.owner != null ? state.players[state.ball.owner] : null;
  const iHaveBall = owner && owner.id === active.id;
  const shootHeld = iHaveBall && ((keys.has(' ') && !suppressShoot) || mouse.down);
  const shootReleased = iHaveBall && (pressed.has('__shoot_release') || mouse.released);
  const input = {
    mx, my,
    sprint: keys.has('shift'),
    passPressed: pressed.has('e') || pressed.has('j'),
    tacklePressed: !iHaveBall && (pressed.has(' ') || pressed.has('k')),
    switchPressed: pressed.has('q') || pressed.has('tab'),
    shootHeld,
    shootReleased,
    aim,
  };
  return input;
}

// Space release needs an edge even though keyup removes it from `keys`.
addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    if (suppressShoot) suppressShoot = false;
    else pressed.add('__shoot_release');
  }
});

function playEvents(events) {
  for (const event of events) {
    if (event === 'pass') playPass();
    else if (event === 'shoot') playKick(0.85);
    else if (event === 'tackle') playTackle();
    else if (event === 'post') playPost();
    else if (event === 'save') playSave();
    else if (event === 'whistle') playWhistle(false);
    else if (event === 'goal') {
      playGoal();
      announce(`Goal. Score ${state.score[0]} to ${state.score[1]}.`);
    } else if (event === 'fulltime') {
      playWhistle(true);
      announce(`Full time. Final score ${state.score[0]} to ${state.score[1]}.`);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) {
    const events = updateMatch(state, readInput(), dt);
    playEvents(events);
    pressed.clear();
    mouse.released = false;
  }
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h) * dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07182b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  render(ctx, state, shot ? 1.25 : now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
