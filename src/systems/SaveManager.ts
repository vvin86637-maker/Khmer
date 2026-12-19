import { normalizeDifficulty, type DifficultyLevel } from './DifficultyConfig';
import type { CameraMode, PlayerInventory } from './playerState';

export interface SaveGameData {
  version: 1;
  savedAtIso: string;
  difficulty: DifficultyLevel;
  zoneLabel: string;
  runElapsedSec: number;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    floorY: number;
    isUnderground: boolean;
    isCrouched: boolean;
    cameraMode: CameraMode;
    flashlightOn: boolean;
    health: number;
    stamina: number;
    flashlightBattery: number;
  };
  inventory: PlayerInventory;
  collectedPickups: string[];
  discoveredClues: string[];
  unlockedDoors: string[];
  completedMissions: string[];
  chapterIndex: number;
  storyCompleted: boolean;
}

export interface SaveGameSummary {
  savedAtIso: string;
  zoneLabel: string;
  chapterIndex: number;
  health: number;
  difficulty: DifficultyLevel;
  storyCompleted: boolean;
}

const SAVE_STORAGE_KEY = 'haunted_khmer_village_save_v1';

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const val = raw[i];
    if (typeof val === 'string' && val.length > 0 && val.length <= 64 && !seen.has(val)) {
      seen.add(val);
      out.push(val);
    }
  }
  return out;
}

export function sanitizeSaveGameData(raw: unknown): SaveGameData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1 || !obj.player || typeof obj.player !== 'object') return null;

  const p = obj.player as Record<string, unknown>;
  if (!isFiniteNum(p.x) || !isFiniteNum(p.z) || !isFiniteNum(p.yaw)) return null;

  const invRaw = (obj.inventory && typeof obj.inventory === 'object'
    ? obj.inventory
    : {}) as Record<string, unknown>;

  const clamp = (v: unknown, min: number, max: number, fallback: number) =>
    isFiniteNum(v) ? Math.max(min, Math.min(max, v)) : fallback;

  const floorY = clamp(p.floorY, -8, 12, 0);
  const health = clamp(p.health, 1, 100, 100);
  const stamina = clamp(p.stamina, 0, 100, 100);
  const battery = clamp(p.flashlightBattery, 0, 100, 100);

  return {
    version: 1,
    savedAtIso: typeof obj.savedAtIso === 'string' ? obj.savedAtIso : new Date().toISOString(),
    difficulty: normalizeDifficulty(obj.difficulty, 'normal'),
    zoneLabel: typeof obj.zoneLabel === 'string' && obj.zoneLabel.trim() ? obj.zoneLabel : 'Cambodian Village',
    runElapsedSec: clamp(obj.runElapsedSec, 0, 86400, 0),
    player: {
      x: clamp(p.x, -110, 110, 0),
      y: clamp(p.y, -8, 15, floorY),
      z: clamp(p.z, -110, 110, 22),
      yaw: p.yaw,
      pitch: clamp(p.pitch, -1.08, 0.95, -0.14),
      floorY,
      isUnderground: typeof p.isUnderground === 'boolean' ? p.isUnderground : floorY < -1.65,
      isCrouched: typeof p.isCrouched === 'boolean' ? p.isCrouched : false,
      cameraMode: p.cameraMode === 'first_person' ? 'first_person' : 'third_person',
      flashlightOn: typeof p.flashlightOn === 'boolean' ? p.flashlightOn && battery > 0 : battery > 0,
      health,
      stamina,
      flashlightBattery: battery,
    },
    inventory: {
      batteries: Math.round(clamp(invRaw.batteries, 0, 20, 0)),
      medkits: Math.round(clamp(invRaw.medkits, 0, 20, 0)),
      keys: sanitizeStringArray(invRaw.keys),
      documents: sanitizeStringArray(invRaw.documents),
    },
    collectedPickups: sanitizeStringArray(obj.collectedPickups),
    discoveredClues: sanitizeStringArray(obj.discoveredClues),
    unlockedDoors: sanitizeStringArray(obj.unlockedDoors),
    completedMissions: sanitizeStringArray(obj.completedMissions),
    chapterIndex: Math.round(clamp(obj.chapterIndex, 1, 3, 1)),
    storyCompleted: typeof obj.storyCompleted === 'boolean' ? obj.storyCompleted : false,
  };
}

export function saveGameToStorage(
  data: SaveGameData,
  storage?: Pick<Storage, 'setItem'>,
): boolean {
  const clean = sanitizeSaveGameData(data);
  if (!clean) return false;
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!target) return false;
  try {
    target.setItem(SAVE_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromStorage(
  storage?: Pick<Storage, 'getItem'>,
): SaveGameData | null {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!target) return null;
  try {
    const raw = target.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeSaveGameData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function hasSavedGame(storage?: Pick<Storage, 'getItem'>): boolean {
  return loadGameFromStorage(storage) !== null;
}

export function getSavedGameSummary(storage?: Pick<Storage, 'getItem'>): SaveGameSummary | null {
  const data = loadGameFromStorage(storage);
  if (!data) return null;
  return {
    savedAtIso: data.savedAtIso,
    zoneLabel: data.zoneLabel,
    chapterIndex: data.chapterIndex,
    health: Math.round(data.player.health),
    difficulty: data.difficulty,
    storyCompleted: data.storyCompleted,
  };
}

export function clearSavedGame(storage?: Pick<Storage, 'removeItem'>): void {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!target) return;
  try {
    target.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage removal failure.
  }
}
