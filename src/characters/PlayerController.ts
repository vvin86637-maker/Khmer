import * as THREE from 'three';
import type { AmbientHorrorAudio } from '../audio/AmbientHorrorAudio';
import type { CollisionWorld } from '../gameplay/CollisionWorld';
import type { InputFrame } from '../gameplay/InputManager';
import { findNearestInteractable, type WorldInteractable } from '../gameplay/InteractableRegistry';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { DifficultyTuning } from '../systems/DifficultyConfig';
import type { PlayerTargetContext } from '../systems/ghostNavigation';
import {
  applyPlayerDamage,
  type CameraMode,
  createInitialPlayerPhysicsState,
  type FootstepSurface,
  PLAYER_CONSTANTS,
  type PlayerMovementMode,
  type PlayerPhysicsState,
  type PlayerStatusSnapshot,
  resolveMovementMode,
  stepFlashlightBattery,
  stepHealthRecovery,
  stepHorizontalAndResources,
  stepVerticalGrounding,
  type ThreatLevel,
  wrapAngleDelta,
} from '../systems/playerState';
import type { SoundEventBus } from '../systems/SoundEventBus';
import {
  getRiverCenterX,
  getTerrainHeightAt,
  getWalkableSurfaceHeightAt,
  resolvePlayerMovement,
} from '../systems/terrainMath';
import { KhmerSurvivorModel } from './KhmerSurvivorModel';
import { ThirdPersonCameraRig } from './ThirdPersonCameraRig';

const COMPASS_DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export interface InspectOutcome {
  title: string;
  body: string;
}

export class PlayerController {
  public yaw: number;
  public pitch = -0.14;
  public facingYaw: number;
  public flashlightOn = true;
  public cameraMode: CameraMode = 'third_person';
  public currentFloorY = 0;
  public isUnderground = false;
  public activeZoneId: string | null = null;
  public movementMode: PlayerMovementMode = 'idle';

  private physics: PlayerPhysicsState;
  private isCrouched = false;
  private bobDistance = 0;
  private nextFootstepDist = 1.45;
  private cameraDistance = 3.4;
  private nearestInteractable: WorldInteractable | null = null;
  private discoveredClues = new Set<string>();
  private objectiveText = 'Explore the village & inspect nearby clues';
  private lastSurface: FootstepSurface = 'dirt';
  private threatLevel: ThreatLevel = 'calm';
  private dangerBearing: string | null = null;
  private damageFlash = 0;
  private cameraTrauma = 0;
  private timeSinceLastHitSec = 99;

  public readonly survivor: KhmerSurvivorModel;
  private readonly cameraRig = new ThirdPersonCameraRig();
  public readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();

  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _lookTarget = new THREE.Vector3();
  private readonly _torchOrigin = new THREE.Vector3();
  private readonly _torchAim = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    const startX = PROJECT_MANIFEST.playerSpawn.x;
    const startZ = PROJECT_MANIFEST.playerSpawn.z;
    const startY = getTerrainHeightAt(startX, startZ);

    this.currentFloorY = startY;
    this.yaw = PROJECT_MANIFEST.playerSpawn.yawRadians;
    this.facingYaw = this.yaw;
    this.physics = createInitialPlayerPhysicsState(startX, startY, startZ);

    this.survivor = new KhmerSurvivorModel(scene);
    this.survivor.setPositionAndYaw(startX, startY, startZ, this.facingYaw);

    this.flashlight = new THREE.SpotLight(
      WORLD_PALETTE.flashlightHex,
      8.5,
      38,
      Math.PI / 5.0,
      0.56,
      1.3,
    );
    this.flashlight.castShadow = false;
    scene.add(this.flashlight);
    scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.cameraRig.snapToPlayer(
      startX,
      startY,
      startZ,
      this.yaw,
      this.pitch,
      this.cameraDistance,
      this.cameraMode,
    );
  }

  public get x(): number {
    return this.physics.x;
  }

  public get y(): number {
    return this.physics.y;
  }

  public get z(): number {
    return this.physics.z;
  }

  public get health(): number {
    return this.physics.health;
  }

  public getCluesDiscoveredCount(): number {
    return this.discoveredClues.size;
  }

  public setVisible(visible: boolean): void {
    this.survivor.root.visible = visible;
  }

  public setPreferredCameraDistance(distance: number): void {
    this.cameraDistance = THREE.MathUtils.clamp(distance, 2.2, 5.4);
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'third_person' ? 'first_person' : 'third_person';
    this.survivor.setFirstPersonHidden(this.cameraMode === 'first_person');
    return this.cameraMode;
  }

  public reset(): void {
    const startX = PROJECT_MANIFEST.playerSpawn.x;
    const startZ = PROJECT_MANIFEST.playerSpawn.z;
    const startY = getTerrainHeightAt(startX, startZ);

    this.currentFloorY = startY;
    this.isUnderground = false;
    this.activeZoneId = null;
    this.isCrouched = false;
    this.yaw = PROJECT_MANIFEST.playerSpawn.yawRadians;
    this.facingYaw = this.yaw;
    this.pitch = -0.14;
    this.bobDistance = 0;
    this.nextFootstepDist = 1.45;
    this.flashlightOn = true;
    this.flashlight.intensity = 8.5;
    this.movementMode = 'idle';
    this.nearestInteractable = null;
    this.discoveredClues.clear();
    this.objectiveText = 'Explore the village & inspect nearby clues';
    this.threatLevel = 'calm';
    this.dangerBearing = null;
    this.damageFlash = 0;
    this.cameraTrauma = 0;
    this.timeSinceLastHitSec = 99;
    this.physics = createInitialPlayerPhysicsState(startX, startY, startZ);
    this.survivor.setFirstPersonHidden(this.cameraMode === 'first_person');
    this.survivor.setPositionAndYaw(startX, startY, startZ, this.facingYaw);
    this.cameraRig.snapToPlayer(
      startX,
      startY,
      startZ,
      this.yaw,
      this.pitch,
      this.cameraDistance,
      this.cameraMode,
    );
  }

  public setSpawnPose(x: number, z: number, yaw: number, floorY?: number): void {
    const baseFloor = floorY !== undefined ? floorY : getTerrainHeightAt(x, z);
    this.currentFloorY = baseFloor;
    this.isUnderground = baseFloor < -1.65;
    this.activeZoneId = null;
    this.yaw = yaw;
    this.facingYaw = yaw;
    this.pitch = -0.14;
    this.isCrouched = false;
    this.physics = createInitialPlayerPhysicsState(x, baseFloor, z);
    this.survivor.setPositionAndYaw(x, baseFloor, z, this.facingYaw);
    this.cameraRig.snapToPlayer(
      x,
      baseFloor,
      z,
      this.yaw,
      this.pitch,
      this.cameraDistance,
      this.cameraMode,
    );
  }

  public setFlashlight(enabled: boolean, soundBus?: SoundEventBus, nowSec = 0): void {
    this.flashlightOn = enabled;
    this.flashlight.intensity = enabled ? 8.5 : 0;
    if (soundBus) {
      soundBus.emit(
        'flashlight',
        this.physics.x,
        this.physics.y,
        this.physics.z,
        this.isUnderground,
        nowSec,
      );
    }
  }

  public applyDamage(amount: number): boolean {
    if (amount <= 0) return false;
    const res = applyPlayerDamage(this.physics, amount);
    this.damageFlash = 1.0;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);
    this.timeSinceLastHitSec = 0;
    return res.defeated;
  }

  public setThreatTelemetry(threatLevel: ThreatLevel, dangerBearing: string | null): void {
    this.threatLevel = threatLevel;
    this.dangerBearing = dangerBearing;
  }

  public tickEffectsAndRecovery(dt: number, difficulty: DifficultyTuning): void {
    const safeDt = Math.min(Math.max(0, dt), 0.05);
    this.damageFlash = Math.max(0, this.damageFlash - safeDt * 2.1);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - safeDt * 1.9);
    this.timeSinceLastHitSec += safeDt;

    stepHealthRecovery(
      this.physics,
      safeDt,
      this.timeSinceLastHitSec,
      this.threatLevel === 'calm',
      difficulty.calmRegenRate,
      difficulty.calmRegenCap,
      difficulty.calmRegenDelaySec,
    );
  }

  public getTargetContext(): PlayerTargetContext {
    return {
      x: this.physics.x,
      y: this.physics.y,
      z: this.physics.z,
      yaw: this.yaw,
      isUnderground: this.isUnderground,
      isCrouched: this.isCrouched,
      isSprinting: this.movementMode === 'run',
      flashlightOn: this.flashlightOn,
    };
  }

  private detectFootstepSurface(): FootstepSurface {
    if (this.isUnderground) return 'underground';
    if (this.activeZoneId) {
      if (
        this.activeZoneId.includes('bridge') ||
        this.activeZoneId.includes('house') ||
        this.activeZoneId.includes('hut') ||
        this.activeZoneId.includes('market')
      ) {
        return 'wood';
      }
      if (
        this.activeZoneId.includes('pagoda') ||
        this.activeZoneId.includes('temple') ||
        this.activeZoneId.includes('school')
      ) {
        return 'stone';
      }
    }
    return 'dirt';
  }

  public isJumpAllowedHere(): boolean {
    if (this.isCrouched || this.isUnderground) return false;
    if (this.activeZoneId === 'hero_house_deck' || this.activeZoneId === 'school_veranda') {
      return false;
    }
    return true;
  }

  public tryInteract(
    audio: AmbientHorrorAudio,
    soundBus?: SoundEventBus,
    nowSec = 0,
  ): InspectOutcome | null {
    const target = findNearestInteractable(this.physics.x, this.physics.z, this.isUnderground);
    if (!target) return null;

    this.physics.interactTimer = 0.52;
    this.facingYaw = Math.atan2(this.physics.x - target.x, this.physics.z - target.z);
    audio.playInteractInspect();

    if (soundBus) {
      const evtType = target.id.includes('door') ? 'door' : 'interact';
      soundBus.emit(evtType, this.physics.x, this.physics.y, this.physics.z, this.isUnderground, nowSec);
    }

    this.discoveredClues.add(target.id);
    if (target.id === 'hero_house_letter' && this.discoveredClues.size < 3) {
      this.objectiveText = 'Investigate the Pagoda, Well, or Underground Chamber';
    } else if (target.id === 'underground_crystal_pedestal') {
      this.objectiveText = 'Examine the Sealed Stone Door inside the chamber';
    } else if (this.discoveredClues.size >= 3) {
      this.objectiveText = `Clues uncovered (${this.discoveredClues.size}/10) · Survive the night`;
    }

    return {
      title: target.label,
      body: target.inspectNote,
    };
  }

  public update(
    dt: number,
    input: InputFrame,
    lookSensitivity: number,
    collisionWorld: CollisionWorld,
    audio: AmbientHorrorAudio,
    soundBus?: SoundEventBus,
    nowSec = 0,
  ): void {
    const safeDt = Math.min(Math.max(0, dt), 0.05);

    // 1. Camera look & optional scroll zoom
    const sensScale = 0.0026 * lookSensitivity;
    this.yaw -= input.lookDeltaX * sensScale;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - input.lookDeltaY * sensScale,
      -1.08,
      0.95,
    );

    if (Math.abs(input.cameraZoomDelta) > 0.001 && this.cameraMode === 'third_person') {
      this.cameraDistance = THREE.MathUtils.clamp(
        this.cameraDistance + input.cameraZoomDelta,
        2.2,
        5.4,
      );
    }

    if (input.crouchToggle) {
      this.isCrouched = !this.isCrouched;
    }

    // 2. Compute camera-relative horizontal desired direction
    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    const rawMag = Math.hypot(input.moveForward, input.moveRight);
    const moveIntensity = Math.min(1, rawMag);
    let desiredDirX = 0;
    let desiredDirZ = 0;
    if (rawMag > 0.04) {
      desiredDirX =
        (this._forward.x * input.moveForward + this._right.x * input.moveRight) / rawMag;
      desiredDirZ =
        (this._forward.z * input.moveForward + this._right.z * input.moveRight) / rawMag;
    }

    // 3. Step horizontal physics, stamina, crouch & jump trigger
    const stepOut = stepHorizontalAndResources(this.physics, {
      dt: safeDt,
      desiredDirX,
      desiredDirZ,
      moveIntensity,
      wantsSprint: input.sprint,
      wantsCrouch: this.isCrouched,
      jumpPressed: input.jumpPressed,
      isUnderground: this.isUnderground,
      jumpAllowed: this.isJumpAllowedHere(),
    });

    if (stepOut.didJump) {
      audio.playJumpTakeoff();
      soundBus?.emit('jump', this.physics.x, this.physics.y, this.physics.z, this.isUnderground, nowSec);
    }

    // 4. Resolve horizontal movement against world obstacles & playable bounds
    const circles = this.isUnderground
      ? collisionWorld.undergroundCircles
      : collisionWorld.circles;
    const boxes = this.isUnderground
      ? collisionWorld.undergroundBoxes
      : collisionWorld.boxes;

    const resolved = resolvePlayerMovement(
      stepOut.targetX,
      stepOut.targetZ,
      PLAYER_CONSTANTS.playerRadius,
      circles,
      boxes,
      PROJECT_MANIFEST.worldPlayableRadius,
    );

    const actualStep = Math.hypot(resolved.x - this.physics.x, resolved.z - this.physics.z);
    if (actualStep < 0.0005 && moveIntensity < 0.05) {
      this.physics.velX = 0;
      this.physics.velZ = 0;
    }
    this.physics.x = resolved.x;
    this.physics.z = resolved.z;

    // 5. Multi-level vertical surface evaluation & jump grounding
    const surface = getWalkableSurfaceHeightAt(
      this.physics.x,
      this.physics.z,
      this.currentFloorY,
      collisionWorld.walkableZones,
    );
    this.currentFloorY = surface.y;
    this.activeZoneId = surface.zoneId;
    this.isUnderground = surface.isUnderground;

    const verticalOut = stepVerticalGrounding(this.physics, surface.y, safeDt);
    this.lastSurface = this.detectFootstepSurface();
    if (verticalOut.landed) {
      audio.playLandingThud(this.lastSurface);
      soundBus?.emit('land', this.physics.x, this.physics.y, this.physics.z, this.isUnderground, nowSec);
    }

    // 6. Surface-aware footstep cadence & AI noise emission
    const horizSpeed = Math.hypot(this.physics.velX, this.physics.velZ);
    if (this.physics.isGrounded && actualStep > 0.001) {
      this.bobDistance += actualStep;
      if (this.bobDistance >= this.nextFootstepDist) {
        const strideGap = this.isCrouched ? 1.25 : stepOut.isSprinting ? 1.8 : 1.52;
        this.nextFootstepDist = this.bobDistance + strideGap;
        const stepMode = this.isCrouched ? 'crouch' : stepOut.isSprinting ? 'run' : 'walk';
        audio.playFootstep(this.lastSurface, stepMode);
        soundBus?.emit(
          this.isCrouched ? 'crouch_step' : stepOut.isSprinting ? 'run' : 'walk',
          this.physics.x,
          this.physics.y,
          this.physics.z,
          this.isUnderground,
          nowSec,
        );
      }
    }

    // 7. Battery trickle & movement mode
    stepFlashlightBattery(this.physics, this.flashlightOn, safeDt);
    this.movementMode = resolveMovementMode(this.physics, stepOut.isSprinting);

    // 8. Smooth character turning toward movement or camera look
    const prevFacing = this.facingYaw;
    if (this.cameraMode === 'first_person') {
      this.facingYaw = this.yaw;
    } else if (moveIntensity > 0.08 && (Math.abs(desiredDirX) > 0.01 || Math.abs(desiredDirZ) > 0.01)) {
      const targetFacing = Math.atan2(-desiredDirX, -desiredDirZ);
      const delta = wrapAngleDelta(this.facingYaw, targetFacing);
      this.facingYaw += delta * (1 - Math.exp(-12 * safeDt));
    } else {
      const diff = wrapAngleDelta(this.facingYaw, this.yaw);
      if (Math.abs(diff) > 0.85 || this.physics.interactTimer > 0.02) {
        this.facingYaw += diff * (1 - Math.exp(-6 * safeDt));
      }
    }
    const yawDelta = wrapAngleDelta(prevFacing, this.facingYaw);

    // 9. Update 3D survivor model transform & joint animations
    this.survivor.setPositionAndYaw(this.physics.x, this.physics.y, this.physics.z, this.facingYaw);
    this.survivor.updateAnimation(safeDt, {
      mode: this.movementMode,
      horizontalSpeed: horizSpeed,
      maxRunSpeed: PLAYER_CONSTANTS.sprintSpeed,
      cameraPitch: this.pitch,
      yawDelta,
      isGrounded: this.physics.isGrounded,
      crouchBlend: this.physics.crouchBlend,
      interactTimer: this.physics.interactTimer,
      landingSquash: this.physics.landingSquash,
      groundClearance: Math.max(0, this.physics.y - this.currentFloorY),
      flashlightOn: this.flashlightOn,
    });

    // 10. Query nearest context interactable
    this.nearestInteractable = findNearestInteractable(
      this.physics.x,
      this.physics.z,
      this.isUnderground,
    );
  }

  public syncCamera(camera: THREE.PerspectiveCamera, dt = 0.016, elapsedSec = 0): void {
    const horizSpeed = Math.hypot(this.physics.velX, this.physics.velZ);
    const collisionWorld = (camera.userData as { collisionWorld?: CollisionWorld }).collisionWorld;
    if (collisionWorld) {
      this.cameraRig.updateAndApply(camera, {
        dt,
        playerX: this.physics.x,
        playerY: this.physics.y,
        playerZ: this.physics.z,
        floorY: this.currentFloorY,
        yaw: this.yaw,
        pitch: this.pitch,
        crouchBlend: this.physics.crouchBlend,
        bobDistance: this.bobDistance,
        horizontalSpeed: horizSpeed,
        isGrounded: this.physics.isGrounded,
        isUnderground: this.isUnderground,
        targetDistance: this.cameraDistance,
        mode: this.cameraMode,
        collisionWorld,
      });
    }

    // Apply decaying trauma^2 camera shake on ghost attack impact
    if (this.cameraTrauma > 0.01) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.14;
      camera.position.x += Math.sin(elapsedSec * 47.0) * shake;
      camera.position.y += Math.cos(elapsedSec * 53.0) * shake * 0.7;
      camera.rotation.z += Math.sin(elapsedSec * 41.0) * shake * 0.25;
    }

    // Align SpotLight cleanly to survivor hand socket (3P) or eye view (1P)
    if (this.cameraMode === 'first_person') {
      const eyeY =
        this.physics.y +
        THREE.MathUtils.lerp(
          PLAYER_CONSTANTS.standingEyeHeight,
          PLAYER_CONSTANTS.crouchedEyeHeight,
          this.physics.crouchBlend,
        );
      this.flashlight.position.set(
        this.physics.x + Math.cos(this.yaw) * 0.16,
        eyeY - 0.18,
        this.physics.z - Math.sin(this.yaw) * 0.16,
      );
      const cosPitch = Math.cos(this.pitch);
      this._lookTarget.set(
        this.physics.x - Math.sin(this.yaw) * cosPitch * 8,
        eyeY + Math.sin(this.pitch) * 8,
        this.physics.z - Math.cos(this.yaw) * cosPitch * 8,
      );
      this.flashlightTarget.position.copy(this._lookTarget);
    } else {
      this.survivor.getFlashlightWorldPose(this._torchOrigin, this._torchAim);
      this.flashlight.position.copy(this._torchOrigin);
      this.cameraRig.getLookTarget(this._lookTarget);
      this.flashlightTarget.position.lerpVectors(this._torchAim, this._lookTarget, 0.55);
    }
  }

  public getHudSnapshot(): PlayerStatusSnapshot {
    return {
      health: Math.round(this.physics.health),
      maxHealth: PLAYER_CONSTANTS.maxHealth,
      stamina: Math.round(this.physics.stamina),
      maxStamina: PLAYER_CONSTANTS.maxStamina,
      flashlightOn: this.flashlightOn,
      flashlightBattery: Math.round(this.physics.flashlightBattery),
      cameraMode: this.cameraMode,
      movementMode: this.movementMode,
      isCrouched: this.isCrouched,
      isGrounded: this.physics.isGrounded,
      interactionId: this.nearestInteractable?.id ?? null,
      interactionPrompt: this.nearestInteractable?.label ?? null,
      objectiveText: this.objectiveText,
      threatLevel: this.threatLevel,
      dangerBearing: this.dangerBearing,
      damageFlash: Number(this.damageFlash.toFixed(2)),
    };
  }

  public getCompassBearing(): string {
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const deg = ((Math.atan2(fx, -fz) * 180) / Math.PI + 360) % 360;
    const idx = Math.round(deg / 45) % 8;
    return COMPASS_DIRECTIONS[idx];
  }

  public getCurrentZoneLabel(): string {
    if (this.isUnderground) {
      if (this.activeZoneId === 'cave_hidden_storage') return 'Hidden Storage Chamber';
      if (this.activeZoneId === 'underground_puzzle_chamber') return 'Ancient Puzzle Chamber';
      if (
        this.activeZoneId === 'temple_underground_chamber' ||
        this.activeZoneId === 'temple_underground_stairs'
      ) {
        return 'Temple Underground Chamber';
      }
      return 'Underground Cave';
    }

    if (this.activeZoneId === 'bridge_north' || this.activeZoneId === 'bridge_south') {
      return 'River Bridge';
    }

    if (Math.hypot(this.x - 1.6, this.z + 6.2) < 8.0) return 'Old Khmer Stilt House';
    if (Math.hypot(this.x + 15.5, this.z - 5.5) < 7.5) return 'West Abandoned House';
    if (Math.hypot(this.x - 15.5, this.z - 6.5) < 8.5) return 'East Homestead & Granary';
    if (Math.hypot(this.x - 2.5, this.z - 11.5) < 5.5) return 'Spirit House Shrine';
    if (Math.hypot(this.x - 11.5, this.z - 24.5) < 8.5) return 'Abandoned Marketplace';
    if (Math.hypot(this.x + 38, this.z + 34) < 17.5) return 'Buddhist Pagoda (Wat)';
    if (Math.hypot(this.x - 4, this.z + 60) < 19.5) return 'Ancient Khmer Temple';
    if (Math.hypot(this.x + 48, this.z - 8) < 14.5) return 'Abandoned Rural School';
    if (Math.hypot(this.x + 19, this.z - 41) < 6.0) return 'Mysterious Village Well';
    if (Math.hypot(this.x + 36, this.z - 46) < 13.5) return 'Old Cemetery';
    if (Math.hypot(this.x - 44, this.z - 26) < 16.5) return 'Moonlit Lotus Lake';
    if (this.x > 33 && this.z > -36 && this.z < 14) return 'Rice Fields';
    if (Math.abs(this.x - getRiverCenterX(this.z)) < 7.5) return 'Village Riverbank';
    if (this.x < -19 && this.z > 12 && this.z < 34) return 'Bamboo Forest';
    if (Math.hypot(this.x, this.z) > 64) return 'Haunted Tropical Forest';
    if (this.z > 18) return 'South Village Path';
    return 'Cambodian Village';
  }

  public dispose(scene: THREE.Scene): void {
    this.survivor.dispose(scene);
    scene.remove(this.flashlight, this.flashlightTarget);
  }
}
