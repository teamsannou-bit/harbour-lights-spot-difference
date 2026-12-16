// game.js — State, scoring, combo multiplier, timer, tools and the Forger's Log.
import { SCENES } from './scenes.js';
import { drawPanels, clickToPanelPoint } from './render.js';
import { playFindSound, playMissSound, playClearSound, playToolSound } from './audio.js';

export const SCENE_TIME = 300; // v5: 90 differences need 5 minutes per painting

export function createGame(canvas, ui) {
  const state = {
    status: 'title', // title | play | sceneClear | done
    sceneIndex: 0,
    found: new Set(),
    foundOrder: [],
    score: 0,
    combo: 0,
    bestCombo: 0,
    timeLeft: SCENE_TIME,
    timerId: null,
    frozen: false, // shot presets freeze the clock for screenshots
    loupe: { active: false, cooldownUntil: 0, pos: null },
    uv: { active: false, cooldownUntil: 0, target: null },
    hint: { active: false, cooldownUntil: 0, target: null },
    particles: [],
    popups: [],
    totalFound: 0,
    misses: 0,
    muted: false,
    raf: 0,
    lastTick: 0,
  };

  const scene = () => SCENES[state.sceneIndex];
  const multiplier = () => (state.combo >= 5 ? 3 : state.combo >= 3 ? 2 : 1);
  const remaining = () => scene().diffs.length - state.found.size;

  function now() { return performance.now(); }

  function startScene(index) {
    state.sceneIndex = index;
    state.found = new Set();
    state.foundOrder = [];
    state.timeLeft = SCENE_TIME;
    state.loupe.active = false; state.uv.active = false; state.hint.active = false;
    state.status = 'play';
    // v4 fix: finishGallery() clears the timer interval, so a replay (or a
    // scene started after a finished gallery) would otherwise run with a
    // dead clock. Restart it here; startTimer() clears any old interval first.
    startTimer();
    ui.showScreen('play');
    renderHud();
    renderLog();
  }

  function startGame() {
    state.score = 0; state.combo = 0; state.bestCombo = 0;
    state.totalFound = 0; state.misses = 0;
    startScene(0);
    ui.showScreen('play');
  }

  function tick() {
    if (state.status !== 'play' || state.frozen) return;
    state.timeLeft -= 1;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endScene(false);
      return;
    }
    renderHud();
  }

  function startTimer() {
    clearInterval(state.timerId);
    state.timerId = setInterval(tick, 1000);
  }

  function endScene(cleared) {
    if (cleared) {
      const bonus = state.timeLeft * 10;
      state.score += bonus;
      playClearSound(state.muted);
      state.popups.push({ text: `TIME BONUS +${bonus}`, x: 640, y: 60, life: 1 });
      ui.flashMessage(`Scene complete!  Time bonus +${bonus}`);
    } else {
      ui.flashMessage(`Time up — the forger slips away this time…`);
    }
    state.status = 'sceneClear';
    renderHud();
    setTimeout(() => {
      if (state.sceneIndex + 1 < SCENES.length) {
        startScene(state.sceneIndex + 1);
      } else {
        finishGallery();
      }
    }, state.frozen ? 60000 : 2200);
  }

  function finishGallery() {
    state.status = 'done';
    clearInterval(state.timerId);
    ui.showScreen('done');
    renderHud();
  }

  function burst(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3;
      state.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        life: 1, size: 2 + Math.random() * 3, color: Math.random() < 0.5 ? '#ffd94d' : '#ff8c42',
      });
    }
  }

  function handleClick(clientX, clientY) {
    if (state.status !== 'play') return;
    const pt = clickToPanelPoint(canvas, clientX, clientY);
    if (!pt) return;
    const hit = scene().diffs.find((d) => !state.found.has(d.id) &&
      Math.hypot(d.x - pt.x, d.y - pt.y) <= d.r + 10);
    if (hit) {
      state.found.add(hit.id);
      state.foundOrder.push(hit.id);
      state.totalFound += 1;
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const pts = 100 * multiplier();
      state.score += pts;
      burst(pt.panelX, pt.panelY);
      state.popups.push({ text: `+${pts}  ×${multiplier()}`, x: pt.panelX, y: pt.panelY - 30, life: 1 });
      playFindSound(state.muted);
      renderLog();
      renderHud();
      if (state.found.size === scene().diffs.length) endScene(true);
    } else {
      state.misses += 1;
      state.combo = 0;
      playMissSound(state.muted);
      ui.flashMessage('Not a forgery mark — combo reset!');
      canvas.classList.add('shake');
      setTimeout(() => canvas.classList.remove('shake'), 300);
      renderHud();
    }
  }

  function useTool(kind) {
    if (state.status !== 'play') return;
    const t = now();
    const unfound = scene().diffs.filter((d) => !state.found.has(d.id));
    if (unfound.length === 0) return;
    if (kind === 'loupe') {
      if (t < state.loupe.cooldownUntil) return;
      state.loupe.active = !state.loupe.active;
      state.loupe.cooldownUntil = t + 20000;
      playToolSound(state.muted);
      ui.flashMessage(state.loupe.active ? 'Loupe on — move the mouse to inspect!' : 'Loupe away.');
    }
    if (kind === 'uv') {
      if (t < state.uv.cooldownUntil || state.uv.active) return;
      state.uv.active = true;
      state.uv.target = unfound[Math.floor(Math.random() * unfound.length)];
      state.uv.cooldownUntil = t + 30000;
      playToolSound(state.muted);
      ui.flashMessage('UV lamp on — something glows where the forger slipped…');
      setTimeout(() => { state.uv.active = false; }, 5000);
    }
    if (kind === 'hint') {
      if (t < state.hint.cooldownUntil || state.hint.active) return;
      state.hint.active = true;
      state.hint.target = unfound[Math.floor(Math.random() * unfound.length)];
      state.hint.cooldownUntil = t + 15000;
      playToolSound(state.muted);
      setTimeout(() => { state.hint.active = false; }, 4000);
    }
    renderHud();
  }

  function cooldownText(until) {
    const s = Math.max(0, Math.ceil((until - now()) / 1000));
    return s > 0 ? ` (${s}s)` : ' — ready';
  }

  function renderHud() {
    const s = scene();
    ui.score.textContent = String(state.score).padStart(6, '0');
    ui.multiplier.textContent = `×${multiplier()}`;
    ui.multiplier.classList.toggle('hot', multiplier() > 1);
    const mm = String(Math.floor(state.timeLeft / 60)).padStart(1, '0');
    const ss = String(state.timeLeft % 60).padStart(2, '0');
    ui.timer.textContent = `${mm}:${ss}`;
    ui.timer.classList.toggle('low', state.timeLeft <= 30 && state.status === 'play');
    ui.counter.textContent = `FOUND ${state.found.size} / ${s.diffs.length}  ·  REMAINING ${remaining()}  ·  GALLERY ${state.totalFound} / 90`;
    ui.sceneName.textContent = `No.${state.sceneIndex + 1} — ${s.title}  ${s.jp}`;
    ui.sceneSub.textContent = `${s.sub} · ${s.story}`;
    ui.combo.textContent = state.combo > 1 ? `COMBO ${state.combo}` : '';
    ui.loupeBtn.textContent = `🔍 Loupe${state.loupe.active ? ' ON' : cooldownText(state.loupe.cooldownUntil)}`;
    ui.uvBtn.textContent = `💡 UV Lamp${state.uv.active ? ' ON' : cooldownText(state.uv.cooldownUntil)}`;
    ui.hintBtn.textContent = `✦ Hint${state.hint.active ? ' ON' : cooldownText(state.hint.cooldownUntil)}`;
    ui.progress.innerHTML = SCENES.map((sc, i) => {
      const cls = i < state.sceneIndex || state.status === 'done' ? 'done' : i === state.sceneIndex ? 'current' : '';
      const mark = i < state.sceneIndex || state.status === 'done' ? '✓ ' : '';
      return `<span class="frame ${cls}">${mark}${sc.jp}</span>`;
    }).join('');
    if (state.status === 'done') {
      const found = state.totalFound;
      const rank = found === 90 ? 'S — MASTER APPRAISER' : found >= 75 ? 'A — SHARP EYE' : found >= 60 ? 'B — KEEN EYE' : 'C — APPRENTICE';
      ui.finalScore.textContent = String(state.score).padStart(6, '0');
      ui.finalFound.textContent = `${found} / 90 differences unmasked`;
      ui.finalRank.textContent = rank;
      ui.finalCombo.textContent = `Best combo ×${state.bestCombo} · Misses ${state.misses}`;
    }
  }

  function renderLog() {
    const entries = state.foundOrder.map((id, i) => {
      const d = scene().diffs.find((x) => x.id === id);
      return `<div class="log-entry"><span class="log-num">${i + 1}</span><div><b>${d.name}</b> <span class="jp">${d.jp}</span><br><span class="note">${d.note}</span></div></div>`;
    });
    ui.log.innerHTML = entries.length > 0
      ? entries.join('')
      : '<div class="log-empty">No forgery marks unmasked yet — click a difference on either panel.</div>';
    ui.logCount.textContent = `FORGER'S LOG — ${state.foundOrder.length} entries`;
  }

  function frame(t) {
    const dt = Math.min(50, t - (state.lastTick || t));
    state.lastTick = t;
    for (const p of state.particles) {
      p.x += p.vx * dt / 16; p.y += p.vy * dt / 16; p.vy += 0.08; p.life -= 0.02;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const p of state.popups) { p.y -= 0.6; p.life -= 0.015; }
    state.popups = state.popups.filter((p) => p.life > 0);
    if (state.status === 'play' || state.status === 'sceneClear') {
      drawPanels(canvas, scene(), state.found, {
        particles: state.particles,
        popups: state.popups,
        loupeActive: state.loupe.active,
        loupePos: state.loupe.pos,
        uvActive: state.uv.active,
        uvTarget: state.uv.target,
        hintActive: state.hint.active,
        hintTarget: state.hint.target,
      });
    }
    state.raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    cancelAnimationFrame(state.raf);
    state.raf = requestAnimationFrame(frame);
    startTimer();
  }

  function setLoupePos(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    state.loupe.pos = {
      x: ((clientX - r.left) / r.width) * 1280,
      y: ((clientY - r.top) / r.height) * 440,
    };
  }

  return {
    state, startGame, startScene, handleClick, useTool, renderHud, renderLog,
    startLoop, setLoupePos,
    scene, multiplier, remaining,
  };
}
