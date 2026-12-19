import test from 'node:test';
import assert from 'node:assert/strict';
import { findNearestInteractable } from '../gameplay/InteractableRegistry';
import { resolveThirdPersonCameraPosition } from './cameraMath';
import {
  createInitialPlayerPhysicsState,
  PLAYER_CONSTANTS,
  resolveMovementMode,
  stepHorizontalAndResources,
  stepVerticalGrounding,
} from './playerState';

test('sprint drains stamina, exhausts at zero, and recovers past hysteresis threshold', () => {
  const state = createInitialPlayerPhysicsState(0, 0, 0);
  state.stamina = 1.5;

  // Sprint for 0.12s -> drains past 0 and marks exhausted
  for (let i = 0; i < 4; i++) {
    stepHorizontalAndResources(state, {
      dt: 0.03,
      desiredDirX: 0,
      desiredDirZ: -1,
      moveIntensity: 1,
      wantsSprint: true,
      wantsCrouch: false,
      jumpPressed: false,
      isUnderground: false,
      jumpAllowed: true,
    });
  }
  assert.equal(state.stamina, 0);
  assert.equal(state.staminaExhausted, true);

  // Wait out regen delay + partial recovery (below minSprintRecoveryStamina)
  for (let i = 0; i < 30; i++) {
    stepHorizontalAndResources(state, {
      dt: 0.04,
      desiredDirX: 0,
      desiredDirZ: -1,
      moveIntensity: 1,
      wantsSprint: true,
      wantsCrouch: false,
      jumpPressed: false,
      isUnderground: false,
      jumpAllowed: true,
    });
  }
  assert.ok(state.stamina > 0);
  assert.equal(state.staminaExhausted, true);

  // Continue resting until stamina crosses recovery threshold
  for (let i = 0; i < 30; i++) {
    stepHorizontalAndResources(state, {
      dt: 0.04,
      desiredDirX: 0,
      desiredDirZ: 0,
      moveIntensity: 0,
      wantsSprint: false,
      wantsCrouch: false,
      jumpPressed: false,
      isUnderground: false,
      jumpAllowed: true,
    });
  }
  assert.ok(state.stamina >= PLAYER_CONSTANTS.minSprintRecoveryStamina);
  assert.equal(state.staminaExhausted, false);
});

test('crouch lowers target movement speed and blocks inappropriate jumping', () => {
  const state = createInitialPlayerPhysicsState(0, 0, 0);

  for (let i = 0; i < 30; i++) {
    const out = stepHorizontalAndResources(state, {
      dt: 0.03,
      desiredDirX: 0,
      desiredDirZ: -1,
      moveIntensity: 1,
      wantsSprint: true,
      wantsCrouch: true,
      jumpPressed: i === 0,
      isUnderground: false,
      jumpAllowed: true,
    });
    assert.equal(out.isSprinting, false);
    assert.equal(out.didJump, false);
  }

  const speed = Math.hypot(state.velX, state.velZ);
  assert.ok(speed <= PLAYER_CONSTANTS.crouchSpeed + 0.05);
  assert.equal(resolveMovementMode(state, false), 'crouch');
});

test('jump launches outdoors when standing and blocks underground, landing smoothly', () => {
  const ug = createInitialPlayerPhysicsState(0, -4.2, 0);
  const ugOut = stepHorizontalAndResources(ug, {
    dt: 0.016,
    desiredDirX: 0,
    desiredDirZ: 0,
    moveIntensity: 0,
    wantsSprint: false,
    wantsCrouch: false,
    jumpPressed: true,
    isUnderground: true,
    jumpAllowed: false,
  });
  assert.equal(ugOut.didJump, false);
  assert.equal(ug.isGrounded, true);

  const player = createInitialPlayerPhysicsState(0, 0, 0);
  const jumpOut = stepHorizontalAndResources(player, {
    dt: 0.016,
    desiredDirX: 0,
    desiredDirZ: 0,
    moveIntensity: 0,
    wantsSprint: false,
    wantsCrouch: false,
    jumpPressed: true,
    isUnderground: false,
    jumpAllowed: true,
  });
  assert.equal(jumpOut.didJump, true);
  assert.equal(player.isGrounded, false);
  assert.ok(player.velY > 4.0);

  // Integrate vertical fall back to floor
  let landed = false;
  for (let i = 0; i < 60; i++) {
    const res = stepVerticalGrounding(player, 0, 0.02);
    if (res.landed) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(player.isGrounded, true);
  assert.equal(player.y, 0);
});

test('third-person camera collision pulls in before clipping wall AABB and clamps cave ceiling', () => {
  const hitWall = resolveThirdPersonCameraPosition({
    pivotX: 0,
    pivotY: 1.4,
    pivotZ: 0,
    desiredX: 0,
    desiredY: 1.7,
    desiredZ: 4.0,
    boxes: [{ id: 'wall', minX: -3, maxX: 3, minZ: 1.8, maxZ: 2.2 }],
    circles: [],
    isUnderground: false,
    floorY: 0,
  });

  assert.equal(hitWall.collided, true);
  assert.ok(hitWall.z < 1.8, `Expected camera Z < 1.8 in front of wall, got ${hitWall.z}`);

  const hitCeiling = resolveThirdPersonCameraPosition({
    pivotX: -26,
    pivotY: -2.8,
    pivotZ: 20,
    desiredX: -26,
    desiredY: -0.5,
    desiredZ: 22.5,
    boxes: [],
    circles: [],
    isUnderground: true,
    floorY: -4.2,
  });

  assert.equal(hitCeiling.collided, true);
  assert.ok(hitCeiling.y <= -4.2 + 2.43, `Expected cave camera <= ceiling, got ${hitCeiling.y}`);

  const hitRoofedInterior = resolveThirdPersonCameraPosition({
    pivotX: 48,
    pivotY: 1.8,
    pivotZ: 54,
    desiredX: 48,
    desiredY: 3.4,
    desiredZ: 56.5,
    boxes: [],
    circles: [],
    isUnderground: false,
    isRoofedInterior: true,
    floorY: 0.38,
  });

  assert.equal(hitRoofedInterior.collided, true);
  assert.ok(
    hitRoofedInterior.y <= 0.38 + 2.49,
    `Expected interior camera clamped below roof ceiling, got ${hitRoofedInterior.y}`,
  );
});

test('interactable registry isolates surface and underground clues properly', () => {
  const shrine = findNearestInteractable(2.5, 11.5, false);
  assert.equal(shrine?.id, 'spirit_shrine');

  // Same XY above cave crystal pedestal should not trigger underground pedestal on surface
  const notUnderground = findNearestInteractable(-2.5, -51.0, false);
  assert.notEqual(notUnderground?.id, 'underground_crystal_pedestal');

  const crystal = findNearestInteractable(-2.5, -51.0, true);
  assert.equal(crystal?.id, 'underground_crystal_pedestal');
});
