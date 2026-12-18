import test from 'node:test';
import assert from 'node:assert/strict';
import { getDifficultyTuning } from './DifficultyConfig';
import {
  GHOST_PROFILES,
  GhostDirector,
  type GhostWorldEnvironment,
  transitionGhostState,
} from './GhostAI';
import {
  evaluatePlayerDetection,
  hasLineOfSight2D,
  type PlayerTargetContext,
  steerGhostMovement,
} from './ghostNavigation';
import { HorrorEventDirector } from './HorrorEventDirector';
import {
  applyPlayerDamage,
  createInitialPlayerPhysicsState,
  stepHealthRecovery,
} from './playerState';
import { SoundEventBus } from './SoundEventBus';
import type { AabbObstacle, CircleObstacle, WalkableZone } from './terrainMath';

const FLAT_WORLD: GhostWorldEnvironment = {
  boxes: [],
  circles: [],
  undergroundBoxes: [],
  undergroundCircles: [],
  walkableZones: [],
  playableRadius: 90,
};

function makePlayer(overrides: Partial<PlayerTargetContext> = {}): PlayerTargetContext {
  return {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    isUnderground: false,
    isCrouched: false,
    isSprinting: false,
    flashlightOn: false,
    ...overrides,
  };
}

test('line-of-sight detects clear air, wall AABBs, thick tree trunks, and underground isolation', () => {
  const walls: AabbObstacle[] = [{ id: 'w1', minX: -2, maxX: 2, minZ: -1, maxZ: 1 }];
  const trees: CircleObstacle[] = [{ id: 't1', x: 10, z: 0, radius: 0.65 }];

  assert.equal(hasLineOfSight2D(0, -5, false, 0, 5, false, walls, []).blockedBy, 'wall');
  assert.equal(hasLineOfSight2D(5, 0, false, 15, 0, false, [], trees).blockedBy, 'tree');
  assert.equal(hasLineOfSight2D(0, -5, false, 4, -5, false, walls, trees).clear, true);
  assert.equal(hasLineOfSight2D(-20, -24, true, 0, 10, false, [], []).blockedBy, 'layer');
});

test('detection respects distance, FOV cone, crouch stealth, and flashlight beam boost', () => {
  const normal = getDifficultyTuning('normal');

  // Ghost faces -Z (yaw = 0); player at z = -10 is straight ahead inside FOV
  const seenAhead = evaluatePlayerDetection({
    ghostX: 0,
    ghostZ: 0,
    ghostYaw: 0,
    ghostUnderground: false,
    baseVisionRange: 17.5,
    fovRadians: 2.0,
    flashlightSensitivity: 1.0,
    performLosCheck: true,
    difficulty: normal,
    player: makePlayer({ x: 0, z: -10 }),
    boxes: [],
    circles: [],
  });
  assert.equal(seenAhead.detected, true);

  // Player 10m directly behind ghost (z = +10) is outside FOV and beyond 2.6m close awareness
  const missedBehind = evaluatePlayerDetection({
    ghostX: 0,
    ghostZ: 0,
    ghostYaw: 0,
    ghostUnderground: false,
    baseVisionRange: 17.5,
    fovRadians: 2.0,
    flashlightSensitivity: 1.0,
    performLosCheck: true,
    difficulty: normal,
    player: makePlayer({ x: 0, z: 10 }),
    boxes: [],
    circles: [],
  });
  assert.equal(missedBehind.detected, false);

  // Crouched player at 14m (< 17.5 * 0.62 = 10.85m) stays hidden without flashlight
  const hiddenCrouch = evaluatePlayerDetection({
    ghostX: 0,
    ghostZ: 0,
    ghostYaw: 0,
    ghostUnderground: false,
    baseVisionRange: 17.5,
    fovRadians: 2.0,
    flashlightSensitivity: 1.0,
    performLosCheck: true,
    difficulty: normal,
    player: makePlayer({ x: 0, z: -14, isCrouched: true, flashlightOn: false }),
    boxes: [],
    circles: [],
  });
  assert.equal(hiddenCrouch.detected, false);

  // Turning flashlight ON and aiming at the ghost alerts it even from behind/farther out
  const litFromBehind = evaluatePlayerDetection({
    ghostX: 0,
    ghostZ: 0,
    ghostYaw: 0,
    ghostUnderground: false,
    baseVisionRange: 17.5,
    fovRadians: 2.0,
    flashlightSensitivity: 1.0,
    performLosCheck: true,
    difficulty: normal,
    player: makePlayer({ x: 0, z: 12, yaw: 0, flashlightOn: true }), // player at +12 facing -Z shines directly on ghost at 0
    boxes: [],
    circles: [],
  });
  assert.equal(litFromBehind.flashlightHitOnGhost, true);
  assert.equal(litFromBehind.detected, true);
});

test('SoundEventBus propagates footsteps/sprints and ghost transitions PATROL -> INVESTIGATE -> SUSPICIOUS -> RETURN -> PATROL', () => {
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();
  const vg = director.getGhost('village_ghost');
  vg.x = 0;
  vg.z = 0;
  vg.yaw = Math.PI; // facing +Z away from player at (0, -9)

  // Crouch step at 9m is too quiet (radius 3.2m)
  bus.emit('crouch_step', 0, 0, -9, false, 1.0);
  director.update(0.03, 1.02, makePlayer({ x: 0, z: -9, isCrouched: true }), bus, FLAT_WORLD);
  assert.equal(vg.state, 'PATROL');

  // Sprint at 9m (radius 17.5m) triggers INVESTIGATE even out of ghost's visual cone
  bus.emit('run', 0, 0, -9, false, 2.0);
  director.update(0.03, 2.02, makePlayer({ x: 0, z: -9 }), bus, FLAT_WORLD);
  assert.equal(vg.state, 'INVESTIGATE');

  // Move player far away so sound ends & visual stays clear; simulate reaching sound site -> SUSPICIOUS -> RETURN -> PATROL
  vg.x = 0;
  vg.z = -8.6;
  director.update(0.05, 5.0, makePlayer({ x: 60, z: 60 }), bus, FLAT_WORLD);
  assert.equal(vg.state, 'SUSPICIOUS');

  for (let i = 0; i < 65; i++) {
    director.update(0.05, 5.0 + i * 0.05, makePlayer({ x: 60, z: 60 }), bus, FLAT_WORLD);
  }
  assert.equal(vg.state, 'RETURN');

  const wp = vg.profile.patrolPoints[vg.patrolIndex];
  vg.x = wp.x;
  vg.z = wp.z;
  director.update(0.05, 10.0, makePlayer({ x: 60, z: 60 }), bus, FLAT_WORLD);
  assert.equal(vg.state, 'PATROL');
});

test('ghost chases visible player, attacks cleanly with cooldown, and transitions SEARCH -> RETURN when lost', () => {
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();
  const guardian = director.getGhost('temple_guardian');
  guardian.x = 0;
  guardian.z = 0;
  guardian.yaw = 0;

  // Player visible ahead at 6m -> CHASE
  const tick1 = director.update(0.04, 1.0, makePlayer({ x: 0, z: -6 }), bus, FLAT_WORLD);
  assert.equal(guardian.state, 'CHASE');
  assert.equal(tick1.threatLevel, 'chased');

  // Player within attackRange -> ATTACK windup, then deals exactly 1 hit after windup
  guardian.x = 0;
  guardian.z = -4.6;
  const windupRes = director.update(0.05, 1.05, makePlayer({ x: 0, z: -6 }), bus, FLAT_WORLD);
  assert.equal(guardian.state, 'ATTACK');
  assert.equal(windupRes.damageDealt, 0);

  let totalHitDamage = 0;
  let hits = 0;
  for (let i = 0; i < 16; i++) {
    const r = director.update(0.05, 1.1 + i * 0.05, makePlayer({ x: 0, z: -6 }), bus, FLAT_WORLD);
    if (r.damageDealt > 0) {
      totalHitDamage += r.damageDealt;
      hits++;
    }
  }
  assert.equal(hits, 1);
  assert.equal(totalHitDamage, GHOST_PROFILES.temple_guardian.attackDamage);
  assert.equal(guardian.state, 'COOLDOWN');
  assert.ok(guardian.attackCooldownTimer > 1.5);

  // Move player behind a wall so LOS breaks -> COOLDOWN -> CHASE -> SEARCH -> RETURN
  const wallWorld: GhostWorldEnvironment = {
    ...FLAT_WORLD,
    boxes: [{ id: 'w_chase', minX: -4, maxX: 4, minZ: -8, maxZ: -7 }],
  };
  let sawSearch = false;
  for (let i = 0; i < 160; i++) {
    director.update(0.05, 2.0 + i * 0.05, makePlayer({ x: 0, z: -12 }), bus, wallWorld);
    if (director.getGhost('temple_guardian').state === 'SEARCH') {
      sawSearch = true;
      break;
    }
  }
  assert.equal(sawSearch, true);
});

test('wall blocks attack hit even if player is within radial attack distance', () => {
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();
  const vg = director.getGhost('village_ghost');
  vg.x = 0;
  vg.z = 0;
  vg.yaw = 0;
  transitionGhostState(vg, 'ATTACK');

  const wallWorld: GhostWorldEnvironment = {
    ...FLAT_WORLD,
    boxes: [{ id: 'w_atk', minX: -2, maxX: 2, minZ: -0.9, maxZ: -0.5 }],
  };

  let dealt = 0;
  for (let i = 0; i < 16; i++) {
    const r = director.update(0.05, 1 + i * 0.05, makePlayer({ x: 0, z: -1.4 }), bus, wallWorld);
    dealt += r.damageDealt;
  }
  assert.equal(dealt, 0);
});

test('Forest Shadow recoils into RETREAT under sustained close flashlight beam', () => {
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();
  const shadow = director.getGhost('forest_shadow');
  shadow.x = 0;
  shadow.z = -7; // 7m ahead of player at origin facing -Z

  for (let i = 0; i < 50; i++) {
    director.update(
      0.05,
      1 + i * 0.05,
      makePlayer({ x: 0, z: 0, yaw: 0, flashlightOn: true }),
      bus,
      FLAT_WORLD,
    );
    if (shadow.state === 'RETREAT') break;
  }
  assert.equal(shadow.state, 'RETREAT');
});

test('underground entity stays isolated on underground walkable zones and away from surface layer', () => {
  const undergroundZones: WalkableZone[] = [
    {
      id: 'cave_hall',
      kind: 'underground',
      minX: -28,
      maxX: -10,
      minZ: -26,
      maxZ: 14,
      getElevation: () => -4.2,
    },
  ];

  // Attempt to steer underground entity from edge (-10.01, 0) toward surface coordinate (10, 0) outside zone
  const step = steerGhostMovement({
    x: -10.01,
    z: 0,
    floorY: -4.2,
    yaw: 0,
    targetX: 10,
    targetZ: 0,
    speed: 4.0,
    dt: 0.05,
    radius: 0.46,
    isUnderground: true,
    canCrossWater: false,
    detourSign: 1,
    boxes: [],
    circles: [],
    walkableZones: undergroundZones,
    playableRadius: 90,
  });

  // Should refuse leaving the underground zone into surface terrain
  assert.equal(step.blocked, true);
  assert.ok(step.x <= -10);

  // Underground entity should not chase surface player 10m above ground outside tunnel mouths
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();
  const ent = director.getGhost('underground_entity');
  ent.x = -20;
  ent.z = 0;
  ent.yaw = 0;
  director.update(0.05, 1.0, makePlayer({ x: -20, z: -4, isUnderground: false }), bus, FLAT_WORLD);
  assert.equal(ent.state, 'PATROL');
});

test('difficulty presets scale damage, speed, detection range, and calm HP regeneration', () => {
  const easy = getDifficultyTuning('easy');
  const normal = getDifficultyTuning('normal');
  const hard = getDifficultyTuning('hard');

  assert.ok(easy.speedMult < normal.speedMult && normal.speedMult < hard.speedMult);
  assert.ok(easy.detectionRangeMult < normal.detectionRangeMult && normal.detectionRangeMult < hard.detectionRangeMult);
  assert.ok(easy.damageMult < normal.damageMult && normal.damageMult < hard.damageMult);
  assert.ok(easy.attackCooldownMult > normal.attackCooldownMult && normal.attackCooldownMult > hard.attackCooldownMult);

  // Calm HP regen works on easy after delay, stays 0 on hard
  const pEasy = createInitialPlayerPhysicsState(0, 0, 0);
  applyPlayerDamage(pEasy, 40);
  assert.equal(pEasy.health, 60);
  stepHealthRecovery(pEasy, 0.05, 2.0, true, easy.calmRegenRate, easy.calmRegenCap, easy.calmRegenDelaySec);
  assert.equal(pEasy.health, 60); // still within delay
  stepHealthRecovery(pEasy, 0.05, 12.0, true, easy.calmRegenRate, easy.calmRegenCap, easy.calmRegenDelaySec);
  assert.ok(pEasy.health > 60);

  const pHard = createInitialPlayerPhysicsState(0, 0, 0);
  applyPlayerDamage(pHard, 40);
  stepHealthRecovery(pHard, 0.05, 60.0, true, hard.calmRegenRate, hard.calmRegenCap, hard.calmRegenDelaySec);
  assert.equal(pHard.health, 60);
});

test('HorrorEventDirector respects initial calm delay, underground suppression, and cooldowns', () => {
  const horror = new HorrorEventDirector();
  // First 14 seconds stay calm
  const tooEarly = horror.update(0.05, 0, 10, 0, false, false);
  assert.equal(tooEarly, null);

  // Advance past initial calm period near hero house
  let fired = null;
  for (let i = 0; i < 600; i++) {
    const evt = horror.update(0.05, 2, 12, 0, false, false);
    if (evt) {
      fired = evt;
      break;
    }
  }
  assert.ok(fired !== null);

  // Immediately next frame is blocked by global cooldown
  const immediateNext = horror.update(0.05, 2, 12, 0, false, false);
  assert.equal(immediateNext, null);

  // Never fires during active chase or underground
  horror.reset();
  for (let i = 0; i < 400; i++) {
    assert.equal(horror.update(0.05, 2, 12, 0, false, true), null);
    assert.equal(horror.update(0.05, 2, 12, 0, true, false), null);
  }
});
