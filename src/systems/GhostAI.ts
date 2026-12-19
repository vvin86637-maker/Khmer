import type { GraphicsQuality } from '../android/androidConfig';
import { getDifficultyTuning, type DifficultyLevel, type DifficultyTuning } from './DifficultyConfig';
import {
  evaluatePlayerDetection,
  hasLineOfSight2D,
  type PlayerTargetContext,
  steerGhostMovement,
} from './ghostNavigation';
import type { SoundEventBus } from './SoundEventBus';
import type { AabbObstacle, CircleObstacle, WalkableZone } from './terrainMath';
import { getTerrainHeightAt, getWalkableSurfaceHeightAt } from './terrainMath';

export type GhostTypeId =
  | 'village_ghost'
  | 'white_woman'
  | 'forest_shadow'
  | 'temple_guardian'
  | 'underground_entity'
  | 'female_ghost'
  | 'shadow_monster'
  | 'forest_spirit'
  | 'haunted_monk'
  | 'cemetery_ghost';

export type GhostAIState =
  | 'IDLE'
  | 'PATROL'
  | 'INVESTIGATE'
  | 'SUSPICIOUS'
  | 'CHASE'
  | 'ATTACK'
  | 'SEARCH'
  | 'RETREAT'
  | 'RETURN'
  | 'COOLDOWN';

export type GhostBehaviorArchetype =
  | 'house_wanderer'
  | 'darkness_stalker'
  | 'tree_ambusher'
  | 'pagoda_haunt'
  | 'cemetery_guard'
  | 'tunnel_hunter'
  | 'lakeside_specter'
  | 'temple_warden';

export type GhostSpawnMode = 'domain' | 'darkness_stalker' | 'underground';

export interface GhostProfile {
  id: GhostTypeId;
  nameEnglish: string;
  nameKhmer: string;
  behaviorArchetype: GhostBehaviorArchetype;
  spawnMode: GhostSpawnMode;
  spawnTriggerRadius: number;
  despawnRadius: number;
  territoryRadius: number;
  spawnCooldownSec: number;
  isUnderground: boolean;
  canCrossWater: boolean;
  radius: number;
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  retreatSpeed: number;
  visionRange: number;
  fovRadians: number;
  flashlightSensitivity: number;
  flashlightRecoilThresholdSec: number; // >0 causes RETREAT if illuminated up close
  attackRange: number;
  attackWindupSec: number;
  attackDurationSec: number;
  attackDamage: number;
  attackCooldownSec: number;
  chaseMemorySec: number;
  searchDurationSec: number;
  canSupernaturalBlink: boolean;
  spawnCaptionEn: string;
  spawnCaptionKm: string;
  patrolPoints: ReadonlyArray<{ x: number; z: number }>;
  homeCenter: { x: number; z: number };
}

export const GHOST_PROFILES: Record<GhostTypeId, GhostProfile> = {
  village_ghost: {
    id: 'village_ghost',
    nameEnglish: 'The Village Ghost',
    nameKhmer: 'ខ្មោចអ្នកភូមិ',
    behaviorArchetype: 'house_wanderer',
    spawnMode: 'domain',
    spawnTriggerRadius: 48,
    despawnRadius: 62,
    territoryRadius: 42,
    spawnCooldownSec: 12,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.45,
    patrolSpeed: 1.85,
    investigateSpeed: 2.55,
    chaseSpeed: 4.35,
    retreatSpeed: 3.6,
    visionRange: 17.5,
    fovRadians: 2.15,
    flashlightSensitivity: 1.0,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.7,
    attackWindupSec: 0.36,
    attackDurationSec: 0.65,
    attackDamage: 24,
    attackCooldownSec: 2.8,
    chaseMemorySec: 4.5,
    searchDurationSec: 4.5,
    canSupernaturalBlink: true,
    spawnCaptionEn: 'A cold draft rises across the empty village lane...',
    spawnCaptionKm: 'ខ្យល់ត្រជាក់បក់កាត់ផ្លូវភូមិស្ងាត់...',
    homeCenter: { x: 2, z: 4 },
    patrolPoints: [
      { x: 9.5, z: 7.5 },
      { x: 9.5, z: -4.0 },
      { x: -3.0, z: -10.5 },
      { x: -6.5, z: 4.5 },
      { x: -4.0, z: 15.0 },
      { x: 8.5, z: 21.0 },
    ],
  },
  female_ghost: {
    id: 'female_ghost',
    nameEnglish: 'Female Ghost',
    nameKhmer: 'ខ្មោចស្រីផ្ទះបាក់បែក',
    behaviorArchetype: 'house_wanderer',
    spawnMode: 'domain',
    spawnTriggerRadius: 48,
    despawnRadius: 64,
    territoryRadius: 40,
    spawnCooldownSec: 14,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.41,
    patrolSpeed: 1.55,
    investigateSpeed: 2.38,
    chaseSpeed: 4.48,
    retreatSpeed: 3.9,
    visionRange: 18.0,
    fovRadians: 2.2,
    flashlightSensitivity: 1.15,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.72,
    attackWindupSec: 0.35,
    attackDurationSec: 0.64,
    attackDamage: 24,
    attackCooldownSec: 2.75,
    chaseMemorySec: 4.6,
    searchDurationSec: 4.4,
    canSupernaturalBlink: true,
    spawnCaptionEn: 'Soft weeping echoes from the abandoned wooden houses...',
    spawnCaptionKm: 'ឮសំឡេងយំស្រាលៗចេញពីផ្ទះឈើបាក់បែក...',
    homeCenter: { x: -2, z: 2 },
    patrolPoints: [
      { x: -15.5, z: 9.8 },
      { x: -8.5, z: 3.5 },
      { x: 2.0, z: -1.5 },
      { x: 8.5, z: -2.0 },
      { x: 9.2, z: 9.5 },
      { x: -9.5, z: 9.0 },
    ],
  },
  shadow_monster: {
    id: 'shadow_monster',
    nameEnglish: 'Shadow Monster',
    nameKhmer: 'អារក្សស្រមោលងងឹត',
    behaviorArchetype: 'darkness_stalker',
    spawnMode: 'darkness_stalker',
    spawnTriggerRadius: 28,
    despawnRadius: 44,
    territoryRadius: 90,
    spawnCooldownSec: 22,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.48,
    patrolSpeed: 1.38, // slow stalking approach in darkness
    investigateSpeed: 2.95,
    chaseSpeed: 5.18, // rapid ambush burst
    retreatSpeed: 5.0,
    visionRange: 20.5,
    fovRadians: 2.55,
    flashlightSensitivity: 2.1,
    flashlightRecoilThresholdSec: 1.45, // dissolves back to darkness under direct flashlight glare
    attackRange: 1.85,
    attackWindupSec: 0.3,
    attackDurationSec: 0.58,
    attackDamage: 27,
    attackCooldownSec: 2.5,
    chaseMemorySec: 4.8,
    searchDurationSec: 4.5,
    canSupernaturalBlink: false,
    spawnCaptionEn: 'Something dark shifts behind you in the shadows...',
    spawnCaptionKm: 'ស្រមោលខ្មៅកំពុងលបតាមពីក្រោយខ្នងអ្នក...',
    homeCenter: { x: 0, z: 12 },
    patrolPoints: [
      { x: -12.0, z: 18.0 },
      { x: 18.0, z: -16.0 },
      { x: -20.0, z: -18.0 },
      { x: 14.0, z: 22.0 },
    ],
  },
  forest_spirit: {
    id: 'forest_spirit',
    nameEnglish: 'Forest Spirit',
    nameKhmer: 'អ្នកតាព្រៃឈើ',
    behaviorArchetype: 'tree_ambusher',
    spawnMode: 'domain',
    spawnTriggerRadius: 46,
    despawnRadius: 60,
    territoryRadius: 34,
    spawnCooldownSec: 15,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.46,
    patrolSpeed: 1.68,
    investigateSpeed: 2.65,
    chaseSpeed: 4.72,
    retreatSpeed: 4.3,
    visionRange: 18.5,
    fovRadians: 2.3,
    flashlightSensitivity: 1.65,
    flashlightRecoilThresholdSec: 2.35,
    attackRange: 1.82,
    attackWindupSec: 0.36,
    attackDurationSec: 0.64,
    attackDamage: 26,
    attackCooldownSec: 2.7,
    chaseMemorySec: 4.8,
    searchDurationSec: 4.6,
    canSupernaturalBlink: false,
    spawnCaptionEn: 'Branches snap among the dark forest trunks...',
    spawnCaptionKm: 'មែកឈើបាក់ឮសូរក្នុងព្រៃងងឹត...',
    homeCenter: { x: -20, z: -40 },
    patrolPoints: [
      { x: -22.0, z: -42.0 },
      { x: -15.5, z: -48.5 },
      { x: -10.5, z: -36.0 },
      { x: -19.5, z: -28.0 },
      { x: -27.5, z: -38.5 },
    ],
  },
  haunted_monk: {
    id: 'haunted_monk',
    nameEnglish: 'Haunted Monk Spirit',
    nameKhmer: 'វិញ្ញាណសង្ឃខ្មោច',
    behaviorArchetype: 'pagoda_haunt',
    spawnMode: 'domain',
    spawnTriggerRadius: 46,
    despawnRadius: 58,
    territoryRadius: 32,
    spawnCooldownSec: 15,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.44,
    patrolSpeed: 1.45,
    investigateSpeed: 2.15,
    chaseSpeed: 4.05,
    retreatSpeed: 3.3,
    visionRange: 21.0,
    fovRadians: 2.15,
    flashlightSensitivity: 1.0,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.95,
    attackWindupSec: 0.46,
    attackDurationSec: 0.72,
    attackDamage: 32,
    attackCooldownSec: 3.1,
    chaseMemorySec: 5.2,
    searchDurationSec: 5.0,
    canSupernaturalBlink: true,
    spawnCaptionEn: 'A mournful pagoda bell rings near the Vihear...',
    spawnCaptionKm: 'សំឡេងជួងវត្តបន្លឺឡើងគួរឱ្យព្រឺព្រួច...',
    homeCenter: { x: -34, z: -34 },
    patrolPoints: [
      { x: -23.5, z: -34.0 },
      { x: -31.5, z: -34.0 },
      { x: -34.5, z: -33.0 },
      { x: -34.5, z: -37.0 },
      { x: -28.5, z: -35.5 },
      { x: -24.5, z: -28.0 },
    ],
  },
  cemetery_ghost: {
    id: 'cemetery_ghost',
    nameEnglish: 'Cemetery Ghost',
    nameKhmer: 'ខ្មោចផ្នូរកប់សព',
    behaviorArchetype: 'cemetery_guard',
    spawnMode: 'domain',
    spawnTriggerRadius: 45,
    despawnRadius: 56,
    territoryRadius: 28,
    spawnCooldownSec: 14,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.45,
    patrolSpeed: 1.6,
    investigateSpeed: 2.45,
    chaseSpeed: 4.35,
    retreatSpeed: 3.5,
    visionRange: 19.5,
    fovRadians: 2.3,
    flashlightSensitivity: 1.1,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.78,
    attackWindupSec: 0.38,
    attackDurationSec: 0.66,
    attackDamage: 29,
    attackCooldownSec: 2.85,
    chaseMemorySec: 4.5,
    searchDurationSec: 4.5,
    canSupernaturalBlink: true,
    spawnCaptionEn: 'Grave soil stirs beside the old stupas...',
    spawnCaptionKm: 'ដីផ្នូរកប់សពរង្គើនៅក្បែរចេតិយចាស់...',
    homeCenter: { x: -33, z: 46 },
    patrolPoints: [
      { x: -25.5, z: 46.0 },
      { x: -29.8, z: 45.8 },
      { x: -34.2, z: 43.2 },
      { x: -38.8, z: 45.0 },
      { x: -34.6, z: 48.8 },
      { x: -29.5, z: 49.0 },
    ],
  },
  white_woman: {
    id: 'white_woman',
    nameEnglish: 'The White-Clothed Woman',
    nameKhmer: 'ស្ត្រីសម្លៀកបំពាក់ស',
    behaviorArchetype: 'lakeside_specter',
    spawnMode: 'domain',
    spawnTriggerRadius: 52,
    despawnRadius: 68,
    territoryRadius: 46,
    spawnCooldownSec: 14,
    isUnderground: false,
    canCrossWater: true,
    radius: 0.42,
    patrolSpeed: 1.4,
    investigateSpeed: 2.4,
    chaseSpeed: 4.85, // surges swiftly when closing in
    retreatSpeed: 4.2,
    visionRange: 21.0,
    fovRadians: 2.35,
    flashlightSensitivity: 0.85,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.75,
    attackWindupSec: 0.34,
    attackDurationSec: 0.62,
    attackDamage: 28,
    attackCooldownSec: 3.1,
    chaseMemorySec: 4.0,
    searchDurationSec: 4.0,
    canSupernaturalBlink: true,
    spawnCaptionEn: 'A white figure glides above the misty river water...',
    spawnCaptionKm: 'ស្រមោលសអណ្តែតលើផ្ទៃទឹកទន្លេ...',
    homeCenter: { x: 40, z: 6 },
    patrolPoints: [
      { x: 42.0, z: 10.0 },
      { x: 35.5, z: 23.0 },
      { x: 43.5, z: 14.0 },
      { x: 44.0, z: -4.0 },
      { x: 37.0, z: -14.0 },
      { x: 34.0, z: 4.0 },
    ],
  },
  forest_shadow: {
    id: 'forest_shadow',
    nameEnglish: 'The Forest Shadow',
    nameKhmer: 'ស្រមោលព្រៃ',
    behaviorArchetype: 'tree_ambusher',
    spawnMode: 'domain',
    spawnTriggerRadius: 48,
    despawnRadius: 62,
    territoryRadius: 36,
    spawnCooldownSec: 14,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.45,
    patrolSpeed: 2.15,
    investigateSpeed: 3.05,
    chaseSpeed: 4.95,
    retreatSpeed: 4.8,
    visionRange: 19.0,
    fovRadians: 2.25,
    flashlightSensitivity: 1.85, // strongly notices flashlight beams, recoils under close sustained glare
    flashlightRecoilThresholdSec: 2.1,
    attackRange: 1.8,
    attackWindupSec: 0.32,
    attackDurationSec: 0.6,
    attackDamage: 26,
    attackCooldownSec: 2.6,
    chaseMemorySec: 5.0,
    searchDurationSec: 4.8,
    canSupernaturalBlink: false,
    spawnCaptionEn: 'A tall shadow darts behind the bamboo thicket...',
    spawnCaptionKm: 'ស្រមោលខ្ពស់លោតពួនក្រោយគុម្ពឫស្សី...',
    homeCenter: { x: -34, z: 24 },
    patrolPoints: [
      { x: -34.0, z: 20.0 },
      { x: -24.0, z: 15.0 },
      { x: -21.0, z: 27.0 },
      { x: -32.0, z: 37.0 },
      { x: -44.0, z: 29.0 },
      { x: -36.0, z: 20.0 },
    ],
  },
  temple_guardian: {
    id: 'temple_guardian',
    nameEnglish: 'The Temple Guardian',
    nameKhmer: 'អ្នកយាមប្រាសាទ',
    behaviorArchetype: 'temple_warden',
    spawnMode: 'domain',
    spawnTriggerRadius: 46,
    despawnRadius: 62,
    territoryRadius: 34,
    spawnCooldownSec: 15,
    isUnderground: false,
    canCrossWater: false,
    radius: 0.5,
    patrolSpeed: 1.65,
    investigateSpeed: 2.25,
    chaseSpeed: 4.15,
    retreatSpeed: 3.2,
    visionRange: 20.5,
    fovRadians: 2.0,
    flashlightSensitivity: 1.0,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.95,
    attackWindupSec: 0.44,
    attackDurationSec: 0.72,
    attackDamage: 34,
    attackCooldownSec: 3.2,
    chaseMemorySec: 5.5,
    searchDurationSec: 5.5,
    canSupernaturalBlink: false,
    spawnCaptionEn: 'Heavy stone footsteps stir within the ancient temple...',
    spawnCaptionKm: 'ស្នូរជើងថ្មធ្ងន់បន្លឺឡើងក្នុងប្រាសាទបុរាណ...',
    homeCenter: { x: 4, z: -55 },
    patrolPoints: [
      { x: 10.0, z: -54.0 },
      { x: 12.0, z: -62.0 },
      { x: -5.0, z: -62.0 },
      { x: -4.0, z: -48.0 },
      { x: 11.0, z: -48.0 },
    ],
  },
  underground_entity: {
    id: 'underground_entity',
    nameEnglish: 'Underground Creature',
    nameKhmer: 'សត្វអាថ៌កំបាំងក្រោមដី',
    behaviorArchetype: 'tunnel_hunter',
    spawnMode: 'underground',
    spawnTriggerRadius: 24,
    despawnRadius: 34,
    territoryRadius: 72,
    spawnCooldownSec: 10,
    isUnderground: true,
    canCrossWater: false,
    radius: 0.46,
    patrolSpeed: 2.05,
    investigateSpeed: 2.95,
    chaseSpeed: 4.92,
    retreatSpeed: 3.9,
    visionRange: 17.5,
    fovRadians: 2.35,
    flashlightSensitivity: 1.4,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.78,
    attackWindupSec: 0.34,
    attackDurationSec: 0.64,
    attackDamage: 30,
    attackCooldownSec: 2.8,
    chaseMemorySec: 5.5,
    searchDurationSec: 5.0,
    canSupernaturalBlink: true,
    spawnCaptionEn: 'Claws scrape along the damp cavern stone below...',
    spawnCaptionKm: 'សំឡេងក្រញាំកោសថ្មល្អាងងងឹតខាងក្រោម...',
    homeCenter: { x: -16, z: -26 },
    patrolPoints: [
      { x: -26.0, z: 12.0 },
      { x: -26.0, z: -8.0 },
      { x: -25.5, z: -24.0 },
      { x: -13.0, z: -24.0 },
      { x: -9.0, z: -38.0 },
      { x: -9.0, z: -51.0 },
      { x: 2.5, z: -51.0 },
      { x: -9.0, z: -38.0 },
      { x: -25.5, z: -24.0 },
    ],
  },
};

export interface GhostActorState {
  profile: GhostProfile;
  state: GhostAIState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  patrolIndex: number;
  stateTimer: number;
  attackCooldownTimer: number;
  loseSightTimer: number;
  alertMemoryX: number;
  alertMemoryZ: number;
  hasInvestigateTarget: boolean;
  detourSign: number;
  stuckCheckTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
  attackDidDealDamage: boolean;
  flashlightGlareTimer: number;
  blinkCooldownTimer: number;
  fadeAlpha: number; // 0..1 visibility for vanish/reappear transitions
  losCheckCooldown: number;
  spawned: boolean;
  spawnCooldownTimer: number;
  ambushHoldTimer: number;
  active: boolean;
}

export type GhostSoundCueType =
  | 'alert'
  | 'attack_windup'
  | 'attack_hit'
  | 'vanish'
  | 'whisper'
  | 'spawn'
  | 'despawn';

export interface GhostAudioTrigger {
  ghostId: GhostTypeId;
  cue: GhostSoundCueType;
  distance: number;
}

export interface GhostDirectorTickResult {
  threatLevel: 'calm' | 'uneasy' | 'danger' | 'chased';
  dangerBearing: string | null;
  activeChaseCount: number;
  damageDealt: number;
  attackedBy: GhostTypeId | null;
  audioTriggers: GhostAudioTrigger[];
}

export interface GhostWorldEnvironment {
  boxes: readonly AabbObstacle[];
  circles: readonly CircleObstacle[];
  undergroundBoxes: readonly AabbObstacle[];
  undergroundCircles: readonly CircleObstacle[];
  walkableZones: readonly WalkableZone[];
  playableRadius: number;
}

const COMPASS_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
const EMPTY_AUDIO_TRIGGERS: GhostAudioTrigger[] = [];

export function createGhostActor(id: GhostTypeId): GhostActorState {
  const profile = GHOST_PROFILES[id];
  const p0 = profile.patrolPoints[0];
  const startY = profile.isUnderground ? -4.2 : getTerrainHeightAt(p0.x, p0.z);
  const startSpawned = profile.spawnMode !== 'darkness_stalker';
  return {
    profile,
    state: 'PATROL',
    x: p0.x,
    y: startY,
    z: p0.z,
    yaw: 0,
    speed: profile.patrolSpeed,
    patrolIndex: 1 % profile.patrolPoints.length,
    stateTimer: 0,
    attackCooldownTimer: 0,
    loseSightTimer: 0,
    alertMemoryX: p0.x,
    alertMemoryZ: p0.z,
    hasInvestigateTarget: false,
    detourSign: 1,
    stuckCheckTimer: 0,
    lastProgressX: p0.x,
    lastProgressZ: p0.z,
    attackDidDealDamage: false,
    flashlightGlareTimer: 0,
    blinkCooldownTimer: 16,
    fadeAlpha: startSpawned ? 1 : 0,
    losCheckCooldown: 0,
    spawned: startSpawned,
    spawnCooldownTimer: profile.spawnMode === 'darkness_stalker' ? 12 : 0,
    ambushHoldTimer: 0,
    active: startSpawned,
  };
}

export function transitionGhostState(actor: GhostActorState, next: GhostAIState): void {
  if (actor.state === next) return;
  actor.state = next;
  actor.stateTimer = 0;
  actor.attackDidDealDamage = false;
  if (next === 'IDLE') {
    actor.stateTimer = 1.4;
  }
}

export class GhostDirector {
  public readonly ghosts: GhostActorState[];
  private readonly audioTriggersBuf: GhostAudioTrigger[] = [];
  private difficulty: DifficultyTuning;
  private quality: GraphicsQuality;

  constructor(
    difficulty: DifficultyLevel = 'normal',
    quality: GraphicsQuality = 'medium',
  ) {
    this.difficulty = getDifficultyTuning(difficulty);
    this.quality = quality;
    this.ghosts = [
      createGhostActor('village_ghost'),
      createGhostActor('female_ghost'),
      createGhostActor('shadow_monster'),
      createGhostActor('forest_spirit'),
      createGhostActor('haunted_monk'),
      createGhostActor('cemetery_ghost'),
      createGhostActor('white_woman'),
      createGhostActor('forest_shadow'),
      createGhostActor('temple_guardian'),
      createGhostActor('underground_entity'),
    ];
  }

  public setDifficulty(level: DifficultyLevel): void {
    this.difficulty = getDifficultyTuning(level);
  }

  public getDifficulty(): DifficultyTuning {
    return this.difficulty;
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
  }

  public reset(): void {
    for (let i = 0; i < this.ghosts.length; i++) {
      const fresh = createGhostActor(this.ghosts[i].profile.id);
      Object.assign(this.ghosts[i], fresh);
    }
  }

  public getGhost(id: GhostTypeId): GhostActorState {
    for (let i = 0; i < this.ghosts.length; i++) {
      if (this.ghosts[i].profile.id === id) {
        return this.ghosts[i];
      }
    }
    throw new Error(`Unknown ghost id: ${id}`);
  }

  public getSpawnedGhostIds(): GhostTypeId[] {
    const out: GhostTypeId[] = [];
    for (let i = 0; i < this.ghosts.length; i++) {
      if (this.ghosts[i].spawned) {
        out.push(this.ghosts[i].profile.id);
      }
    }
    return out;
  }

  public spawnGhostAt(id: GhostTypeId, x: number, z: number, yaw = 0): GhostActorState {
    const g = this.getGhost(id);
    g.x = x;
    g.z = z;
    g.y = g.profile.isUnderground ? -4.2 : getTerrainHeightAt(x, z);
    g.yaw = yaw;
    g.spawned = true;
    g.active = true;
    g.fadeAlpha = 1;
    g.spawnCooldownTimer = 0;
    transitionGhostState(g, 'PATROL');
    return g;
  }

  public despawnGhost(id: GhostTypeId, cooldownSec?: number): void {
    const g = this.getGhost(id);
    g.spawned = false;
    g.active = false;
    g.fadeAlpha = 0;
    g.speed = 0;
    g.flashlightGlareTimer = 0;
    g.spawnCooldownTimer = cooldownSec ?? g.profile.spawnCooldownSec;
    transitionGhostState(g, 'PATROL');
  }

  private evaluateSpawnDespawn(
    g: GhostActorState,
    safeDt: number,
    nowSec: number,
    player: PlayerTargetContext,
    world: GhostWorldEnvironment,
    triggers: GhostAudioTrigger[],
  ): boolean {
    const prof = g.profile;
    g.spawnCooldownTimer = Math.max(0, g.spawnCooldownTimer - safeDt);

    const distPlayerToActor = Math.hypot(player.x - g.x, player.z - g.z);
    const distPlayerToHome = Math.hypot(player.x - prof.homeCenter.x, player.z - prof.homeCenter.z);
    const nearSouthMouth = Math.hypot(player.x + 26, player.z - 34) < 16;
    const nearTempleMouth = Math.hypot(player.x - 4, player.z + 69) < 16;
    const nearAnyTunnelMouth = nearSouthMouth || nearTempleMouth;

    if (!g.spawned) {
      if (g.spawnCooldownTimer > 0) return false;

      if (prof.spawnMode === 'darkness_stalker') {
        if (player.isUnderground || nowSec < 10) return false;
        const distFromLitShrine = Math.hypot(player.x - 2.5, player.z - 11.5);
        if (player.flashlightOn && distFromLitShrine < 16) return false;

        // Materialize behind/flanking the player in darkness (~17m away)
        const flankSign = nowSec % 2 < 1 ? 1 : -1;
        const behindAngle = player.yaw + Math.PI + flankSign * 0.48;
        const spawnDist = 17.5;
        let sx = player.x + -Math.sin(behindAngle) * spawnDist;
        let sz = player.z + -Math.cos(behindAngle) * spawnDist;
        const clampR = Math.max(12, world.playableRadius - 6);
        const radial = Math.hypot(sx, sz);
        if (radial > clampR) {
          sx = (sx / radial) * clampR;
          sz = (sz / radial) * clampR;
        }
        const sy = getTerrainHeightAt(sx, sz);
        if (sy < -0.75) return false; // avoid deep river water spawn

        g.x = sx;
        g.y = sy;
        g.z = sz;
        g.yaw = Math.atan2(-(player.x - sx), -(player.z - sz));
        g.lastProgressX = sx;
        g.lastProgressZ = sz;
        g.spawned = true;
        g.active = true;
        g.fadeAlpha = 0.08;
        transitionGhostState(g, 'PATROL');
        triggers.push({
          ghostId: prof.id,
          cue: 'spawn',
          distance: Math.hypot(player.x - sx, player.z - sz),
        });
        return true;
      }

      if (prof.spawnMode === 'underground') {
        if (!player.isUnderground && !nearAnyTunnelMouth) return false;
        // Pick an underground waypoint at least 10m away from player
        let chosen = prof.patrolPoints[0];
        let bestScore = -1;
        for (let p = 0; p < prof.patrolPoints.length; p++) {
          const pt = prof.patrolPoints[p];
          const d = Math.hypot(pt.x - player.x, pt.z - player.z);
          if (d >= 10 && (bestScore < 0 || d < bestScore)) {
            bestScore = d;
            chosen = pt;
          }
        }
        g.x = chosen.x;
        g.z = chosen.z;
        g.y = -4.2;
        g.lastProgressX = chosen.x;
        g.lastProgressZ = chosen.z;
        g.spawned = true;
        g.active = true;
        g.fadeAlpha = 0.1;
        transitionGhostState(g, 'PATROL');
        triggers.push({
          ghostId: prof.id,
          cue: 'spawn',
          distance: Math.hypot(player.x - chosen.x, player.z - chosen.z),
        });
        return true;
      }

      // Surface domain spawn
      if (!player.isUnderground && distPlayerToHome <= prof.spawnTriggerRadius) {
        let chosen = prof.patrolPoints[0];
        for (let p = 0; p < prof.patrolPoints.length; p++) {
          const pt = prof.patrolPoints[p];
          if (Math.hypot(pt.x - player.x, pt.z - player.z) >= 10) {
            chosen = pt;
            break;
          }
        }
        g.x = chosen.x;
        g.z = chosen.z;
        g.y = getTerrainHeightAt(chosen.x, chosen.z);
        g.lastProgressX = chosen.x;
        g.lastProgressZ = chosen.z;
        g.spawned = true;
        g.active = true;
        g.fadeAlpha = 0.08;
        transitionGhostState(g, 'PATROL');
        triggers.push({
          ghostId: prof.id,
          cue: 'spawn',
          distance: Math.hypot(player.x - chosen.x, player.z - chosen.z),
        });
        return true;
      }

      return false;
    }

    // Active creature despawn rules (always keep nearby engaged creatures alive so tests & fights never pop out mid-encounter)
    if (prof.spawnMode === 'darkness_stalker') {
      const burnedOut = g.state === 'RETREAT' && g.stateTimer >= 2.2;
      const fledTooFar = distPlayerToActor > prof.despawnRadius && g.state === 'PATROL';
      if (player.isUnderground || burnedOut || fledTooFar) {
        this.despawnGhost(prof.id);
        triggers.push({ ghostId: prof.id, cue: 'despawn', distance: distPlayerToActor });
        return false;
      }
      return true;
    }

    if (prof.spawnMode === 'underground') {
      if (!player.isUnderground && distPlayerToActor > 22 && !nearAnyTunnelMouth) {
        this.despawnGhost(prof.id);
        triggers.push({ ghostId: prof.id, cue: 'despawn', distance: distPlayerToActor });
        return false;
      }
      return true;
    }

    // Domain creature despawns quietly when player leaves its domain completely and ghost isn't close or chasing
    if (
      g.state === 'PATROL' &&
      distPlayerToActor > 34 &&
      (player.isUnderground || distPlayerToHome > prof.despawnRadius)
    ) {
      this.despawnGhost(prof.id);
      triggers.push({ ghostId: prof.id, cue: 'despawn', distance: distPlayerToActor });
      return false;
    }

    return true;
  }

  public update(
    dt: number,
    nowSec: number,
    player: PlayerTargetContext,
    soundBus: SoundEventBus,
    world: GhostWorldEnvironment,
  ): GhostDirectorTickResult {
    const safeDt = Math.min(Math.max(0, dt), 0.05);
    const triggers = this.audioTriggersBuf;
    triggers.length = 0;

    let damageDealt = 0;
    let attackedBy: GhostTypeId | null = null;
    let activeChaseCount = 0;
    let nearestThreatDist = Infinity;
    let nearestThreatGhost: GhostActorState | null = null;
    let highestThreatState: 'calm' | 'uneasy' | 'danger' | 'chased' = 'calm';

    // Determine active ghost cap by quality setting
    const maxDistantUpdates = this.quality === 'low' ? 4 : 7;
    let activeUpdatedCount = 0;

    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i];
      const isSpawned = this.evaluateSpawnDespawn(g, safeDt, nowSec, player, world, triggers);
      if (!isSpawned) {
        g.active = false;
        continue;
      }

      const distToPlayer = Math.hypot(player.x - g.x, player.z - g.z);
      const sameLayer = g.profile.isUnderground === player.isUnderground;

      // Skip heavy AI ticks on distant off-layer ghosts when on low quality
      if (!sameLayer && distToPlayer > 28 && this.quality === 'low') {
        g.active = false;
        continue;
      }
      if (this.quality === 'low' && !sameLayer && activeUpdatedCount >= maxDistantUpdates) {
        g.active = false;
        continue;
      }
      g.active = true;
      activeUpdatedCount++;

      // Cooldown timers
      g.stateTimer += safeDt;
      g.attackCooldownTimer = Math.max(0, g.attackCooldownTimer - safeDt);
      g.blinkCooldownTimer = Math.max(0, g.blinkCooldownTimer - safeDt);
      g.losCheckCooldown = Math.max(0, g.losCheckCooldown - safeDt);
      g.ambushHoldTimer = Math.max(0, g.ambushHoldTimer - safeDt);

      // Select layer-appropriate collision obstacles
      const boxes = g.profile.isUnderground ? world.undergroundBoxes : world.boxes;
      const circles = g.profile.isUnderground ? world.undergroundCircles : world.circles;

      // Throttle raycast LOS when ghost is far (> 32m) for Android CPU efficiency
      let performLos = true;
      if (distToPlayer > 32) {
        if (g.losCheckCooldown > 0) {
          performLos = false;
        } else {
          g.losCheckCooldown = 0.25;
        }
      }

      const detection = evaluatePlayerDetection({
        ghostX: g.x,
        ghostZ: g.z,
        ghostYaw: g.yaw,
        ghostUnderground: g.profile.isUnderground,
        baseVisionRange: g.profile.visionRange,
        fovRadians: g.profile.fovRadians,
        flashlightSensitivity: g.profile.flashlightSensitivity,
        performLosCheck: performLos && distToPlayer <= g.profile.visionRange * 1.5,
        difficulty: this.difficulty,
        player,
        boxes,
        circles,
      });

      // Flashlight glare recoil mechanic (Forest Shadow, Forest Spirit, Shadow Monster)
      if (
        g.profile.flashlightRecoilThresholdSec > 0 &&
        detection.flashlightHitOnGhost &&
        detection.los.clear &&
        detection.distance < 13.5 &&
        g.state !== 'RETREAT'
      ) {
        g.flashlightGlareTimer += safeDt;
        if (g.flashlightGlareTimer >= g.profile.flashlightRecoilThresholdSec) {
          g.flashlightGlareTimer = 0;
          transitionGhostState(g, 'RETREAT');
          triggers.push({ ghostId: g.profile.id, cue: 'vanish', distance: detection.distance });
        }
      } else {
        g.flashlightGlareTimer = Math.max(0, g.flashlightGlareTimer - safeDt * 0.7);
      }

      // Listen for sound events (Underground Creature gets sharper acoustic echo detection)
      const acousticMult =
        g.profile.behaviorArchetype === 'tunnel_hunter'
          ? this.difficulty.hearingRangeMult * 1.3
          : this.difficulty.hearingRangeMult;
      const heardSound =
        g.state !== 'CHASE' && g.state !== 'ATTACK' && g.state !== 'RETREAT'
          ? soundBus.findLoudestHeardEvent(
              g.x,
              g.z,
              g.profile.isUnderground,
              acousticMult,
              nowSec,
            )
          : null;

      // Execute State Machine
      this.stepGhostFSM(
        g,
        safeDt,
        player,
        detection,
        heardSound,
        boxes,
        circles,
        world,
        triggers,
        (dmg) => {
          damageDealt += dmg;
          attackedBy = g.profile.id;
        },
      );

      // Threat tracking (only same-layer or very close portal proximity)
      if (sameLayer || distToPlayer < 10) {
        if (distToPlayer < nearestThreatDist) {
          nearestThreatDist = distToPlayer;
          nearestThreatGhost = g;
        }
        if (g.state === 'CHASE' || g.state === 'ATTACK' || g.state === 'COOLDOWN') {
          activeChaseCount++;
          highestThreatState = 'chased';
        } else if (
          (g.state === 'INVESTIGATE' || g.state === 'SUSPICIOUS' || g.state === 'SEARCH') &&
          distToPlayer < 22 &&
          highestThreatState !== 'chased'
        ) {
          highestThreatState = 'danger';
        } else if (distToPlayer < 18 && highestThreatState === 'calm') {
          highestThreatState = 'uneasy';
        }
      }
    }

    let dangerBearing: string | null = null;
    if (
      nearestThreatGhost &&
      (highestThreatState === 'danger' || highestThreatState === 'chased') &&
      nearestThreatDist < 22
    ) {
      const dx = nearestThreatGhost.x - player.x;
      const dz = nearestThreatGhost.z - player.z;
      const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
      dangerBearing = COMPASS_DIRS[Math.round(deg / 45) % 8];
    }

    return {
      threatLevel: highestThreatState,
      dangerBearing,
      activeChaseCount,
      damageDealt,
      attackedBy,
      audioTriggers: triggers.length === 0 ? EMPTY_AUDIO_TRIGGERS : triggers.slice(),
    };
  }

  private stepGhostFSM(
    g: GhostActorState,
    dt: number,
    player: PlayerTargetContext,
    detection: ReturnType<typeof evaluatePlayerDetection>,
    heardSound: ReturnType<SoundEventBus['findLoudestHeardEvent']>,
    boxes: readonly AabbObstacle[],
    circles: readonly CircleObstacle[],
    world: GhostWorldEnvironment,
    triggers: GhostAudioTrigger[],
    onDealDamage: (damage: number) => void,
  ): void {
    const prof = g.profile;
    const speedScale = this.difficulty.speedMult;

    // Controlled supernatural visibility fade recovery
    if (g.state !== 'RETREAT') {
      g.fadeAlpha = Math.min(1, g.fadeAlpha + dt * 1.4);
    }

    let moveTargetX = g.x;
    let moveTargetZ = g.z;
    let moveSpeed = 0;

    switch (g.state) {
      case 'IDLE': {
        if (detection.detected) {
          g.alertMemoryX = player.x;
          g.alertMemoryZ = player.z;
          g.loseSightTimer = 0;
          transitionGhostState(g, 'CHASE');
          triggers.push({ ghostId: prof.id, cue: 'alert', distance: detection.distance });
          break;
        }
        if (heardSound) {
          g.alertMemoryX = heardSound.x;
          g.alertMemoryZ = heardSound.z;
          g.hasInvestigateTarget = true;
          transitionGhostState(g, 'INVESTIGATE');
          triggers.push({ ghostId: prof.id, cue: 'whisper', distance: detection.distance });
          break;
        }
        // Tree ambushers linger still among trunks longer before resuming patrol
        const idleDuration = prof.behaviorArchetype === 'tree_ambusher' ? 3.4 : 1.8;
        if (g.stateTimer >= idleDuration) {
          transitionGhostState(g, 'PATROL');
        }
        break;
      }

      case 'PATROL': {
        if (detection.detected) {
          g.alertMemoryX = player.x;
          g.alertMemoryZ = player.z;
          g.loseSightTimer = 0;
          transitionGhostState(g, 'CHASE');
          triggers.push({ ghostId: prof.id, cue: 'alert', distance: detection.distance });
          break;
        }
        if (heardSound) {
          g.alertMemoryX = heardSound.x;
          g.alertMemoryZ = heardSound.z;
          g.hasInvestigateTarget = true;
          transitionGhostState(g, 'INVESTIGATE');
          break;
        }

        // Shadow Monster actively stalks darkness flanks behind the player instead of wandering randomly
        if (prof.behaviorArchetype === 'darkness_stalker' && !player.isUnderground) {
          const behindAngle = player.yaw + Math.PI + Math.sin(g.stateTimer * 0.45) * 0.55;
          const stalkDist = 10.5;
          moveTargetX = player.x + -Math.sin(behindAngle) * stalkDist;
          moveTargetZ = player.z + -Math.cos(behindAngle) * stalkDist;
          // Freeze ominously if player's flashlight is sweeping toward it at mid range
          if (detection.flashlightHitOnGhost && detection.distance > 11) {
            moveSpeed = 0;
            g.yaw = Math.atan2(-(player.x - g.x), -(player.z - g.z));
          } else {
            moveSpeed = prof.patrolSpeed * speedScale * 1.15;
          }
          break;
        }

        // Controlled supernatural disappear & reappear mist reposition when out of immediate reach
        if (
          prof.canSupernaturalBlink &&
          g.blinkCooldownTimer <= 0 &&
          detection.distance > 16 &&
          g.stateTimer > 5
        ) {
          const nextIdx = (g.patrolIndex + 2) % prof.patrolPoints.length;
          const blinkPt = prof.patrolPoints[nextIdx];
          if (Math.hypot(blinkPt.x - player.x, blinkPt.z - player.z) >= 12) {
            g.x = blinkPt.x;
            g.z = blinkPt.z;
            g.y = prof.isUnderground ? -4.2 : getTerrainHeightAt(g.x, g.z);
            g.patrolIndex = (nextIdx + 1) % prof.patrolPoints.length;
            g.fadeAlpha = 0.12;
            g.blinkCooldownTimer = 20;
            triggers.push({ ghostId: prof.id, cue: 'vanish', distance: detection.distance });
            break;
          }
        }

        const wp = prof.patrolPoints[g.patrolIndex];
        moveTargetX = wp.x;
        moveTargetZ = wp.z;
        // White-Clothed Woman & Haunted Monk glide slowly when far away
        const farSlowdown =
          (prof.id === 'white_woman' || prof.id === 'haunted_monk') && detection.distance > 16
            ? 0.65
            : 1.0;
        moveSpeed = prof.patrolSpeed * speedScale * farSlowdown;

        if (Math.hypot(wp.x - g.x, wp.z - g.z) < 0.9) {
          g.patrolIndex = (g.patrolIndex + 1) % prof.patrolPoints.length;
          transitionGhostState(g, 'IDLE');
        }
        break;
      }

      case 'INVESTIGATE': {
        if (detection.detected) {
          g.alertMemoryX = player.x;
          g.alertMemoryZ = player.z;
          g.loseSightTimer = 0;
          transitionGhostState(g, 'CHASE');
          triggers.push({ ghostId: prof.id, cue: 'alert', distance: detection.distance });
          break;
        }
        if (heardSound) {
          g.alertMemoryX = heardSound.x;
          g.alertMemoryZ = heardSound.z;
        }
        moveTargetX = g.alertMemoryX;
        moveTargetZ = g.alertMemoryZ;
        moveSpeed = prof.investigateSpeed * speedScale;

        if (Math.hypot(g.alertMemoryX - g.x, g.alertMemoryZ - g.z) < 1.35 || g.stateTimer > 6.5) {
          transitionGhostState(g, 'SUSPICIOUS');
        }
        break;
      }

      case 'SUSPICIOUS': {
        if (detection.detected) {
          g.alertMemoryX = player.x;
          g.alertMemoryZ = player.z;
          g.loseSightTimer = 0;
          transitionGhostState(g, 'CHASE');
          triggers.push({ ghostId: prof.id, cue: 'alert', distance: detection.distance });
          break;
        }
        if (heardSound) {
          g.alertMemoryX = heardSound.x;
          g.alertMemoryZ = heardSound.z;
          transitionGhostState(g, 'INVESTIGATE');
          break;
        }
        // Slowly sweep gaze left/right in place
        g.yaw += Math.sin(g.stateTimer * 2.4) * 1.15 * dt;
        if (g.stateTimer >= 2.8) {
          transitionGhostState(g, 'RETURN');
        }
        break;
      }

      case 'CHASE': {
        // Cemetery Ghost guards its grave perimeter — breaks chase if lured far past territory and out of immediate reach
        if (
          prof.behaviorArchetype === 'cemetery_guard' &&
          Math.hypot(g.x - prof.homeCenter.x, g.z - prof.homeCenter.z) > prof.territoryRadius &&
          detection.distance > prof.attackRange * 2.2
        ) {
          transitionGhostState(g, 'RETURN');
          triggers.push({ ghostId: prof.id, cue: 'whisper', distance: detection.distance });
          break;
        }

        if (detection.detected) {
          g.alertMemoryX = player.x;
          g.alertMemoryZ = player.z;
          g.loseSightTimer = 0;

          // Attack check: within range, attack off cooldown, AND clear LOS (no attacks through walls!)
          if (
            detection.distance <= prof.attackRange &&
            g.attackCooldownTimer <= 0 &&
            detection.los.clear
          ) {
            transitionGhostState(g, 'ATTACK');
            triggers.push({
              ghostId: prof.id,
              cue: 'attack_windup',
              distance: detection.distance,
            });
            break;
          }
        } else {
          g.loseSightTimer += dt;
          if (g.loseSightTimer >= prof.chaseMemorySec * this.difficulty.searchDurationMult * 0.45) {
            transitionGhostState(g, 'SEARCH');
            break;
          }
        }

        if (detection.detected && detection.distance <= 1.08) {
          g.yaw = Math.atan2(-(player.x - g.x), -(player.z - g.z));
          moveSpeed = 0;
        } else {
          moveTargetX = g.alertMemoryX;
          moveTargetZ = g.alertMemoryZ;
          moveSpeed = prof.chaseSpeed * speedScale;
        }
        break;
      }

      case 'ATTACK': {
        // Face player during windup
        g.yaw = Math.atan2(-(player.x - g.x), -(player.z - g.z));

        if (!g.attackDidDealDamage && g.stateTimer >= prof.attackWindupSec) {
          g.attackDidDealDamage = true;
          const strikeDist = Math.hypot(player.x - g.x, player.z - g.z);
          const strikeLos = hasLineOfSight2D(
            g.x,
            g.z,
            prof.isUnderground,
            player.x,
            player.z,
            player.isUnderground,
            boxes,
            circles,
          );
          if (strikeDist <= prof.attackRange + 0.65 && strikeLos.clear) {
            const dmg = Math.round(prof.attackDamage * this.difficulty.damageMult);
            onDealDamage(dmg);
            triggers.push({ ghostId: prof.id, cue: 'attack_hit', distance: strikeDist });
          }
        }

        if (g.stateTimer >= prof.attackDurationSec) {
          g.attackCooldownTimer = prof.attackCooldownSec * this.difficulty.attackCooldownMult;
          // On Easy difficulty, briefly retreat after a strike for fair escape breathing room
          if (this.difficulty.level === 'easy') {
            transitionGhostState(g, 'RETREAT');
          } else {
            transitionGhostState(g, 'COOLDOWN');
          }
        }
        break;
      }

      case 'COOLDOWN': {
        g.yaw = Math.atan2(-(player.x - g.x), -(player.z - g.z));
        const cooldownPause = 1.05 * this.difficulty.attackCooldownMult;
        if (g.stateTimer >= cooldownPause) {
          if (detection.detected) {
            transitionGhostState(g, 'CHASE');
          } else {
            transitionGhostState(g, 'SEARCH');
          }
        }
        break;
      }

      case 'SEARCH': {
        if (detection.detected) {
          g.alertMemoryX = player.x;
          g.alertMemoryZ = player.z;
          g.loseSightTimer = 0;
          transitionGhostState(g, 'CHASE');
          triggers.push({ ghostId: prof.id, cue: 'alert', distance: detection.distance });
          break;
        }
        if (heardSound) {
          g.alertMemoryX = heardSound.x;
          g.alertMemoryZ = heardSound.z;
          transitionGhostState(g, 'INVESTIGATE');
          break;
        }

        const distToMemory = Math.hypot(g.alertMemoryX - g.x, g.alertMemoryZ - g.z);
        if (distToMemory > 1.2) {
          moveTargetX = g.alertMemoryX;
          moveTargetZ = g.alertMemoryZ;
          moveSpeed = prof.investigateSpeed * speedScale;
        } else {
          // Sweep gaze around last known spot
          g.yaw += Math.sin(g.stateTimer * 2.8) * 1.45 * dt;
        }

        if (g.stateTimer >= prof.searchDurationSec * this.difficulty.searchDurationMult) {
          if (
            (prof.id === 'village_ghost' || prof.id === 'female_ghost' || prof.id === 'haunted_monk') &&
            detection.distance > 14
          ) {
            g.fadeAlpha = 0.25;
            triggers.push({ ghostId: prof.id, cue: 'vanish', distance: detection.distance });
          }
          transitionGhostState(g, 'RETURN');
        }
        break;
      }

      case 'RETREAT': {
        // Move away from player toward homeCenter
        const awayX = g.x - player.x;
        const awayZ = g.z - player.z;
        const awayLen = Math.hypot(awayX, awayZ) || 1;
        moveTargetX = g.x + (awayX / awayLen) * 8 + (prof.homeCenter.x - g.x) * 0.25;
        moveTargetZ = g.z + (awayZ / awayLen) * 8 + (prof.homeCenter.z - g.z) * 0.25;
        moveSpeed = prof.retreatSpeed * speedScale;
        g.fadeAlpha = Math.max(0.24, 1 - g.stateTimer * 0.32);

        if (g.stateTimer >= 3.2) {
          transitionGhostState(g, 'RETURN');
        }
        break;
      }

      case 'RETURN': {
        if (detection.detected) {
          g.alertMemoryX = player.x;
          g.alertMemoryZ = player.z;
          g.loseSightTimer = 0;
          transitionGhostState(g, 'CHASE');
          triggers.push({ ghostId: prof.id, cue: 'alert', distance: detection.distance });
          break;
        }
        if (heardSound) {
          g.alertMemoryX = heardSound.x;
          g.alertMemoryZ = heardSound.z;
          transitionGhostState(g, 'INVESTIGATE');
          break;
        }

        const wp = prof.patrolPoints[g.patrolIndex];
        moveTargetX = wp.x;
        moveTargetZ = wp.z;
        moveSpeed = prof.patrolSpeed * speedScale;

        if (Math.hypot(wp.x - g.x, wp.z - g.z) < 1.15) {
          transitionGhostState(g, 'PATROL');
        }
        break;
      }
    }

    g.speed = moveSpeed;

    // Apply obstacle-aware movement when moving
    if (moveSpeed > 0.01) {
      const step = steerGhostMovement({
        x: g.x,
        z: g.z,
        floorY: g.y,
        yaw: g.yaw,
        targetX: moveTargetX,
        targetZ: moveTargetZ,
        speed: moveSpeed,
        dt,
        radius: prof.radius,
        isUnderground: prof.isUnderground,
        canCrossWater: prof.canCrossWater,
        detourSign: g.detourSign,
        boxes,
        circles,
        walkableZones: world.walkableZones,
        playableRadius: world.playableRadius,
      });

      g.x = step.x;
      g.y = step.y;
      g.z = step.z;
      g.yaw = step.yaw;

      // Stuck prevention watchdog
      g.stuckCheckTimer += dt;
      if (g.stuckCheckTimer >= 0.75) {
        const progress = Math.hypot(g.x - g.lastProgressX, g.z - g.lastProgressZ);
        g.lastProgressX = g.x;
        g.lastProgressZ = g.z;
        g.stuckCheckTimer = 0;

        if (progress < 0.28) {
          g.detourSign *= -1;
          if (g.state === 'PATROL' || g.state === 'RETURN') {
            g.patrolIndex = (g.patrolIndex + 1) % prof.patrolPoints.length;
          } else if (g.state === 'INVESTIGATE' || g.state === 'SEARCH') {
            transitionGhostState(g, 'RETURN');
          }
        }
      }
    } else {
      // Keep stationary ghost smoothly snapped to terrain/underground elevation
      const surf = getWalkableSurfaceHeightAt(g.x, g.z, g.y, world.walkableZones);
      if (surf.isUnderground === prof.isUnderground) {
        g.y = surf.y;
      } else {
        g.y = prof.isUnderground ? -4.2 : getTerrainHeightAt(g.x, g.z);
      }
    }
  }
}
