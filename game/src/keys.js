// Mouse and keyboard, kept apart from the rules: this module only turns
// browser events into plain intents ({type: 'click'|'hint'|'restart'|
// 'start'|'next'|'level'|'mute', ...}) and hands them to a callback the
// main loop owns. Held keys are not needed — every action is one press.

import { pickHint, pickPanel } from './paint.js';

export function wireInput(canvas, onIntent) {
  const fire = (intent) => onIntent(intent);

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const hit = pickPanel(canvas, event.clientX, event.clientY);
    if (hit) {
      fire({ type: 'click', x: hit.x, y: hit.y });
      return;
    }
    if (pickHint(event.clientX, event.clientY, canvas)) {
      fire({ type: 'hint' });
      return;
    }
    fire({ type: 'start' });
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    switch (event.code) {
      case 'KeyH':
        fire({ type: 'hint' });
        break;
      case 'KeyR':
        fire({ type: 'restart' });
        break;
      case 'KeyM':
        fire({ type: 'mute' });
        break;
      case 'Space':
      case 'Enter':
        fire({ type: 'start' });
        event.preventDefault();
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3': {
        const level = Number(event.code.slice(-1)) - 1;
        fire({ type: 'level', level });
        break;
      }
      default:
        break;
    }
  });

  // Losing the window mid-click must not leave a stuck state behind:
  // there is no held state here, but a blur still cancels any pending
  // pointer gesture the browser may be tracking.
  window.addEventListener('blur', () => {
    fire({ type: 'blur' });
  });
}
