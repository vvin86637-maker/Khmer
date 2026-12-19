import * as THREE from 'three';
import type { AmbientHorrorAudio } from '../audio/AmbientHorrorAudio';
import type { CollisionWorld } from '../gameplay/CollisionWorld';
import type { InputFrame } from '../gameplay/InputManager';
import { findNearestInteractable, type WorldInteractable } from '../gameplay/InteractableRegistry';
import type { WorldPickupPool } from '../models/WorldPickupPool';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { HauntedVillageScene } from '../scenes/HauntedVillageScene';
import { getDifficultyTuning, type DifficultyLevel, type DifficultyTuning } from '../systems/DifficultyConfig';
import type { PlayerTargetContext } from '../systems/ghostNavigation';
import {
  applyBatteryUse,
  applyMedkitUse,
  applyPlayerDamage,
  type CameraMode,
  createInitialInventory,
  createInitialPlayerPhysicsState,
  type FootstepSurface,
  PLAYER_CONSTANTS,
  type PlayerInventory,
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
import {
  type QuestSystem,
  STORY_DOCUMENTS,
  type WorldPickupDef,
} from '../systems/QuestSystem';
import type { SaveGameData } from '../systems/SaveManager';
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
  bodyKm?: string;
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
  private inventory: PlayerInventory = createInitialInventory();
  private collectedPickups = new Set<string>();
  private isCrouched = false;
  private bobDistance = 0;
  private nextFootstepDist = 1.45;
  private cameraDistance = 3.4;
  private nearestInteractable: WorldInteractable | null = null;
  private nearestPickup: WorldPickupDef | null = null;
  private discoveredClues = new Set<string>();
  private lastSurface: FootstepSurface = 'dirt';
  private threatLevel: ThreatLevel = 'calm';
  private dangerBearing: string | null = null;
  private damageFlash = 0;
  private cameraTrauma = 0;
  private flashlightFlickerTimer = 0;
  private timeSinceLastHitSec = 99;
  private difficultyTuning: DifficultyTuning = getDifficultyTuning('normal');

  public readonly survivor: KhmerSurvivorModel;
  private readonly cameraRig = new ThirdPersonCameraRig();
  public readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget = new THREE.Object3D();

  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _lookTarget = new THREE.Vector3();
  private readonly _torchOrigin = new THREE.Vector3();
  private readonly _torchAim = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private readonly quest: QuestSystem,
  ) {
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

  public getCollectedPickupsSet(): ReadonlySet<string> {
    return this.collectedPickups;
  }

  public setDifficultyTuning(tuning: DifficultyTuning): void {
    this.difficultyTuning = tuning;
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
    this.cameraRig.snapToPlayer(
      this.physics.x,
      this.physics.y,
      this.physics.z,
      this.yaw,
      this.pitch,
      this.cameraDistance,
      this.cameraMode,
    );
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
    this.nearestPickup = null;
    this.discoveredClues.clear();
    this.collectedPickups.clear();
    this.inventory = createInitialInventory();
    this.threatLevel = 'calm';
    this.dangerBearing = null;
    this.damageFlash = 0;
    this.cameraTrauma = 0;
    this.flashlightFlickerTimer = 0;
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

  public setFlashlight(enabled: boolean, soundBus?: SoundEventBus, nowSec = 0): boolean {
    if (enabled && this.physics.flashlightBattery <= 0) {
      this.flashlightOn = false;
      this.flashlight.intensity = 0;
      return false;
    }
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
    return this.flashlightOn;
  }

  public applyDamage(amount: number): boolean {
    if (amount <= 0) return false;
    const res = applyPlayerDamage(this.physics, amount);
    this.damageFlash = 1.0;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);
    this.timeSinceLastHitSec = 0;
    return res.defeated;
  }

  public triggerJumpScareJolt(): void {
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
    this.flashlightFlickerTimer = Math.max(this.flashlightFlickerTimer, 1.4);
  }

  public triggerLightFlickerFx(): void {
    this.flashlightFlickerTimer = Math.max(this.flashlightFlickerTimer, 2.4);
  }

  public setThreatTelemetry(threatLevel: ThreatLevel, dangerBearing: string | null): void {
    this.threatLevel = threatLevel;
    this.dangerBearing = dangerBearing;
  }

  public tickEffectsAndRecovery(
    dt: number,
    difficulty: DifficultyTuning,
    elapsedSec = 0,
  ): void {
    const safeDt = Math.min(Math.max(0, dt), 0.05);
    this.damageFlash = Math.max(0, this.damageFlash - safeDt * 2.1);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - safeDt * 1.9);
    this.flashlightFlickerTimer = Math.max(0, this.flashlightFlickerTimer - safeDt);
    this.timeSinceLastHitSec += safeDt;

    if (this.flashlightOn) {
      const bat = this.physics.flashlightBattery;
      const baseIntensity = bat < 15 ? 4.8 + (bat / 15) * 3.7 : 8.5;
      const isFlickering = this.flashlightFlickerTimer > 0 || (bat > 0 && bat < 15);
      if (isFlickering) {
        const pulse = Math.sin(elapsedSec * 46) * Math.sin(elapsedSec * 19);
        this.flashlight.intensity = pulse < -0.25 ? 0.6 : baseIntensity * (0.7 + Math.abs(pulse) * 0.35);
      } else {
        this.flashlight.intensity = baseIntensity;
      }
    } else {
      this.flashlight.intensity = 0;
    }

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

  public useMedkit(audio: AmbientHorrorAudio): InspectOutcome | null {
    const res = applyMedkitUse(this.physics, this.inventory);
    if (!res.used) {
      return {
        title: 'Herbal Medical Kit',
        body:
          this.inventory.medkits <= 0
            ? 'No medical supplies remaining. Search houses, the pagoda, or the school.'
            : 'Health is already full.',
        bodyKm:
          this.inventory.medkits <= 0
            ? 'អស់ថ្នាំសង្គ្រោះហើយ។ សូមស្វែងរកតាមផ្ទះ វត្ត ឬសាលារៀន។'
            : 'ឈាមរបស់អ្នកពេញរួចហើយ។',
      };
    }
    audio.playUseItemCue();
    return {
      title: 'Medical Supply Used',
      body: `Restored +${res.healed} HP (${Math.round(this.physics.health)}/100).`,
      bodyKm: `បានព្យាបាលរបួស +${res.healed} HP។`,
    };
  }

  public useBattery(audio: AmbientHorrorAudio): InspectOutcome | null {
    const res = applyBatteryUse(this.physics, this.inventory);
    if (!res.used) {
      return {
        title: 'Lantern Battery',
        body:
          this.inventory.batteries <= 0
            ? 'No spare batteries remaining. Search village paths and the underground cave.'
            : 'Lantern charge is already full.',
        bodyKm:
          this.inventory.batteries <= 0
            ? 'អស់ថ្មពិលបម្រុងហើយ។ សូមស្វែងរកតាមផ្លូវភូមិ និងរូងក្រោមដី។'
            : 'ថ្មពិលពេញរួចហើយ។',
      };
    }
    audio.playUseItemCue();
    if (!this.flashlightOn && this.physics.flashlightBattery > 0) {
      this.setFlashlight(true);
    }
    return {
      title: 'Battery Replaced',
      body: `Recharged lantern +${res.restored}% (${Math.round(this.physics.flashlightBattery)}%).`,
      bodyKm: `បានប្តូរថ្មពិល +${res.restored}% រួចរាល់។`,
    };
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
        this.activeZoneId.includes('school') ||
        this.activeZoneId.includes('hospital')
      ) {
        return 'stone';
      }
    }
    return 'dirt';
  }

  public isRoofedInteriorZone(): boolean {
    const id = this.activeZoneId;
    if (!id) return false;
    return (
      id.includes('house_deck') ||
      id === 'school_interior_floor' ||
      id === 'school_veranda' ||
      id === 'hospital_interior_floor' ||
      id === 'pagoda_vihear_floor' ||
      id === 'pagoda_sala_floor'
    );
  }

  public isJumpAllowedHere(): boolean {
    if (this.isCrouched || this.isUnderground) return false;
    if (this.isRoofedInteriorZone()) {
      return false;
    }
    return true;
  }

  private applyChapterReward(
    chapterRewardHp: number,
    chapterRewardBattery: number,
    audio: AmbientHorrorAudio,
  ): void {
    this.physics.health = Math.min(PLAYER_CONSTANTS.maxHealth, this.physics.health + chapterRewardHp);
    this.physics.flashlightBattery = Math.min(100, this.physics.flashlightBattery + chapterRewardBattery);
    this.physics.stamina = PLAYER_CONSTANTS.maxStamina;
    this.physics.staminaExhausted = false;
    audio.playQuestComplete();
  }

  public tryInteract(
    audio: AmbientHorrorAudio,
    world: HauntedVillageScene,
    soundBus?: SoundEventBus,
    nowSec = 0,
  ): InspectOutcome | null {
    // 1. Prioritize collecting nearby 3D survival items / keys / documents
    const pickup = world.pickups.findNearestUncollected(
      this.physics.x,
      this.physics.z,
      this.isUnderground,
      2.4,
    );
    if (pickup) {
      world.pickups.markCollected(pickup.id);
      this.collectedPickups.add(pickup.id);
      this.physics.interactTimer = 0.45;
      this.facingYaw = Math.atan2(this.physics.x - pickup.x, this.physics.z - pickup.z);
      audio.playPickupChime(pickup.kind);
      soundBus?.emit('interact', this.physics.x, this.physics.y, this.physics.z, this.isUnderground, nowSec);

      if (pickup.kind === 'battery') {
        this.inventory.batteries += 1;
        return {
          title: `Collected · ${pickup.label}`,
          body: `Added +1 Battery to pack (${this.inventory.batteries}). Press [2] or tap Bat to recharge.`,
          bodyKm: `រកឃើញ${pickup.labelKm} (+1)។ ចុច [2] ដើម្បីបញ្ចូលថ្មពិល។`,
        };
      }

      if (pickup.kind === 'medkit') {
        this.inventory.medkits += 1;
        return {
          title: `Collected · ${pickup.label}`,
          body: `Added +1 Medical Supply (${this.inventory.medkits}). Press [1] or tap Med to heal.`,
          bodyKm: `រកឃើញ${pickup.labelKm} (+1)។ ចុច [1] ដើម្បីព្យាបាល។`,
        };
      }

      if (pickup.kind === 'key' && pickup.keyId) {
        if (!this.inventory.keys.includes(pickup.keyId)) {
          this.inventory.keys.push(pickup.keyId);
        }
        const missionId =
          pickup.keyId === 'school_storage_key' ? 'collect_school_key' : 'collect_temple_key';
        const qRes = this.quest.recordMission(missionId);
        if (qRes.newlyCompletedChapter) {
          this.applyChapterReward(
            qRes.newlyCompletedChapter.rewardHp,
            qRes.newlyCompletedChapter.rewardBattery,
            audio,
          );
          return {
            title: qRes.newlyCompletedChapter.rewardTextEn,
            body: pickup.inspectNote ?? `Picked up ${pickup.label}.`,
            bodyKm: `${qRes.newlyCompletedChapter.rewardTextKm} — ${pickup.inspectNoteKm ?? pickup.labelKm}`,
          };
        }
        return {
          title: `Key Found · ${pickup.label}`,
          body: pickup.inspectNote ?? 'Added key to inventory.',
          bodyKm: pickup.inspectNoteKm ?? pickup.labelKm,
        };
      }

      if (pickup.kind === 'document' && pickup.documentId) {
        if (!this.inventory.documents.includes(pickup.documentId)) {
          this.inventory.documents.push(pickup.documentId);
        }
        this.discoveredClues.add(pickup.documentId);
        if (pickup.documentId === 'doc_village_journal') {
          this.quest.recordMission('clue_stilt_house');
        }
        const doc = STORY_DOCUMENTS.find((d) => d.id === pickup.documentId);
        return {
          title: `Document (${this.inventory.documents.length}/${STORY_DOCUMENTS.length}) · ${doc?.titleEn ?? pickup.label}`,
          body: doc?.contentEn ?? 'Ancient page recovered.',
          bodyKm: doc?.contentKm ?? pickup.labelKm,
        };
      }
    }

    // 2. Otherwise inspect world interactables or unlock doors
    const target = findNearestInteractable(this.physics.x, this.physics.z, this.isUnderground);
    if (!target) return null;

    this.physics.interactTimer = 0.52;
    this.facingYaw = Math.atan2(this.physics.x - target.x, this.physics.z - target.z);

    if (soundBus) {
      const evtType = target.id.includes('door') ? 'door' : 'interact';
      soundBus.emit(evtType, this.physics.x, this.physics.y, this.physics.z, this.isUnderground, nowSec);
    }

    if (target.id === 'school_storage_door') {
      const doorRes = this.quest.tryUnlockDoor('school_storage_door', this.inventory.keys);
      if (!doorRes.unlocked) {
        audio.playDoorLocked();
        return {
          title: 'Locked Storage Room',
          body: `Requires: ${doorRes.requiredKeyName}.`,
          bodyKm: `ត្រូវការ ${doorRes.requiredKeyNameKm}។`,
        };
      }
      world.setSchoolStorageUnlocked(true);
      this.discoveredClues.add(target.id);
      if (!doorRes.alreadyOpen) {
        audio.playDoorUnlock();
        this.quest.recordMission('unlock_school_storage');
        return {
          title: 'Storage Room Unlocked',
          body: 'The rusted padlock snaps open. Search inside for supplies and the Temple Key.',
          bodyKm: 'សោបន្ទប់ឃ្លាំងត្រូវបានបើក! ចូលរកសម្ភារៈ និងកូនសោប្រាសាទខាងក្នុង។',
        };
      }
      return {
        title: 'Storage Room Open',
        body: 'The south school storage doorway stands wide open.',
        bodyKm: 'ទ្វារបន្ទប់ឃ្លាំងសាលាបានបើករួចហើយ។',
      };
    }

    if (target.id === 'underground_secret_door') {
      const doorRes = this.quest.tryUnlockDoor('underground_secret_door', this.inventory.keys);
      if (!doorRes.unlocked) {
        audio.playDoorLocked();
        return {
          title: 'Ancient Sealed Stone Door',
          body: `Requires: ${doorRes.requiredKeyName}.`,
          bodyKm: `ត្រូវការ ${doorRes.requiredKeyNameKm}។`,
        };
      }
      world.setUndergroundDoorUnlocked(true);
      this.discoveredClues.add(target.id);
      if (!doorRes.alreadyOpen) {
        audio.playDoorUnlock();
        const qRes = this.quest.recordMission('unlock_underground_door');
        if (qRes.newlyCompletedChapter) {
          this.applyChapterReward(
            qRes.newlyCompletedChapter.rewardHp,
            qRes.newlyCompletedChapter.rewardBattery,
            audio,
          );
          return {
            title: qRes.newlyCompletedChapter.rewardTextEn,
            body: 'The ancient stone seal opens onto the Temple Underground stairway!',
            bodyKm: qRes.newlyCompletedChapter.rewardTextKm,
          };
        }
        return {
          title: 'Sealed Stone Door Opened',
          body: 'The passage eastward to the Temple Underground stairs is now clear.',
          bodyKm: 'ទ្វារថ្មអាថ៌កំបាំងបានបើកទៅកាន់ជណ្ដើរក្រោមប្រាសាទហើយ។',
        };
      }
      return {
        title: 'Ancient Passage Open',
        body: 'Cold temple air drifts down the unsealed stone corridor.',
        bodyKm: 'ផ្លូវថ្មទៅកាន់ក្រោមប្រាសាទបានបើករួចហើយ។',
      };
    }

    audio.playInteractInspect();
    this.discoveredClues.add(target.id);

    if (target.id === 'hero_house_letter') {
      const qRes = this.quest.recordMission('clue_stilt_house');
      if (qRes.newlyCompletedChapter) {
        this.applyChapterReward(
          qRes.newlyCompletedChapter.rewardHp,
          qRes.newlyCompletedChapter.rewardBattery,
          audio,
        );
      }
      return {
        title: target.label,
        body: target.inspectNote,
        bodyKm: '«កុំឆ្លងស្ពានខាងកើតក្រោយអធ្រាត្រ។ ចាក់សោទ្វារមុនជួងវត្តលាន់»។',
      };
    }

    if (target.id === 'underground_crystal_pedestal') {
      this.quest.recordMission('inspect_underground_crystal');
      return {
        title: target.label,
        body: target.inspectNote,
        bodyKm: 'វត្ថុស័ក្តិសិទ្ធិពណ៌ខៀវបញ្ចេញថាមពលភ្ជាប់ទៅទ្វារថ្មខាងកើត។',
      };
    }

    const khmerClueNotes: Record<string, string> = {
      spirit_shrine: 'ធូបនិងផ្កាឈូកថ្មីៗនៅមុខអាសនៈអ្នកតា ទើបមានអ្នកអុជមុននេះបន្តិច។',
      west_house_belongings: 'តុឈើនិងក្រដាសគ្រួសាររាយប៉ាយ ដូចមានមនុស្សរត់ភៀសខ្លួនប្រញាប់។',
      east_house_door: 'ក្តារឈើត្រូវបានវាយដែកគោលបិទពីខាងក្រៅ មានស្នាមក្រញ៉ាំនៅលើទ្វារ។',
      weaver_loom_note: 'សរសៃសូត្រក្រហមនៅជាប់កីតម្បាញ រួមជាមួយកញ្ជើអង្ករដែលដួលរលំ។',
      pagoda_bell: 'ជួងសំរឹទ្ធបុរាណចារឹកអក្សរខ្មែរ រំញ័រតិចៗក្នុងខ្យល់ត្រជាក់។',
      school_chalkboard: 'ក្តារខៀនសរសេរឈ្មោះអ្នកភូមិដែលបាត់ខ្លួនតាំងពីយប់ទឹកជំនន់។',
      hospital_ward_log: 'គ្រែដែកច្រេះចាប់ទទេស្អាតនៅក្រោមភ្លើងភ្លឹបភ្លែត កំណត់ត្រាចុងក្រោយឈប់នៅពាក់កណ្តាលប្រយោគ។',
      mysterious_well: 'ពន្លឺចម្លែកពណ៌ខៀវស្រទន់ភ្លឺចេញពីបាតអណ្តូងទឹកបុរាណ។',
      ancient_temple_sanctum: 'ចម្លាក់ថ្មភក់បង្ហាញពីត្រាបុរាណនៅក្រោមជណ្ដើរខាងជើង។',
      jungle_temple_altar: 'ឫសឈើធំៗព័ទ្ធជុំវិញប្រាសាទព្រៃ ជាកន្លែងគោរពវិញ្ញាណព្រៃភ្នំ។',
      secret_hollow_shrine: 'សីមាថ្មបុរាណព័ទ្ធជុំវិញរស្មីអាថ៌កំបាំងនៅកណ្តាលព្រៃជ្រៅ។',
      underground_naga_altar: 'ល្អាងនាគក្រោមដីភ្ជាប់ផ្លូវសម្ងាត់ទៅកាន់ប្រព័ន្ធរូងធំ។',
    };

    return {
      title: target.label,
      body: target.inspectNote,
      bodyKm: khmerClueNotes[target.id],
    };
  }

  public update(
    dt: number,
    input: InputFrame,
    lookSensitivity: number,
    collisionWorld: CollisionWorld,
    pickups: WorldPickupPool,
    audio: AmbientHorrorAudio,
    soundBus?: SoundEventBus,
    nowSec = 0,
  ): { flashlightAutoShutOff: boolean } {
    const safeDt = Math.min(Math.max(0, dt), 0.05);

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
      this.physics.x,
      this.physics.z,
    );

    const actualStep = Math.hypot(resolved.x - this.physics.x, resolved.z - this.physics.z);
    if (actualStep < 0.0005 && moveIntensity < 0.05) {
      this.physics.velX = 0;
      this.physics.velZ = 0;
    }
    this.physics.x = resolved.x;
    this.physics.z = resolved.z;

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

    const depleted = stepFlashlightBattery(
      this.physics,
      this.flashlightOn,
      safeDt,
      this.difficultyTuning.batteryDrainMult,
    );
    let flashlightAutoShutOff = false;
    if (depleted && this.flashlightOn) {
      this.setFlashlight(false);
      flashlightAutoShutOff = true;
    }

    this.movementMode = resolveMovementMode(this.physics, stepOut.isSprinting);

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

    this.nearestPickup = pickups.findNearestUncollected(
      this.physics.x,
      this.physics.z,
      this.isUnderground,
      2.4,
    );
    this.nearestInteractable = findNearestInteractable(
      this.physics.x,
      this.physics.z,
      this.isUnderground,
    );

    return { flashlightAutoShutOff };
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
        isRoofedInterior: this.isRoofedInteriorZone(),
        targetDistance: this.cameraDistance,
        mode: this.cameraMode,
        collisionWorld,
      });
    }

    if (this.cameraTrauma > 0.01) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.14;
      camera.position.x += Math.sin(elapsedSec * 47.0) * shake;
      camera.position.y += Math.cos(elapsedSec * 53.0) * shake * 0.7;
      camera.rotation.z += Math.sin(elapsedSec * 41.0) * shake * 0.25;
    }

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

  public exportSaveData(runElapsedSec: number, difficulty: DifficultyLevel): SaveGameData {
    return {
      version: 1,
      savedAtIso: new Date().toISOString(),
      difficulty,
      zoneLabel: this.getCurrentZoneLabel(),
      runElapsedSec,
      player: {
        x: Number(this.physics.x.toFixed(3)),
        y: Number(this.physics.y.toFixed(3)),
        z: Number(this.physics.z.toFixed(3)),
        yaw: Number(this.yaw.toFixed(4)),
        pitch: Number(this.pitch.toFixed(4)),
        floorY: Number(this.currentFloorY.toFixed(3)),
        isUnderground: this.isUnderground,
        isCrouched: this.isCrouched,
        cameraMode: this.cameraMode,
        flashlightOn: this.flashlightOn,
        health: Number(this.physics.health.toFixed(1)),
        stamina: Number(this.physics.stamina.toFixed(1)),
        flashlightBattery: Number(this.physics.flashlightBattery.toFixed(1)),
      },
      inventory: {
        batteries: this.inventory.batteries,
        medkits: this.inventory.medkits,
        keys: [...this.inventory.keys],
        documents: [...this.inventory.documents],
      },
      collectedPickups: Array.from(this.collectedPickups),
      discoveredClues: Array.from(this.discoveredClues),
      unlockedDoors: Array.from(this.quest.unlockedDoors),
      completedMissions: Array.from(this.quest.completedMissions),
      chapterIndex: this.quest.chapterIndex,
      storyCompleted: this.quest.storyCompleted,
    };
  }

  public applySaveData(data: SaveGameData, world: HauntedVillageScene): void {
    this.physics = createInitialPlayerPhysicsState(
      data.player.x,
      data.player.floorY,
      data.player.z,
    );
    this.physics.y = data.player.y;
    this.physics.health = data.player.health;
    this.physics.stamina = data.player.stamina;
    this.physics.flashlightBattery = data.player.flashlightBattery;
    this.currentFloorY = data.player.floorY;
    this.isUnderground = data.player.isUnderground;
    this.isCrouched = data.player.isCrouched;
    this.physics.isCrouched = data.player.isCrouched;
    this.physics.crouchBlend = data.player.isCrouched ? 1 : 0;
    this.yaw = data.player.yaw;
    this.facingYaw = data.player.yaw;
    this.pitch = data.player.pitch;
    this.cameraMode = data.player.cameraMode;
    this.survivor.setFirstPersonHidden(this.cameraMode === 'first_person');
    this.setFlashlight(data.player.flashlightOn);

    this.inventory = {
      batteries: data.inventory.batteries,
      medkits: data.inventory.medkits,
      keys: [...data.inventory.keys],
      documents: [...data.inventory.documents],
    };

    this.collectedPickups = new Set(data.collectedPickups);
    this.discoveredClues = new Set(data.discoveredClues);
    this.quest.restoreState(
      data.chapterIndex,
      data.storyCompleted,
      data.completedMissions,
      data.unlockedDoors,
    );

    world.pickups.reset(this.collectedPickups);
    world.setSchoolStorageUnlocked(this.quest.unlockedDoors.has('school_storage_door'));
    world.setUndergroundDoorUnlocked(this.quest.unlockedDoors.has('underground_secret_door'));

    this.survivor.setPositionAndYaw(this.physics.x, this.physics.y, this.physics.z, this.facingYaw);
    this.nearestPickup = world.pickups.findNearestUncollected(
      this.physics.x,
      this.physics.z,
      this.isUnderground,
      2.4,
    );
    this.nearestInteractable = findNearestInteractable(
      this.physics.x,
      this.physics.z,
      this.isUnderground,
    );
  }

  public getHudSignature(clockLabel = '21:15', weatherLabel = 'Clear'): string {
    const ch = this.quest.getCurrentChapter();
    const promptId = this.nearestPickup?.id ?? this.nearestInteractable?.id ?? '';
    const flashStep = this.damageFlash > 0 ? Math.round(this.damageFlash * 10) : 0;
    return `${Math.round(this.physics.health)}|${Math.round(this.physics.stamina)}|${this.flashlightOn ? 1 : 0}|${Math.round(this.physics.flashlightBattery)}|${this.inventory.batteries}|${this.inventory.medkits}|${this.inventory.keys.length}|${this.inventory.documents.length}|${ch.chapterIndex}|${this.quest.storyCompleted ? 1 : 0}|${this.difficultyTuning.label}|${clockLabel}|${weatherLabel}|${this.cameraMode}|${this.movementMode}|${this.isCrouched ? 1 : 0}|${this.physics.isGrounded ? 1 : 0}|${promptId}|${ch.objectiveEn}|${this.threatLevel}|${this.dangerBearing ?? ''}|${flashStep}`;
  }

  public getHudSnapshot(clockLabel = '21:15', weatherLabel = 'Clear'): PlayerStatusSnapshot {
    const ch = this.quest.getCurrentChapter();
    const promptId = this.nearestPickup?.id ?? this.nearestInteractable?.id ?? null;
    const promptLabel = this.nearestPickup
      ? `Collect ${this.nearestPickup.label}`
      : (this.nearestInteractable?.label ?? null);

    return {
      health: Math.round(this.physics.health),
      maxHealth: PLAYER_CONSTANTS.maxHealth,
      stamina: Math.round(this.physics.stamina),
      maxStamina: PLAYER_CONSTANTS.maxStamina,
      flashlightOn: this.flashlightOn,
      flashlightBattery: Math.round(this.physics.flashlightBattery),
      batteries: this.inventory.batteries,
      medkits: this.inventory.medkits,
      keyCount: this.inventory.keys.length,
      documentCount: this.inventory.documents.length,
      totalDocuments: STORY_DOCUMENTS.length,
      cameraMode: this.cameraMode,
      movementMode: this.movementMode,
      isCrouched: this.isCrouched,
      isGrounded: this.physics.isGrounded,
      interactionId: promptId,
      interactionPrompt: promptLabel,
      chapterIndex: ch.chapterIndex,
      chapterTitle: this.quest.storyCompleted ? 'Mystery Solved' : ch.titleEn,
      chapterTitleKm: this.quest.storyCompleted ? 'អាថ៌កំបាំងត្រូវបានបកស្រាយ' : ch.titleKm,
      objectiveText: this.quest.storyCompleted ? ch.rewardTextEn : ch.objectiveEn,
      objectiveTextKm: this.quest.storyCompleted ? ch.rewardTextKm : ch.objectiveKm,
      storyCompleted: this.quest.storyCompleted,
      difficultyLabel: this.difficultyTuning.label,
      clockLabel,
      weatherLabel,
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
      if (this.activeZoneId === 'hidden_naga_vault' || this.activeZoneId === 'west_hidden_cave_ramp') {
        return 'Hidden Naga Vault';
      }
      if (this.activeZoneId === 'smuggler_tunnel') return 'Smuggler Stone Tunnel';
      if (this.activeZoneId === 'underground_puzzle_chamber') return 'Ancient Puzzle Chamber';
      if (
        this.activeZoneId === 'temple_underground_chamber' ||
        this.activeZoneId === 'temple_underground_stairs'
      ) {
        return 'Temple Underground Chamber';
      }
      return 'Underground Cave';
    }

    if (this.activeZoneId === 'bridge_upper') return 'Upper River Bridge';
    if (this.activeZoneId === 'bridge_north' || this.activeZoneId === 'bridge_south') {
      return 'River Bridge';
    }

    if (Math.hypot(this.x - 1.6, this.z + 6.2) < 8.0) return 'Old Khmer Stilt House';
    if (Math.hypot(this.x + 15.5, this.z - 5.5) < 7.5) return 'West Abandoned House';
    if (Math.hypot(this.x - 15.5, this.z - 6.5) < 8.5) return 'East Homestead & Granary';
    if (Math.hypot(this.x + 18.5, this.z + 18.5) < 6.5) return "Weaver's Stilt House";
    if (Math.hypot(this.x - 14.5, this.z + 18.5) < 6.5) return "Elder's Stilt House";
    if (Math.hypot(this.x - 18.5, this.z - 36.0) < 6.5) return "Fisherman's Stilt House";
    if (Math.hypot(this.x - 2.5, this.z - 11.5) < 5.5) return 'Spirit House Shrine';
    if (Math.hypot(this.x - 11.5, this.z - 24.5) < 10.5) return 'Abandoned Marketplace';
    if (Math.hypot(this.x - 48, this.z - 54) < 12.5) return 'Abandoned Rural Hospital';
    if (Math.hypot(this.x + 38, this.z + 34) < 17.5) return 'Buddhist Pagoda (Wat)';
    if (Math.hypot(this.x - 4, this.z + 60) < 19.5) return 'Ancient Khmer Temple';
    if (Math.hypot(this.x + 62, this.z + 48) < 15.0) return 'Ancient Jungle Temple';
    if (Math.hypot(this.x - 68, this.z + 42) < 9.5) return 'Secret Spirit Hollow';
    if (Math.hypot(this.x + 48, this.z - 8) < 14.5) return 'Abandoned Rural School';
    if (Math.hypot(this.x + 19, this.z - 41) < 6.0) return 'Mysterious Village Well';
    if (Math.hypot(this.x + 36, this.z - 46) < 16.0) return 'Old Cemetery';
    if (Math.hypot(this.x - 44, this.z - 26) < 16.5) return 'Moonlit Lotus Lake';
    if (this.x > 33 && this.z > -38 && this.z < 14) return 'Rice Fields';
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
