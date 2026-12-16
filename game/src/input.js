// Harbour Lights 2: mouse and keyboard input. Mouse clicks are translated
// from window pixels into the fixed 1280x720 field (the canvas is scaled to
// fit), so a click lands on the same picture spot at any window size. The
// hint button in the footer is also clickable. Keyboard: H hint, R restart,
// 1/2/3 jump to a level, M mute, Space/Enter start or continue.
import { FOOTER } from './config.js';

export function createInput(canvas, world, audio, onScreenChange) {
  function fieldPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function hintButtonAt(x, y) {
    return x >= 24 && x <= 194 && y >= FOOTER.y + 24 && y <= FOOTER.y + 68;
  }

  function click(event) {
    const { x, y } = fieldPoint(event);
    const { state } = world;
    // On the overlay screens a click anywhere continues; in play it either
    // takes a hint or tests the picture the player clicked on.
    if (state.screen === 'title') {
      world.startGame();
      onScreenChange('play');
      return;
    }
    if (state.screen === 'clear') {
      world.nextLevel();
      onScreenChange('play');
      return;
    }
    if (state.screen === 'timeup') {
      world.retryLevel();
      onScreenChange('play');
      return;
    }
    if (state.screen === 'allclear') {
      world.startGame();
      onScreenChange('play');
      return;
    }
    if (hintButtonAt(x, y)) {
      world.hint();
      audio.playHint();
      return;
    }
    const result = world.click(x, y);
    if (result & 1) audio.playFound();
    else if (result & 2) audio.playWrong();
    if (result & 4) audio.playClear();
  }

  function key(event) {
    const { state } = world;
    const k = event.key.toLowerCase();
    if (k === ' ' || k === 'enter') {
      event.preventDefault();
      if (state.screen === 'title' || state.screen === 'allclear') {
        world.startGame();
        onScreenChange('play');
      } else if (state.screen === 'clear') {
        world.nextLevel();
        onScreenChange('play');
      } else if (state.screen === 'timeup') {
        world.retryLevel();
        onScreenChange('play');
      }
      return;
    }
    if (k === 'h') {
      world.hint();
      audio.playHint();
      return;
    }
    if (k === 'r') {
      if (state.screen === 'play' || state.screen === 'timeup') {
        world.retryLevel();
        onScreenChange('play');
      }
      return;
    }
    if (k === 'm') {
      audio.toggleMute();
      return;
    }
    if (k === '1' || k === '2' || k === '3') {
      const level = Number(k) - 1;
      if (state.cleared[level] || level === 0 || state.level === level) {
        world.startLevel(level);
        onScreenChange('play');
      }
    }
  }

  canvas.addEventListener('click', click);
  window.addEventListener('keydown', key);
  return { click, key };
}
