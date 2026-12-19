import { type AabbObstacle, type CircleObstacle, getTerrainHeightAt } from './terrainMath';

export interface CameraRayHit {
  x: number;
  y: number;
  z: number;
  distance: number;
  collided: boolean;
}

/**
 * Ray-vs-AABB 2D slab intersection on the XZ plane for segment P(t) = O + t * D, t in [0, 1].
 * Returns smallest hit fraction t in [0, 1], or null if no intersection.
 */
export function intersectSegmentAabb2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  pad = 0.28,
): number | null {
  const bMinX = minX - pad;
  const bMaxX = maxX + pad;
  const bMinZ = minZ - pad;
  const bMaxZ = maxZ + pad;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ox < bMinX || ox > bMaxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (bMinX - ox) * invD;
    let t2 = (bMaxX - ox) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < bMinZ || oz > bMaxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (bMinZ - oz) * invD;
    let t2 = (bMaxZ - oz) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

/**
 * Ray-vs-Circle 2D intersection for thick tree trunks / columns / shrines on XZ plane.
 */
export function intersectSegmentCircle2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  radius: number,
): number | null {
  const fx = ox - cx;
  const fz = oz - cz;
  const a = dx * dx + dz * dz;
  if (a < 1e-8) return null;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t = (-b - sqrtD) / (2 * a);
  if (t >= 0 && t <= 1) return t;
  return null;
}

export interface CameraCollisionInput {
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  desiredX: number;
  desiredY: number;
  desiredZ: number;
  boxes: readonly AabbObstacle[];
  circles: readonly CircleObstacle[];
  isUnderground: boolean;
  isRoofedInterior?: boolean;
  floorY: number;
  minDistance?: number;
}

/**
 * Computes a collision-safe third-person camera position so the camera pulls inward
 * rather than clipping inside village buildings, cave walls, tree trunks, or ground terrain.
 */
export function resolveThirdPersonCameraPosition(input: CameraCollisionInput): CameraRayHit {
  const {
    pivotX,
    pivotY,
    pivotZ,
    desiredX,
    desiredY,
    desiredZ,
    boxes,
    circles,
    isUnderground,
    floorY,
  } = input;
  const minDist = input.minDistance ?? 0.65;

  const dx = desiredX - pivotX;
  const dy = desiredY - pivotY;
  const dz = desiredZ - pivotZ;
  const fullDist = Math.hypot(dx, dy, dz);

  if (fullDist < 0.001) {
    return { x: desiredX, y: desiredY, z: desiredZ, distance: fullDist, collided: false };
  }

  let bestT = 1;
  let collided = false;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const t = intersectSegmentAabb2D(pivotX, pivotZ, dx, dz, b.minX, b.maxX, b.minZ, b.maxZ, 0.3);
    if (t !== null && t < bestT) {
      bestT = t;
      collided = true;
    }
  }

  // Collide camera against structural pillars, shrines, wells, and thick tree trunks (radius >= 0.42m)
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    if (c.radius < 0.42) continue;
    const t = intersectSegmentCircle2D(pivotX, pivotZ, dx, dz, c.x, c.z, c.radius + 0.16);
    if (t !== null && t < bestT) {
      bestT = t;
      collided = true;
    }
  }

  // Pull back slightly from exact surface hit
  const safeT = collided ? Math.max(minDist / fullDist, bestT * 0.92) : 1;
  const clampedT = Math.min(1, safeT);

  const cx = pivotX + dx * clampedT;
  let cy = pivotY + dy * clampedT;
  const cz = pivotZ + dz * clampedT;

  if (isUnderground) {
    const minY = floorY + 0.42;
    const maxY = floorY + 2.42;
    if (cy < minY) {
      cy = minY;
      collided = true;
    } else if (cy > maxY) {
      cy = maxY;
      collided = true;
    }
  } else {
    const terrainMinY = getTerrainHeightAt(cx, cz) + 0.38;
    const floorMinY = floorY + 0.35;
    const minAllowedY = Math.max(terrainMinY, floorMinY);
    if (cy < minAllowedY) {
      cy = minAllowedY;
      collided = true;
    } else if (input.isRoofedInterior) {
      const ceilingMaxY = floorY + 2.48;
      if (cy > ceilingMaxY) {
        cy = ceilingMaxY;
        collided = true;
      }
    }
  }

  return {
    x: cx,
    y: cy,
    z: cz,
    distance: Math.hypot(cx - pivotX, cy - pivotY, cz - pivotZ),
    collided,
  };
}
