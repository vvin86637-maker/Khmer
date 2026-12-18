import { intersectSegmentAabb2D, intersectSegmentCircle2D } from './cameraMath';
import type { DifficultyTuning } from './DifficultyConfig';
import {
  type AabbObstacle,
  type CircleObstacle,
  getTerrainHeightAt,
  getWalkableSurfaceHeightAt,
  resolvePlayerMovement,
  type WalkableZone,
} from './terrainMath';

export interface LineOfSightResult {
  clear: boolean;
  blockedBy: 'wall' | 'tree' | 'layer' | null;
}

/**
 * Checks line-of-sight on the XZ plane between (ax, az) and (bx, bz),
 * respecting solid building/cave walls (AABBs) and thick tree trunks/pillars (circles >= 0.42m).
 */
export function hasLineOfSight2D(
  ax: number,
  az: number,
  aUnderground: boolean,
  bx: number,
  bz: number,
  bUnderground: boolean,
  boxes: readonly AabbObstacle[],
  circles: readonly CircleObstacle[],
): LineOfSightResult {
  if (aUnderground !== bUnderground) {
    // Only allow cross-layer sight right inside the two tunnel entrance stairs (< 6m)
    const dist = Math.hypot(bx - ax, bz - az);
    const nearSouthMouth = Math.hypot(bx + 26, bz - 34) < 5.5;
    const nearTempleMouth = Math.hypot(bx - 4, bz + 69) < 5.5;
    if (dist > 6.5 || (!nearSouthMouth && !nearTempleMouth)) {
      return { clear: false, blockedBy: 'layer' };
    }
  }

  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    return { clear: true, blockedBy: null };
  }

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const t = intersectSegmentAabb2D(ax, az, dx, dz, b.minX, b.maxX, b.minZ, b.maxZ, 0.04);
    if (t !== null && t > 0.01 && t < 0.99) {
      return { clear: false, blockedBy: 'wall' };
    }
  }

  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    if (c.radius < 0.42) continue;
    const t = intersectSegmentCircle2D(ax, az, dx, dz, c.x, c.z, c.radius * 0.88);
    if (t !== null && t > 0.01 && t < 0.99) {
      return { clear: false, blockedBy: 'tree' };
    }
  }

  return { clear: true, blockedBy: null };
}

export interface PlayerTargetContext {
  x: number;
  y: number;
  z: number;
  yaw: number; // look direction (-sin(yaw), -cos(yaw))
  isUnderground: boolean;
  isCrouched: boolean;
  isSprinting: boolean;
  flashlightOn: boolean;
}

export interface GhostVisionQuery {
  ghostX: number;
  ghostZ: number;
  ghostYaw: number;
  ghostUnderground: boolean;
  baseVisionRange: number;
  fovRadians: number;
  flashlightSensitivity: number; // e.g. Forest Shadow gets heightened awareness to beam
  performLosCheck: boolean;
  difficulty: DifficultyTuning;
  player: PlayerTargetContext;
  boxes: readonly AabbObstacle[];
  circles: readonly CircleObstacle[];
}

export interface DetectionEvaluation {
  detected: boolean;
  spottedStrength: number; // 0..1
  distance: number;
  flashlightHitOnGhost: boolean;
  los: LineOfSightResult;
}

/**
 * Evaluates whether a ghost sees the player using distance, FOV cone, crouch stealth,
 * player flashlight visibility, flashlight beam exposure, and wall/tree LOS occlusion.
 */
export function evaluatePlayerDetection(query: GhostVisionQuery): DetectionEvaluation {
  const { ghostX, ghostZ, ghostYaw, player, difficulty } = query;
  const toPlayerX = player.x - ghostX;
  const toPlayerZ = player.z - ghostZ;
  const distance = Math.hypot(toPlayerX, toPlayerZ);

  // Determine if player's flashlight beam is shining onto the ghost
  const pForwardX = -Math.sin(player.yaw);
  const pForwardZ = -Math.cos(player.yaw);
  const fromPlayerX = ghostX - player.x;
  const fromPlayerZ = ghostZ - player.z;
  const invDist = distance > 0.001 ? 1 / distance : 0;
  const beamDot = (fromPlayerX * pForwardX + fromPlayerZ * pForwardZ) * invDist;
  const flashlightHitOnGhost =
    player.flashlightOn && distance < 22 && beamDot > 0.84;

  // Effective vision radius scales with difficulty, crouch stealth, and lantern glow
  let effectiveRange = query.baseVisionRange * difficulty.detectionRangeMult;
  if (player.isCrouched) effectiveRange *= 0.62;
  if (player.flashlightOn) effectiveRange += 4.2;
  if (flashlightHitOnGhost) effectiveRange += 4.0 * query.flashlightSensitivity;

  if (distance > effectiveRange) {
    return {
      detected: false,
      spottedStrength: 0,
      distance,
      flashlightHitOnGhost,
      los: { clear: false, blockedBy: null },
    };
  }

  // FOV check (360-degree close peripheral awareness inside 2.6m)
  const gForwardX = -Math.sin(ghostYaw);
  const gForwardZ = -Math.cos(ghostYaw);
  const fovDot = (toPlayerX * gForwardX + toPlayerZ * gForwardZ) * invDist;
  const minDot = Math.cos(query.fovRadians * 0.5);
  const inFov = distance < 2.6 || fovDot >= minDot || flashlightHitOnGhost;

  if (!inFov) {
    return {
      detected: false,
      spottedStrength: 0,
      distance,
      flashlightHitOnGhost,
      los: { clear: false, blockedBy: null },
    };
  }

  const los = query.performLosCheck
    ? hasLineOfSight2D(
        ghostX,
        ghostZ,
        query.ghostUnderground,
        player.x,
        player.z,
        player.isUnderground,
        query.boxes,
        query.circles,
      )
    : { clear: true, blockedBy: null };

  if (!los.clear) {
    return {
      detected: false,
      spottedStrength: 0,
      distance,
      flashlightHitOnGhost,
      los,
    };
  }

  const proximityFactor = 1 - Math.min(1, distance / Math.max(1, effectiveRange));
  const boost = player.flashlightOn ? 0.22 : 0;
  return {
    detected: true,
    spottedStrength: Math.min(1, 0.35 + proximityFactor * 0.65 + boost),
    distance,
    flashlightHitOnGhost,
    los,
  };
}

export interface GhostStepInput {
  x: number;
  z: number;
  floorY: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  speed: number;
  dt: number;
  radius: number;
  isUnderground: boolean;
  canCrossWater: boolean;
  detourSign: number; // +1 or -1 when flipping around obstacles
  boxes: readonly AabbObstacle[];
  circles: readonly CircleObstacle[];
  walkableZones: readonly WalkableZone[];
  playableRadius: number;
}

export interface GhostStepOutput {
  x: number;
  y: number;
  z: number;
  yaw: number;
  movedDist: number;
  blocked: boolean;
}

const PROBE_ANGLES = [0, 0.66, -0.66, 1.35, -1.35] as const;

/**
 * Steers a ghost smoothly around buildings, walls, trees, and water hazards
 * while keeping elevation locked to walkable terrain, bridges, plinths, or underground passages.
 */
export function steerGhostMovement(input: GhostStepInput): GhostStepOutput {
  const dt = Math.min(Math.max(0, input.dt), 0.05);
  const toTargetX = input.targetX - input.x;
  const toTargetZ = input.targetZ - input.z;
  const distToTarget = Math.hypot(toTargetX, toTargetZ);

  if (distToTarget < 0.08 || input.speed <= 0.01) {
    return {
      x: input.x,
      y: input.floorY,
      z: input.z,
      yaw: input.yaw,
      movedDist: 0,
      blocked: false,
    };
  }

  const baseAngle = Math.atan2(-toTargetX, -toTargetZ);
  const stepDist = Math.min(distToTarget, input.speed * dt);

  let bestX = input.x;
  let bestZ = input.z;
  let bestY = input.floorY;
  let bestYaw = input.yaw;
  let bestScore = -Infinity;

  for (let i = 0; i < PROBE_ANGLES.length; i++) {
    const offset = PROBE_ANGLES[i] * input.detourSign;
    const tryYaw = baseAngle + offset;
    const dirX = -Math.sin(tryYaw);
    const dirZ = -Math.cos(tryYaw);

    const resolved = resolvePlayerMovement(
      input.x + dirX * stepDist,
      input.z + dirZ * stepDist,
      input.radius,
      input.circles,
      input.boxes,
      input.playableRadius,
    );

    const surface = getWalkableSurfaceHeightAt(resolved.x, resolved.z, input.floorY, input.walkableZones);

    // Underground ghosts stay inside underground layer; surface ghosts skip deep water unless amphibious
    if (input.isUnderground && !surface.isUnderground) {
      continue;
    }
    if (!input.isUnderground && surface.isUnderground) {
      continue;
    }
    if (!input.canCrossWater && !input.isUnderground && surface.zoneId === null) {
      const groundY = getTerrainHeightAt(resolved.x, resolved.z);
      if (groundY < -0.9) continue;
    }

    const actualMoved = Math.hypot(resolved.x - input.x, resolved.z - input.z);
    if (actualMoved < stepDist * 0.18) continue;

    const remainingDist = Math.hypot(input.targetX - resolved.x, input.targetZ - resolved.z);
    const progress = distToTarget - remainingDist;
    const straightPenalty = Math.abs(offset) * 0.08;
    const score = progress + actualMoved * 0.25 - straightPenalty;

    if (score > bestScore) {
      bestScore = score;
      bestX = resolved.x;
      bestZ = resolved.z;
      bestY = surface.y;
      bestYaw = Math.atan2(-(resolved.x - input.x), -(resolved.z - input.z));
    }
  }

  const movedDist = Math.hypot(bestX - input.x, bestZ - input.z);
  const blocked = movedDist < stepDist * 0.3;

  // Smooth yaw turn
  let yawDelta = (bestYaw - input.yaw) % (Math.PI * 2);
  if (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
  if (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
  const smoothYaw = input.yaw + yawDelta * (1 - Math.exp(-10 * dt));

  return {
    x: bestX,
    y: bestY,
    z: bestZ,
    yaw: smoothYaw,
    movedDist,
    blocked,
  };
}
