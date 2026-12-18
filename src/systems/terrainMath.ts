export interface CircleObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface AabbObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type WalkableZoneKind = 'bridge' | 'interior' | 'stair' | 'underground';

export interface WalkableZone {
  id: string;
  kind: WalkableZoneKind;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  getElevation: (x: number, z: number) => number;
}

/**
 * Returns the X centerline of the winding village laterite pathway for a given Z coordinate.
 */
export function getPathCenterX(z: number): number {
  return Math.sin(z * 0.085) * 3.4 - Math.cos(z * 0.045) * 1.1;
}

/**
 * Returns the X centerline of the river flowing north-to-south east of the village.
 */
export function getRiverCenterX(z: number): number {
  return 26.8 + Math.sin(z * 0.055) * 3.2 + Math.cos(z * 0.03) * 1.4;
}

/**
 * Shortest horizontal distance from point (x, z) to the village pathway centerline.
 */
export function getPathDistance(x: number, z: number): number {
  return Math.abs(x - getPathCenterX(z));
}

/**
 * Smoothstep interpolation helper (deterministic across CPU/GPU).
 */
export function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge1 === edge0) return value >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Distance to a finite 2D line segment (used for interconnected dirt trails & roads).
 */
export function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

const TRAIL_SEGMENTS: ReadonlyArray<readonly [number, number, number, number]> = [
  // Village hub to Pagoda (NW)
  [0, -14, -18, -24],
  [-18, -24, -34, -31],
  // Village hub north to Ancient Temple Ruins
  [0, -14, 3, -34],
  [3, -34, 4, -54],
  // Secret forest trail connecting Pagoda to Temple Ruins
  [-30, -39, -14, -52],
  [-14, -52, -2, -57],
  // Village west trail to Abandoned House & School
  [-2, 6, -15, 6],
  [-15, 6, -34, 8],
  [-34, 8, -46, 8],
  // Village east trail across North Wooden Bridge to Rice Fields
  [3, -2, 21, -2],
  [21, -2, 33, -2],
  [33, -2, 46, -8],
  // Marketplace & South Bridge to Lake / Rice Fields
  [1, 20, 12, 23],
  [12, 23, 25, 22],
  [25, 22, 37, 22],
  [37, 22, 44, 14],
  // South Village Path to Mysterious Well, Cave Mouth, and Old Cemetery
  [-1, 28, -14, 37],
  [-14, 37, -19, 41],
  [-19, 41, -34, 45],
  [-19, 41, -25, 35],
];

/**
 * Minimum distance from (x, z) to any primary village road or connecting trail.
 */
export function getNearestRoadDistance(x: number, z: number): number {
  let minD = z >= -16 && z <= 38 ? getPathDistance(x, z) : 999;
  for (let i = 0; i < TRAIL_SEGMENTS.length; i++) {
    const [ax, az, bx, bz] = TRAIL_SEGMENTS[i];
    const d = distToSegment(x, z, ax, az, bx, bz);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Deterministic Cambodian countryside terrain height function across all 15 regions.
 * Water surfaces sit at y = -0.75 (river/lake) and y = -0.32 (rice paddies).
 */
export function getTerrainHeightAt(x: number, z: number): number {
  const distFromOrigin = Math.hypot(x, z);
  const roadDist = getNearestRoadDistance(x, z);

  // Subtle natural countryside undulation
  const macroHills =
    Math.sin(x * 0.042) * Math.cos(z * 0.039) * 1.25 +
    Math.sin(x * 0.095 + z * 0.072) * 0.25;

  // Outer forested hills framing the playable basin beyond 78m
  const outerRim = smoothstep(72, 124, distFromOrigin) * 6.8;

  // Keep village, pagoda, school, temple, marketplace, cemetery, and trails gently graded
  const clearings = [
    Math.hypot(x - 1.6, z + 4.5) / 11, // Hero house
    Math.hypot(x - 13, z - 24) / 10, // Marketplace
    Math.hypot(x + 15.5, z - 5.5) / 9, // West house
    Math.hypot(x - 15.5, z - 6.5) / 9, // East house
    Math.hypot(x + 38, z + 34) / 16, // Buddhist pagoda courtyard
    Math.hypot(x - 4, z + 60) / 15, // Ancient temple terrace
    Math.hypot(x + 48, z - 8) / 14, // Abandoned school & playground
    Math.hypot(x + 36, z - 46) / 13, // Old cemetery
    Math.hypot(x + 19, z - 41) / 8, // Mysterious well
    roadDist / 4.2,
  ];
  let flattenMask = 1;
  for (let i = 0; i < clearings.length; i++) {
    const m = smoothstep(0.55, 1.35, clearings[i]);
    if (m < flattenMask) flattenMask = m;
  }

  let height = (macroHills + outerRim) * flattenMask;

  // River channel carving (runs north-to-south east of the village, cleanly below y = -0.75 water)
  const riverX = getRiverCenterX(z);
  const riverDist = Math.abs(x - riverX);
  const riverBlend = 1 - smoothstep(2.4, 6.2, riverDist);
  height = height * (1 - riverBlend) + -1.42 * riverBlend;

  // Moonlit lotus lake basin (SE, cleanly below y = -0.74 lake surface)
  const lakeDist = Math.hypot((x - 44) * 0.85, z - 26);
  const lakeBlend = 1 - smoothstep(7.5, 15.5, lakeDist);
  height = height * (1 - lakeBlend) + -1.52 * lakeBlend;

  // Terraced rice fields (NE quadrant: x in 34..68, z in -34..12)
  const inRiceZone =
    smoothstep(32, 37, x) *
    (1 - smoothstep(66, 72, x)) *
    smoothstep(-36, -30, z) *
    (1 - smoothstep(10, 15, z));
  if (inRiceZone > 0.01) {
    // Low paddy depression with thin raised bund grids every 10m
    const bundX = Math.abs(((x % 10) + 10) % 10 - 5);
    const bundZ = Math.abs(((z % 10) + 10) % 10 - 5);
    const onBund = 1 - smoothstep(0.45, 1.0, Math.min(5 - bundX, 5 - bundZ));
    const paddyDepth = (1 - onBund) * -0.45 + onBund * 0.14;
    height = height * (1 - inRiceZone) + paddyDepth * inRiceZone;
  }

  // Slight depression at the 2 underground tunnel entrance mouths so terrain never blocks stairs
  const southCaveMouth = 1 - smoothstep(1.2, 4.4, Math.hypot(x + 26, z - 34));
  const templeStairMouth = 1 - smoothstep(1.2, 4.4, Math.hypot(x - 4, z + 69));
  height -= Math.max(southCaveMouth, templeStairMouth) * 1.55;

  // Slight road camber
  const roadGroove = (1 - smoothstep(0.0, 2.1, roadDist)) * -0.04;
  return height + roadGroove;
}

/**
 * Evaluates the walkable floor elevation for a player at (x, z, currentFloorY),
 * smoothly handling ground, arched wooden bridges, raised Khmer stilt-house decks,
 * pagoda/school plinths, and underground cave tunnels without snapping across vertical levels.
 */
export function getWalkableSurfaceHeightAt(
  x: number,
  z: number,
  currentFloorY: number,
  zones: readonly WalkableZone[],
): { y: number; zoneId: string | null; isUnderground: boolean } {
  const groundY = getTerrainHeightAt(x, z);
  let bestInteriorY: number | null = null;
  let bestInteriorId: string | null = null;
  let bestInteriorDelta = Infinity;

  // Underground layer has priority when player is below -1.4m
  const isAlreadyUnderground = currentFloorY < -1.4;

  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    if (x < zone.minX || x > zone.maxX || z < zone.minZ || z > zone.maxZ) continue;

    const zy = zone.getElevation(x, z);
    const verticalDelta = Math.abs(zy - currentFloorY);

    if (zone.kind === 'underground') {
      // Allow entering underground via ramps (where zy is close to currentFloorY) or staying inside
      if (isAlreadyUnderground || verticalDelta < 1.35) {
        return { y: zy, zoneId: zone.id, isUnderground: true };
      }
      continue;
    }

    // Bridges always override submerged river floor when player is near bridge deck height
    if (zone.kind === 'bridge' && !isAlreadyUnderground && currentFloorY > -0.45 && verticalDelta < 1.35) {
      return { y: zy, zoneId: zone.id, isUnderground: false };
    }

    // Stairs always override terrain underneath them within natural climbing tolerance
    if (zone.kind === 'stair' && !isAlreadyUnderground && verticalDelta < 1.15) {
      return { y: zy, zoneId: zone.id, isUnderground: false };
    }

    // Raised building interiors/plinths override underlying terrain when within step-up reach
    if (zone.kind === 'interior' && !isAlreadyUnderground && verticalDelta < 0.72) {
      if (verticalDelta < bestInteriorDelta) {
        bestInteriorDelta = verticalDelta;
        bestInteriorY = zy;
        bestInteriorId = zone.id;
      }
    }
  }

  if (bestInteriorY !== null) {
    return {
      y: bestInteriorY,
      zoneId: bestInteriorId,
      isUnderground: false,
    };
  }

  return {
    y: groundY,
    zoneId: null,
    isUnderground: groundY < -1.65,
  };
}

/**
 * Resolves horizontal movement against circular obstacles, rectangular structures,
 * and playable world boundary.
 */
export function resolvePlayerMovement(
  targetX: number,
  targetZ: number,
  playerRadius: number,
  circleObstacles: readonly CircleObstacle[],
  aabbObstacles: readonly AabbObstacle[],
  playableRadius: number,
): { x: number; z: number } {
  let x = targetX;
  let z = targetZ;

  for (let i = 0; i < aabbObstacles.length; i++) {
    const box = aabbObstacles[i];
    const closestX = Math.max(box.minX, Math.min(x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < playerRadius * playerRadius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = playerRadius - dist;
        x += (dx / dist) * overlap;
        z += (dz / dist) * overlap;
      } else {
        const leftPen = Math.abs(x - box.minX);
        const rightPen = Math.abs(box.maxX - x);
        const topPen = Math.abs(z - box.minZ);
        const bottomPen = Math.abs(box.maxZ - z);
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) x = box.minX - playerRadius;
        else if (minPen === rightPen) x = box.maxX + playerRadius;
        else if (minPen === topPen) z = box.minZ - playerRadius;
        else z = box.maxZ + playerRadius;
      }
    }
  }

  for (let i = 0; i < circleObstacles.length; i++) {
    const obs = circleObstacles[i];
    const dx = x - obs.x;
    const dz = z - obs.z;
    const minDist = playerRadius + obs.radius;
    const distSq = dx * dx + dz * dz;

    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = minDist - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        x += minDist;
      }
    }
  }

  const radialDist = Math.hypot(x, z);
  const maxR = Math.max(4, playableRadius - playerRadius);
  if (radialDist > maxR && radialDist > 0.0001) {
    const scale = maxR / radialDist;
    x *= scale;
    z *= scale;
  }

  return { x, z };
}
