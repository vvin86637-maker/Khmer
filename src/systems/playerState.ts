export type PlayerMovementMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'fall'
  | 'interact';

export type CameraMode = 'third_person' | 'first_person';

export type FootstepSurface = 'dirt' | 'wood' | 'stone' | 'underground';

export type ThreatLevel = 'calm' | 'uneasy' | 'danger' | 'chased';

export interface PlayerInventory {
  batteries: number;
  medkits: number;
  keys: string[];
  documents: string[];
}

export function createInitialInventory(): PlayerInventory {
  return {
    batteries: 1,
    medkits: 1,
    keys: [],
    documents: [],
  };
}

export interface PlayerStatusSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  flashlightOn: boolean;
  flashlightBattery: number;
  batteries: number;
  medkits: number;
  keyCount: number;
  documentCount: number;
  totalDocuments: number;
  cameraMode: CameraMode;
  movementMode: PlayerMovementMode;
  isCrouched: boolean;
  isGrounded: boolean;
  interactionId: string | null;
  interactionPrompt: string | null;
  chapterIndex: number;
  chapterTitle: string;
  chapterTitleKm: string;
  objectiveText: string;
  objectiveTextKm: string;
  storyCompleted: boolean;
  difficultyLabel: string;
  clockLabel: string;
  weatherLabel: string;
  threatLevel: ThreatLevel;
  dangerBearing: string | null;
  damageFlash: number; // 0..1
}

export interface PlayerPhysicsState {
  x: number;
  y: number;
  z: number;
  velX: number;
  velY: number;
  velZ: number;
  floorY: number;
  isGrounded: boolean;
  isCrouched: boolean;
  crouchBlend: number; // 0 = standing, 1 = crouched
  coyoteTimer: number;
  jumpBufferTimer: number;
  interactTimer: number;
  landingSquash: number;
  stamina: number;
  staminaExhausted: boolean;
  staminaRegenDelayTimer: number;
  health: number;
  flashlightBattery: number;
}

export const PLAYER_CONSTANTS = {
  walkSpeed: 4.15,
  sprintSpeed: 6.75,
  crouchSpeed: 2.15,
  accelGround: 13.0,
  decelGround: 15.0,
  accelAir: 5.2,
  jumpVelocity: 5.45,
  gravity: 15.6,
  coyoteTime: 0.11,
  jumpBufferTime: 0.12,
  playerRadius: 0.44,
  maxStamina: 100,
  maxHealth: 100,
  staminaDrainPerSec: 21,
  staminaRegenPerSec: 16.5,
  staminaRegenDelay: 0.85,
  minSprintRecoveryStamina: 14,
  batteryDrainPerSec: 0.62,
  batteryRestoreAmount: 45,
  medkitHealAmount: 40,
  standingEyeHeight: 1.62,
  crouchedEyeHeight: 1.02,
  thirdPersonPivotStanding: 1.38,
  thirdPersonPivotCrouched: 1.06,
} as const;

export function createInitialPlayerPhysicsState(
  x: number,
  floorY: number,
  z: number,
): PlayerPhysicsState {
  return {
    x,
    y: floorY,
    z,
    velX: 0,
    velY: 0,
    velZ: 0,
    floorY,
    isGrounded: true,
    isCrouched: false,
    crouchBlend: 0,
    coyoteTimer: PLAYER_CONSTANTS.coyoteTime,
    jumpBufferTimer: 0,
    interactTimer: 0,
    landingSquash: 0,
    stamina: PLAYER_CONSTANTS.maxStamina,
    staminaExhausted: false,
    staminaRegenDelayTimer: 0,
    health: PLAYER_CONSTANTS.maxHealth,
    flashlightBattery: 100,
  };
}

export function smoothToward(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function wrapAngleDelta(current: number, target: number): number {
  let delta = (target - current) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export interface MotionStepInput {
  dt: number;
  desiredDirX: number; // unit or zero
  desiredDirZ: number; // unit or zero
  moveIntensity: number; // 0..1
  wantsSprint: boolean;
  wantsCrouch: boolean;
  jumpPressed: boolean;
  isUnderground: boolean;
  jumpAllowed: boolean;
}

export interface MotionStepOutput {
  isSprinting: boolean;
  didJump: boolean;
  targetX: number;
  targetZ: number;
}

/**
 * Advances horizontal velocity, sprint stamina hysteresis, crouch blend,
 * and jump buffering / coyote timing deterministically.
 */
export function stepHorizontalAndResources(
  state: PlayerPhysicsState,
  input: MotionStepInput,
): MotionStepOutput {
  const dt = Math.min(Math.max(0, input.dt), 0.05);

  if (input.jumpPressed) {
    state.jumpBufferTimer = PLAYER_CONSTANTS.jumpBufferTime;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.isGrounded) {
    state.coyoteTimer = PLAYER_CONSTANTS.coyoteTime;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  state.isCrouched = input.wantsCrouch;
  state.crouchBlend = smoothToward(state.crouchBlend, state.isCrouched ? 1 : 0, 12, dt);
  state.interactTimer = Math.max(0, state.interactTimer - dt);
  state.landingSquash = Math.max(0, state.landingSquash - dt * 4.5);

  const isMoving = input.moveIntensity > 0.04;
  const canSprint =
    !state.isCrouched &&
    state.isGrounded &&
    isMoving &&
    !state.staminaExhausted &&
    state.stamina > 0;
  const isSprinting = input.wantsSprint && canSprint;

  if (isSprinting) {
    state.stamina = Math.max(0, state.stamina - PLAYER_CONSTANTS.staminaDrainPerSec * dt);
    state.staminaRegenDelayTimer = PLAYER_CONSTANTS.staminaRegenDelay;
    if (state.stamina <= 0) {
      state.staminaExhausted = true;
    }
  } else {
    if (state.staminaRegenDelayTimer > 0) {
      state.staminaRegenDelayTimer = Math.max(0, state.staminaRegenDelayTimer - dt);
    } else {
      const regenRate = state.isCrouched
        ? PLAYER_CONSTANTS.staminaRegenPerSec * 1.15
        : PLAYER_CONSTANTS.staminaRegenPerSec;
      state.stamina = Math.min(PLAYER_CONSTANTS.maxStamina, state.stamina + regenRate * dt);
      if (state.staminaExhausted && state.stamina >= PLAYER_CONSTANTS.minSprintRecoveryStamina) {
        state.staminaExhausted = false;
      }
    }
  }

  // Trigger jump only outdoors/standing where jumpAllowed holds
  let didJump = false;
  if (
    state.jumpBufferTimer > 0 &&
    state.coyoteTimer > 0 &&
    !state.isCrouched &&
    !input.isUnderground &&
    input.jumpAllowed
  ) {
    state.velY = PLAYER_CONSTANTS.jumpVelocity;
    state.isGrounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    didJump = true;
  }

  const maxSpeed = isSprinting
    ? PLAYER_CONSTANTS.sprintSpeed
    : state.isCrouched
      ? PLAYER_CONSTANTS.crouchSpeed
      : PLAYER_CONSTANTS.walkSpeed;

  const targetVelX = input.desiredDirX * maxSpeed * input.moveIntensity;
  const targetVelZ = input.desiredDirZ * maxSpeed * input.moveIntensity;

  const lambda = !state.isGrounded
    ? PLAYER_CONSTANTS.accelAir
    : isMoving
      ? PLAYER_CONSTANTS.accelGround
      : PLAYER_CONSTANTS.decelGround;

  state.velX = smoothToward(state.velX, targetVelX, lambda, dt);
  state.velZ = smoothToward(state.velZ, targetVelZ, lambda, dt);

  if (!isMoving && Math.hypot(state.velX, state.velZ) < 0.02) {
    state.velX = 0;
    state.velZ = 0;
  }

  return {
    isSprinting,
    didJump,
    targetX: state.x + state.velX * dt,
    targetZ: state.z + state.velZ * dt,
  };
}

/**
 * Integrates vertical gravity and floor grounding, returning impact speed when landing.
 */
export function stepVerticalGrounding(
  state: PlayerPhysicsState,
  surfaceY: number,
  dt: number,
): { landed: boolean; impactSpeed: number } {
  const safeDt = Math.min(Math.max(0, dt), 0.05);
  state.floorY = surfaceY;

  if (!state.isGrounded) {
    state.velY -= PLAYER_CONSTANTS.gravity * safeDt;
    state.y += state.velY * safeDt;

    if (state.y <= surfaceY) {
      const impact = Math.abs(state.velY);
      state.y = surfaceY;
      state.velY = 0;
      state.isGrounded = true;
      state.landingSquash = Math.min(1, impact / 6.5);
      return { landed: impact > 1.4, impactSpeed: impact };
    }
    return { landed: false, impactSpeed: 0 };
  }

  // Grounded traversal over hills, bridges, and stairs
  const drop = state.y - surfaceY;
  if (drop > 0.55) {
    state.isGrounded = false;
    state.velY = 0;
  } else {
    state.y = smoothToward(state.y, surfaceY, 22, safeDt);
    state.velY = 0;
  }
  return { landed: false, impactSpeed: 0 };
}

export function stepFlashlightBattery(
  state: PlayerPhysicsState,
  flashlightOn: boolean,
  dt: number,
  drainMult = 1,
): boolean {
  const safeDt = Math.min(Math.max(0, dt), 0.05);
  if (flashlightOn && state.flashlightBattery > 0) {
    state.flashlightBattery = Math.max(
      0,
      state.flashlightBattery - PLAYER_CONSTANTS.batteryDrainPerSec * drainMult * safeDt,
    );
    return state.flashlightBattery <= 0;
  }
  return false;
}

export function applyMedkitUse(
  state: PlayerPhysicsState,
  inventory: PlayerInventory,
): { used: boolean; healed: number } {
  if (inventory.medkits <= 0 || state.health <= 0 || state.health >= PLAYER_CONSTANTS.maxHealth) {
    return { used: false, healed: 0 };
  }
  const before = state.health;
  state.health = Math.min(
    PLAYER_CONSTANTS.maxHealth,
    state.health + PLAYER_CONSTANTS.medkitHealAmount,
  );
  inventory.medkits -= 1;
  return { used: true, healed: Math.round(state.health - before) };
}

export function applyBatteryUse(
  state: PlayerPhysicsState,
  inventory: PlayerInventory,
): { used: boolean; restored: number } {
  if (inventory.batteries <= 0 || state.flashlightBattery >= 99.5) {
    return { used: false, restored: 0 };
  }
  const before = state.flashlightBattery;
  state.flashlightBattery = Math.min(
    100,
    state.flashlightBattery + PLAYER_CONSTANTS.batteryRestoreAmount,
  );
  inventory.batteries -= 1;
  return { used: true, restored: Math.round(state.flashlightBattery - before) };
}

export function resolveMovementMode(
  state: PlayerPhysicsState,
  isSprinting: boolean,
): PlayerMovementMode {
  if (state.interactTimer > 0.02) return 'interact';
  if (!state.isGrounded) {
    return state.velY > 0.35 ? 'jump' : 'fall';
  }
  if (state.isCrouched) return 'crouch';
  const speed = Math.hypot(state.velX, state.velZ);
  if (speed < 0.18) return 'idle';
  return isSprinting ? 'run' : 'walk';
}

export function applyPlayerDamage(
  state: PlayerPhysicsState,
  amount: number,
): { newHealth: number; defeated: boolean } {
  const safeAmt = Math.max(0, amount);
  state.health = Math.max(0, state.health - safeAmt);
  return {
    newHealth: state.health,
    defeated: state.health <= 0,
  };
}

export function stepHealthRecovery(
  state: PlayerPhysicsState,
  dt: number,
  timeSinceLastHitSec: number,
  isCalm: boolean,
  calmRegenRate: number,
  calmRegenCap: number,
  calmRegenDelaySec: number,
): void {
  if (state.health <= 0 || calmRegenRate <= 0 || !isCalm) return;
  if (timeSinceLastHitSec < calmRegenDelaySec) return;
  if (state.health >= calmRegenCap) return;
  const safeDt = Math.min(Math.max(0, dt), 0.05);
  state.health = Math.min(calmRegenCap, state.health + calmRegenRate * safeDt);
}
