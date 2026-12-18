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
  | 'underground_entity';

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

export interface GhostProfile {
  id: GhostTypeId;
  nameEnglish: string;
  nameKhmer: string;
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
  patrolPoints: ReadonlyArray<{ x: number; z: number }>;
  homeCenter: { x: number; z: number };
}

export const GHOST_PROFILES: Record<GhostTypeId, GhostProfile> = {
  village_ghost: {
    id: 'village_ghost',
    nameEnglish: 'The Village Ghost',
    nameKhmer: 'ខ្មោចអ្នកភូមិ',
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
    canSupernaturalBlink: false,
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
  white_woman: {
    id: 'white_woman',
    nameEnglish: 'The White-Clothed Woman',
    nameKhmer: 'ស្ត្រីសម្លៀកបំពាក់ស',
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
    nameEnglish: 'The Underground Entity',
    nameKhmer: 'វិញ្ញាណក្រោមដី',
    isUnderground: true,
    canCrossWater: false,
    radius: 0.46,
    patrolSpeed: 1.9,
    investigateSpeed: 2.75,
    chaseSpeed: 4.55,
    retreatSpeed: 3.8,
    visionRange: 16.5,
    fovRadians: 2.3,
    flashlightSensitivity: 1.35,
    flashlightRecoilThresholdSec: 0,
    attackRange: 1.75,
    attackWindupSec: 0.35,
    attackDurationSec: 0.65,
    attackDamage: 30,
    attackCooldownSec: 2.9,
    chaseMemorySec: 5.5,
    searchDurationSec: 5.0,
    canSupernaturalBlink: false,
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
  active: boolean;
}

export type GhostSoundCueType = 'alert' | 'attack_windup' | 'attack_hit' | 'vanish' | 'whisper';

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

export function createGhostActor(id: GhostTypeId): GhostActorState {
  const profile = GHOST_PROFILES[id];
  const p0 = profile.patrolPoints[0];
  const startY = profile.isUnderground ? -4.2 : getTerrainHeightAt(p0.x, p0.z);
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
    fadeAlpha: 1,
    losCheckCooldown: 0,
    active: true,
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
    const found = this.ghosts.find((g) => g.profile.id === id);
    if (!found) {
      throw new Error(`Unknown ghost id: ${id}`);
    }
    return found;
  }

  public update(
    dt: number,
    nowSec: number,
    player: PlayerTargetContext,
    soundBus: SoundEventBus,
    world: GhostWorldEnvironment,
  ): GhostDirectorTickResult {
    const safeDt = Math.min(Math.max(0, dt), 0.05);
    const triggers: GhostAudioTrigger[] = [];

    let damageDealt = 0;
    let attackedBy: GhostTypeId | null = null;
    let activeChaseCount = 0;
    let nearestThreatDist = Infinity;
    let nearestThreatGhost: GhostActorState | null = null;
    let highestThreatState: 'calm' | 'uneasy' | 'danger' | 'chased' = 'calm';

    // Determine active ghost cap by quality setting
    const maxDistantUpdates = this.quality === 'low' ? 3 : 5;
    let activeUpdatedCount = 0;

    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i];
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

      // Forest Shadow flashlight recoil mechanic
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

      // Listen for sound events
      const heardSound =
        g.state !== 'CHASE' && g.state !== 'ATTACK' && g.state !== 'RETREAT'
          ? soundBus.findLoudestHeardEvent(
              g.x,
              g.z,
              g.profile.isUnderground,
              this.difficulty.hearingRangeMult,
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
      audioTriggers: triggers,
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
        if (g.stateTimer >= 1.8) {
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

        // White-Clothed Woman controlled supernatural mist reposition when far away
        if (
          prof.canSupernaturalBlink &&
          g.blinkCooldownTimer <= 0 &&
          detection.distance > 18 &&
          g.stateTimer > 5
        ) {
          const nextIdx = (g.patrolIndex + 2) % prof.patrolPoints.length;
          const blinkPt = prof.patrolPoints[nextIdx];
          if (Math.hypot(blinkPt.x - player.x, blinkPt.z - player.z) >= 12) {
            g.x = blinkPt.x;
            g.z = blinkPt.z;
            g.y = getTerrainHeightAt(g.x, g.z);
            g.patrolIndex = (nextIdx + 1) % prof.patrolPoints.length;
            g.fadeAlpha = 0.15;
            g.blinkCooldownTimer = 22;
            triggers.push({ ghostId: prof.id, cue: 'vanish', distance: detection.distance });
            break;
          }
        }

        const wp = prof.patrolPoints[g.patrolIndex];
        moveTargetX = wp.x;
        moveTargetZ = wp.z;
        // White-Clothed Woman glides slowly when far away
        const farSlowdown = prof.id === 'white_woman' && detection.distance > 16 ? 0.65 : 1.0;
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
          if (prof.id === 'village_ghost' && detection.distance > 14) {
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
        g.fadeAlpha = Math.max(0.32, 1 - g.stateTimer * 0.25);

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
