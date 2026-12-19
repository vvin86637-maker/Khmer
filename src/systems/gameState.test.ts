import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldAutostartFromUrl, transitionGameState } from './GameStateMachine';
import { sanitizeSettings } from './SettingsManager';

test('game state transitions follow valid menu/gameplay flow', () => {
  assert.equal(transitionGameState('title', 'NEW_GAME'), 'playing');
  assert.equal(transitionGameState('playing', 'PAUSE'), 'paused');
  assert.equal(transitionGameState('paused', 'RESUME'), 'playing');
  assert.equal(transitionGameState('paused', 'EXIT_TO_TITLE'), 'title');
  assert.equal(transitionGameState('playing', 'GAME_OVER'), 'gameover');
  assert.equal(transitionGameState('gameover', 'RETRY'), 'playing');
  assert.equal(transitionGameState('gameover', 'EXIT_TO_TITLE'), 'title');
  assert.equal(transitionGameState('title', 'EXIT_APP'), 'exited');
  assert.equal(transitionGameState('exited', 'RETURN_FROM_EXIT'), 'title');
});

test('autostart query parameter parses cleanly', () => {
  assert.equal(shouldAutostartFromUrl('?autostart=1'), true);
  assert.equal(shouldAutostartFromUrl('?autostart=0'), false);
  assert.equal(shouldAutostartFromUrl(''), false);
});

test('sanitizeSettings clamps out-of-range numeric inputs and migrates legacy presets', () => {
  const clean = sanitizeSettings({
    graphicsQuality: 'ultra' as never,
    difficulty: 'impossible' as never,
    audioVolume: 9.5,
    lookSensitivity: -2,
    cameraDistance: 12,
    fogDensity: 10,
    controlMode: 'gamepad' as never,
  });

  assert.equal(clean.audioVolume, 1);
  assert.equal(clean.lookSensitivity, 0.3);
  assert.equal(clean.cameraDistance, 5.2);
  assert.equal(clean.fogDensity, 0.042);
  assert.equal(clean.controlMode, 'auto');
  assert.equal(clean.graphicsQuality, 'medium');
  assert.equal(clean.difficulty, 'normal');

  const nightmareDiff = sanitizeSettings({ difficulty: 'nightmare' });
  assert.equal(nightmareDiff.difficulty, 'nightmare');

  const hardDiff = sanitizeSettings({ difficulty: 'hard' });
  assert.equal(hardDiff.difficulty, 'hard');

  const migratedLow = sanitizeSettings({ graphicsQuality: 'mobile' as never });
  assert.equal(migratedLow.graphicsQuality, 'low');

  const migratedMed = sanitizeSettings({ graphicsQuality: 'balanced' as never });
  assert.equal(migratedMed.graphicsQuality, 'medium');
});

