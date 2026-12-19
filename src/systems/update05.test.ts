import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GHOST_PROFILES,
  GhostDirector,
  type GhostTypeId,
  type GhostWorldEnvironment,
} from './GhostAI';
import type { PlayerTargetContext } from './ghostNavigation';
import { SoundEventBus } from './SoundEventBus';
import type { WalkableZone } from './terrainMath';

const FLAT_WORLD: GhostWorldEnvironment = {
  boxes: [],
  circles: [],
  undergroundBoxes: [],
  undergroundCircles: [],
  walkableZones: [],
  playableRadius: 96,
};

function makePlayer(overrides: Partial<PlayerTargetContext> = {}): PlayerTargetContext {
  return {
    x: -1.5,
    y: 0,
    z: 24,
    yaw: 0,
    isUnderground: false,
    isCrouched: false,
    isSprinting: false,
    flashlightOn: false,
    ...overrides,
  };
}

test('all 6 Update 05 Cambodian supernatural creatures have unique speeds, bilingual names, and archetypes', () => {
  const required: GhostTypeId[] = [
    'female_ghost',
    'shadow_monster',
    'forest_spirit',
    'haunted_monk',
    'cemetery_ghost',
    'underground_entity',
  ];

  const patrolSpeeds = new Set<number>();
  const chaseSpeeds = new Set<number>();

  for (const id of required) {
    const prof = GHOST_PROFILES[id];
    assert.ok(prof, `missing profile for ${id}`);
    assert.ok(prof.nameEnglish.length > 3);
    assert.ok(prof.nameKhmer.length > 3);
    assert.ok(prof.spawnCaptionEn.length > 5);
    assert.ok(prof.spawnCaptionKm.length > 5);
    assert.ok(prof.patrolPoints.length >= 4);
    patrolSpeeds.add(prof.patrolSpeed);
    chaseSpeeds.add(prof.chaseSpeed);
  }

  // Distinct movement speeds across all 6 creatures
  assert.equal(patrolSpeeds.size, 6);
  assert.equal(chaseSpeeds.size, 6);
});

test('Haunted Monk Spirit and Cemetery Ghost spawn inside domain and despawn cleanly when player leaves', () => {
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();

  // At South Village spawn (-1.5, 24), distant Pagoda Haunted Monk should despawn cleanly
  director.update(0.05, 1.0, makePlayer({ x: -1.5, z: 24 }), bus, FLAT_WORLD);
  assert.equal(director.getGhost('haunted_monk').spawned, false);

  // Move player near Buddhist Pagoda (-34, -34) -> Haunted Monk Spirit spawns after cooldown expires
  const monk = director.getGhost('haunted_monk');
  monk.spawnCooldownTimer = 0;
  const nearPagodaTick = director.update(0.05, 2.0, makePlayer({ x: -18, z: -26 }), bus, FLAT_WORLD);
  assert.equal(monk.spawned, true);
  assert.ok(nearPagodaTick.audioTriggers.some((t) => t.ghostId === 'haunted_monk' && t.cue === 'spawn'));

  // Move player far back across map -> despawns cleanly when in PATROL
  monk.state = 'PATROL';
  const farTick = director.update(0.05, 3.0, makePlayer({ x: 46, z: 32 }), bus, FLAT_WORLD);
  assert.equal(monk.spawned, false);
  assert.ok(farTick.audioTriggers.some((t) => t.ghostId === 'haunted_monk' && t.cue === 'despawn'));

  // Cemetery Ghost stays spawned near Old Cemetery (-33, 46), and leashes back if lured past territoryRadius
  const cem = director.spawnGhostAt('cemetery_ghost', -30, 46, 0);
  assert.equal(cem.spawned, true);
  cem.x = -33;
  cem.z = 8; // > 28m away from cemetery homeCenter (-33, 46)
  cem.state = 'CHASE';
  director.update(0.05, 4.0, makePlayer({ x: -33, z: -6 }), bus, FLAT_WORLD);
  assert.equal(cem.state, 'RETURN');
});

test('Shadow Monster spawns in darkness behind player, stalks, recoils to flashlight, and despawns', () => {
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();
  const shadow = director.getGhost('shadow_monster');

  // Dormant initially on new game
  assert.equal(shadow.spawned, false);

  // Advance past 12s in darkness (flashlight OFF away from shrine) -> spawns dynamically behind player
  let spawnedTick = null;
  for (let i = 0; i < 260; i++) {
    const r = director.update(
      0.05,
      1.0 + i * 0.05,
      makePlayer({ x: -16, z: -12, yaw: 0, flashlightOn: false }),
      bus,
      FLAT_WORLD,
    );
    if (r.audioTriggers.some((t) => t.ghostId === 'shadow_monster' && t.cue === 'spawn')) {
      spawnedTick = r;
      break;
    }
  }
  assert.ok(spawnedTick !== null);
  assert.equal(shadow.spawned, true);
  assert.ok(shadow.z > -12, 'spawns behind player looking -Z');

  // Shine flashlight directly onto Shadow Monster at close range -> recoils into RETREAT then despawns
  shadow.x = -16;
  shadow.z = -18; // 6m directly ahead of player at (-16, -12) facing -Z
  for (let i = 0; i < 40; i++) {
    director.update(
      0.05,
      16 + i * 0.05,
      makePlayer({ x: -16, z: -12, yaw: 0, flashlightOn: true }),
      bus,
      FLAT_WORLD,
    );
    if (shadow.state === 'RETREAT') break;
  }
  assert.equal(shadow.state, 'RETREAT');

  for (let i = 0; i < 55; i++) {
    director.update(
      0.05,
      18 + i * 0.05,
      makePlayer({ x: -16, z: -12, yaw: 0, flashlightOn: true }),
      bus,
      FLAT_WORLD,
    );
    if (!shadow.spawned) break;
  }
  assert.equal(shadow.spawned, false);
});

test('Forest Spirit ambushes among trees and Female Ghost chases & damages inside abandoned house zone', () => {
  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();

  // Forest Spirit pauses longer in tree ambush IDLE stance
  const fs = director.spawnGhostAt('forest_spirit', -22, -42, 0);
  fs.state = 'IDLE';
  fs.stateTimer = 2.4;
  director.update(0.05, 1.0, makePlayer({ x: 30, z: 30 }), bus, FLAT_WORLD);
  assert.equal(fs.state, 'IDLE', 'Forest Spirit holds tree ambush beyond standard 1.8s idle');

  // Female Ghost spots player near Hero House -> CHASE -> ATTACK windup -> deals damage once
  const fg = director.spawnGhostAt('female_ghost', 2.0, 2.0, 0);
  const chaseTick = director.update(0.05, 2.0, makePlayer({ x: 2.0, z: -3.5 }), bus, FLAT_WORLD);
  assert.equal(fg.state, 'CHASE');
  assert.ok(chaseTick.audioTriggers.some((t) => t.ghostId === 'female_ghost' && t.cue === 'alert'));

  fg.x = 2.0;
  fg.z = -2.1; // inside 1.72m attackRange
  let hitDamage = 0;
  for (let i = 0; i < 16; i++) {
    const r = director.update(0.05, 2.1 + i * 0.05, makePlayer({ x: 2.0, z: -3.5 }), bus, FLAT_WORLD);
    if (r.attackedBy === 'female_ghost') {
      hitDamage += r.damageDealt;
    }
  }
  assert.equal(hitDamage, GHOST_PROFILES.female_ghost.attackDamage);
});

test('Underground Creature despawns far on surface and awakens inside dark underground tunnels', () => {
  const caveZones: WalkableZone[] = [
    {
      id: 'cave_main',
      kind: 'underground',
      minX: -29,
      maxX: 6,
      minZ: -55,
      maxZ: 18,
      getElevation: () => -4.2,
    },
  ];
  const caveWorld: GhostWorldEnvironment = {
    ...FLAT_WORLD,
    walkableZones: caveZones,
  };

  const director = new GhostDirector('normal', 'medium');
  const bus = new SoundEventBus();
  const uc = director.getGhost('underground_entity');

  // Player far away on sunlit surface at marketplace (12, 24) -> Underground Creature hibernates
  director.update(0.05, 1.0, makePlayer({ x: 12, z: 24, isUnderground: false }), bus, caveWorld);
  assert.equal(uc.spawned, false);

  // Player descends underground at (-26, 2) -> Underground Creature awakens inside tunnels
  uc.spawnCooldownTimer = 0;
  const wakeTick = director.update(
    0.05,
    2.0,
    makePlayer({ x: -26, y: -4.2, z: 2, isUnderground: true }),
    bus,
    caveWorld,
  );
  assert.equal(uc.spawned, true);
  assert.ok(wakeTick.audioTriggers.some((t) => t.ghostId === 'underground_entity' && t.cue === 'spawn'));
});
