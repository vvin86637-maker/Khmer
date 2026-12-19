import * as THREE from 'three';
import type { CollisionWorld } from '../gameplay/CollisionWorld';
import { resolveThirdPersonCameraPosition } from '../systems/cameraMath';
import {
  type CameraMode,
  PLAYER_CONSTANTS,
  smoothToward,
} from '../systems/playerState';

export interface CameraRigInput {
  dt: number;
  playerX: number;
  playerY: number; // ground-integrated feet Y
  playerZ: number;
  floorY: number;
  yaw: number;
  pitch: number;
  crouchBlend: number;
  bobDistance: number;
  horizontalSpeed: number;
  isGrounded: boolean;
  isUnderground: boolean;
  isRoofedInterior?: boolean;
  targetDistance: number;
  mode: CameraMode;
  collisionWorld: CollisionWorld;
}

export class ThirdPersonCameraRig {
  private camX = 0;
  private camY = 1.6;
  private camZ = 0;
  private pivotX = 0;
  private pivotY = 1.4;
  private pivotZ = 0;
  private currentDistance = 3.4;
  private initialized = false;

  private readonly _lookTarget = new THREE.Vector3();

  public snapToPlayer(
    playerX: number,
    playerY: number,
    playerZ: number,
    yaw: number,
    pitch: number,
    targetDistance: number,
    mode: CameraMode,
  ): void {
    this.pivotX = playerX;
    this.pivotY = playerY + PLAYER_CONSTANTS.thirdPersonPivotStanding;
    this.pivotZ = playerZ;
    this.currentDistance = mode === 'first_person' ? 0 : targetDistance;

    if (mode === 'first_person') {
      this.camX = playerX;
      this.camY = playerY + PLAYER_CONSTANTS.standingEyeHeight;
      this.camZ = playerZ;
    } else {
      const cosP = Math.cos(pitch);
      const backX = Math.sin(yaw) * cosP;
      const backY = -Math.sin(pitch);
      const backZ = Math.cos(yaw) * cosP;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      this.camX = this.pivotX + backX * targetDistance + rightX * 0.4;
      this.camY = this.pivotY + backY * targetDistance + 0.16;
      this.camZ = this.pivotZ + backZ * targetDistance + rightZ * 0.4;
    }
    this.initialized = true;
  }

  public updateAndApply(camera: THREE.PerspectiveCamera, input: CameraRigInput): void {
    const dt = Math.min(Math.max(0, input.dt), 0.05);

    if (!this.initialized) {
      this.snapToPlayer(
        input.playerX,
        input.playerY,
        input.playerZ,
        input.yaw,
        input.pitch,
        input.targetDistance,
        input.mode,
      );
    }

    const bobAmp = input.isGrounded && input.horizontalSpeed > 0.25 ? 0.028 : 0.005;
    const bobOffset = Math.sin(input.bobDistance * 2.6) * bobAmp;

    if (input.mode === 'first_person') {
      const eyeOffset =
        THREE.MathUtils.lerp(
          PLAYER_CONSTANTS.standingEyeHeight,
          PLAYER_CONSTANTS.crouchedEyeHeight,
          input.crouchBlend,
        ) + bobOffset;

      this.camX = smoothToward(this.camX, input.playerX, 24, dt);
      this.camY = smoothToward(this.camY, input.playerY + eyeOffset, 20, dt);
      this.camZ = smoothToward(this.camZ, input.playerZ, 24, dt);

      camera.position.set(this.camX, this.camY, this.camZ);

      const cosP = Math.cos(input.pitch);
      this._lookTarget.set(
        this.camX - Math.sin(input.yaw) * cosP * 8,
        this.camY + Math.sin(input.pitch) * 8,
        this.camZ - Math.cos(input.yaw) * cosP * 8,
      );
      camera.lookAt(this._lookTarget);
      return;
    }

    // Third-person follow pivot (smoothly damped)
    const desiredPivotY =
      input.playerY +
      THREE.MathUtils.lerp(
        PLAYER_CONSTANTS.thirdPersonPivotStanding,
        PLAYER_CONSTANTS.thirdPersonPivotCrouched,
        input.crouchBlend,
      ) +
      bobOffset * 0.5;

    this.pivotX = smoothToward(this.pivotX, input.playerX, 16, dt);
    this.pivotY = smoothToward(this.pivotY, desiredPivotY, 14, dt);
    this.pivotZ = smoothToward(this.pivotZ, input.playerZ, 16, dt);

    // Subtle right-shoulder horror framing offset (tighter underground so cave walls stay spacious)
    const shoulderOffset = input.isUnderground ? 0.22 : 0.4;
    const desiredDist = input.isUnderground
      ? Math.min(input.targetDistance, 2.35)
      : input.targetDistance;

    const cosP = Math.cos(input.pitch);
    const backX = Math.sin(input.yaw) * cosP;
    const backY = -Math.sin(input.pitch);
    const backZ = Math.cos(input.yaw) * cosP;
    const rightX = Math.cos(input.yaw);
    const rightZ = -Math.sin(input.yaw);

    const rawDesiredX = this.pivotX + backX * desiredDist + rightX * shoulderOffset;
    const rawDesiredY = this.pivotY + backY * desiredDist + 0.16;
    const rawDesiredZ = this.pivotZ + backZ * desiredDist + rightZ * shoulderOffset;

    const boxes = input.isUnderground
      ? input.collisionWorld.undergroundBoxes
      : input.collisionWorld.boxes;
    const circles = input.isUnderground
      ? input.collisionWorld.undergroundCircles
      : input.collisionWorld.circles;

    const resolved = resolveThirdPersonCameraPosition({
      pivotX: this.pivotX,
      pivotY: this.pivotY,
      pivotZ: this.pivotZ,
      desiredX: rawDesiredX,
      desiredY: rawDesiredY,
      desiredZ: rawDesiredZ,
      boxes,
      circles,
      isUnderground: input.isUnderground,
      isRoofedInterior: input.isRoofedInterior,
      floorY: input.floorY,
      minDistance: 0.68,
    });

    // Pull in fast when colliding, ease back smoothly when unobstructed
    const distLambda = resolved.distance < this.currentDistance ? 22 : 9;
    this.currentDistance = smoothToward(this.currentDistance, resolved.distance, distLambda, dt);

    const posLambda = 18;
    const nextCamX = smoothToward(this.camX, resolved.x, posLambda, dt);
    const nextCamY = smoothToward(this.camY, resolved.y, posLambda, dt);
    const nextCamZ = smoothToward(this.camZ, resolved.z, posLambda, dt);

    // Final post-smoothing obstruction guard so sweeping the camera never cuts through wall corners
    const safety = resolveThirdPersonCameraPosition({
      pivotX: this.pivotX,
      pivotY: this.pivotY,
      pivotZ: this.pivotZ,
      desiredX: nextCamX,
      desiredY: nextCamY,
      desiredZ: nextCamZ,
      boxes,
      circles,
      isUnderground: input.isUnderground,
      isRoofedInterior: input.isRoofedInterior,
      floorY: input.floorY,
      minDistance: 0.62,
    });

    this.camX = safety.collided ? safety.x : nextCamX;
    this.camY = safety.collided ? safety.y : nextCamY;
    this.camZ = safety.collided ? safety.z : nextCamZ;

    camera.position.set(this.camX, this.camY, this.camZ);

    // Look ahead along camera aim ray through the shoulder anchor
    const lookAnchorX = this.pivotX + rightX * (shoulderOffset * 0.65);
    const lookAnchorY = this.pivotY + 0.08;
    const lookAnchorZ = this.pivotZ + rightZ * (shoulderOffset * 0.65);

    this._lookTarget.set(
      lookAnchorX - Math.sin(input.yaw) * cosP * 10,
      lookAnchorY + Math.sin(input.pitch) * 10,
      lookAnchorZ - Math.cos(input.yaw) * cosP * 10,
    );
    camera.lookAt(this._lookTarget);
  }

  public getLookTarget(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this._lookTarget);
  }
}
