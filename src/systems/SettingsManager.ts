import {
  detectTouchEnvironment,
  type GraphicsQuality,
  normalizeGraphicsQuality,
} from '../android/androidConfig';
import type { TimeCycleMode, WeatherMode } from './atmosphereMath';
import { type DifficultyLevel, normalizeDifficulty } from './DifficultyConfig';

export type ControlMode = 'auto' | 'desktop' | 'touch';

export interface GameSettings {
  difficulty: DifficultyLevel;
  graphicsQuality: GraphicsQuality;
  audioVolume: number; // 0..1
  muted: boolean;
  lookSensitivity: number; // 0.3..2.5
  cameraDistance: number; // 2.4..5.2
  fogDensity: number; // 0.012..0.042
  controlMode: ControlMode;
  timeCycleMode: TimeCycleMode;
  weatherMode: WeatherMode;
}

const STORAGE_KEY = 'haunted_khmer_village_settings_v2';

export function getDefaultSettings(): GameSettings {
  const isTouch = detectTouchEnvironment();
  return {
    difficulty: 'normal',
    graphicsQuality: isTouch ? 'low' : 'medium',
    audioVolume: 0.7,
    muted: false,
    lookSensitivity: 1.0,
    cameraDistance: 3.4,
    fogDensity: 0.022,
    controlMode: 'auto',
    timeCycleMode: 'auto',
    weatherMode: 'auto',
  };
}

export function sanitizeSettings(raw: Partial<GameSettings>): GameSettings {
  const defaults = getDefaultSettings();
  const validQuality = normalizeGraphicsQuality(raw.graphicsQuality, defaults.graphicsQuality);
  const validDifficulty = normalizeDifficulty(raw.difficulty, defaults.difficulty);

  const validControl: ControlMode =
    raw.controlMode === 'auto' ||
    raw.controlMode === 'desktop' ||
    raw.controlMode === 'touch'
      ? raw.controlMode
      : defaults.controlMode;

  const validTimeMode: TimeCycleMode =
    raw.timeCycleMode === 'auto' ||
    raw.timeCycleMode === 'night' ||
    raw.timeCycleMode === 'dawn' ||
    raw.timeCycleMode === 'day' ||
    raw.timeCycleMode === 'dusk'
      ? raw.timeCycleMode
      : defaults.timeCycleMode;

  const validWeatherMode: WeatherMode =
    raw.weatherMode === 'auto' ||
    raw.weatherMode === 'clear' ||
    raw.weatherMode === 'rain' ||
    raw.weatherMode === 'storm'
      ? raw.weatherMode
      : defaults.weatherMode;

  const clamp = (n: unknown, min: number, max: number, fallback: number) => {
    if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  return {
    difficulty: validDifficulty,
    graphicsQuality: validQuality,
    audioVolume: clamp(raw.audioVolume, 0, 1, defaults.audioVolume),
    muted: typeof raw.muted === 'boolean' ? raw.muted : defaults.muted,
    lookSensitivity: clamp(raw.lookSensitivity, 0.3, 2.5, defaults.lookSensitivity),
    cameraDistance: clamp(raw.cameraDistance, 2.4, 5.2, defaults.cameraDistance),
    fogDensity: clamp(raw.fogDensity, 0.012, 0.042, defaults.fogDensity),
    controlMode: validControl,
    timeCycleMode: validTimeMode,
    weatherMode: validWeatherMode,
  };
}

export function loadSettings(): GameSettings {
  if (typeof localStorage === 'undefined') return getDefaultSettings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSettings();
    return sanitizeSettings(JSON.parse(raw) as Partial<GameSettings>);
  } catch {
    return getDefaultSettings();
  }
}

export function saveSettings(settings: GameSettings): GameSettings {
  const clean = sanitizeSettings(settings);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors.
    }
  }
  return clean;
}
