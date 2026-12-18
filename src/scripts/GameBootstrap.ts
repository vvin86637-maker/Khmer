import { AmbientHorrorAudio } from '../audio/AmbientHorrorAudio';
import { InputManager } from '../gameplay/InputManager';
import { type EngineCallbacks, SceneManager } from '../scenes/SceneManager';
import type { GameSettings } from '../systems/SettingsManager';

export interface GameRuntimeHandle {
  sceneManager: SceneManager;
  input: InputManager;
  audio: AmbientHorrorAudio;
  dispose: () => void;
}

export function bootstrapGameRuntime(
  container: HTMLElement,
  settings: GameSettings,
  callbacks: EngineCallbacks,
): GameRuntimeHandle {
  const input = new InputManager();
  const audio = new AmbientHorrorAudio();
  audio.setVolume(settings.audioVolume, settings.muted);

  const sceneManager = new SceneManager(container, input, audio, settings, callbacks);

  return {
    sceneManager,
    input,
    audio,
    dispose: () => {
      sceneManager.dispose();
      audio.dispose();
    },
  };
}
