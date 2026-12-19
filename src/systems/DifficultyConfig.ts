export type DifficultyLevel = 'easy' | 'normal' | 'hard' | 'nightmare';

export interface DifficultyTuning {
  level: DifficultyLevel;
  label: string;
  speedMult: number;
  detectionRangeMult: number;
  hearingRangeMult: number;
  damageMult: number;
  searchDurationMult: number;
  attackCooldownMult: number;
  calmRegenRate: number; // HP/sec when calm outdoors
  calmRegenCap: number;
  calmRegenDelaySec: number;
  batteryDrainMult: number;
}

const DIFFICULTY_PRESETS: Record<DifficultyLevel, DifficultyTuning> = {
  easy: {
    level: 'easy',
    label: 'Easy',
    speedMult: 0.82,
    detectionRangeMult: 0.76,
    hearingRangeMult: 0.72,
    damageMult: 0.65,
    searchDurationMult: 0.75,
    attackCooldownMult: 1.32,
    calmRegenRate: 2.2,
    calmRegenCap: 100,
    calmRegenDelaySec: 8.0,
    batteryDrainMult: 0.7,
  },
  normal: {
    level: 'normal',
    label: 'Normal',
    speedMult: 1.0,
    detectionRangeMult: 1.0,
    hearingRangeMult: 1.0,
    damageMult: 1.0,
    searchDurationMult: 1.0,
    attackCooldownMult: 1.0,
    calmRegenRate: 1.1,
    calmRegenCap: 75,
    calmRegenDelaySec: 15.0,
    batteryDrainMult: 1.0,
  },
  hard: {
    level: 'hard',
    label: 'Hard',
    speedMult: 1.16,
    detectionRangeMult: 1.28,
    hearingRangeMult: 1.32,
    damageMult: 1.38,
    searchDurationMult: 1.35,
    attackCooldownMult: 0.8,
    calmRegenRate: 0,
    calmRegenCap: 0,
    calmRegenDelaySec: 999,
    batteryDrainMult: 1.2,
  },
  nightmare: {
    level: 'nightmare',
    label: 'Nightmare',
    speedMult: 1.28,
    detectionRangeMult: 1.45,
    hearingRangeMult: 1.5,
    damageMult: 1.75,
    searchDurationMult: 1.55,
    attackCooldownMult: 0.68,
    calmRegenRate: 0,
    calmRegenCap: 0,
    calmRegenDelaySec: 999,
    batteryDrainMult: 1.38,
  },
};

export function normalizeDifficulty(raw: unknown, fallback: DifficultyLevel = 'normal'): DifficultyLevel {
  if (raw === 'easy' || raw === 'normal' || raw === 'hard' || raw === 'nightmare') return raw;
  return fallback;
}

export function getDifficultyTuning(level: DifficultyLevel): DifficultyTuning {
  return DIFFICULTY_PRESETS[level];
}
