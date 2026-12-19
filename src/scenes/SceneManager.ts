import * as THREE from 'three';
import type { AmbientHorrorAudio } from '../audio/AmbientHorrorAudio';
import { GhostVisualPool } from '../characters/GhostVisualModels';
import { type InspectOutcome, PlayerController } from '../characters/PlayerController';
import type { InputManager } from '../gameplay/InputManager';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import type { AtmosphereSnapshot, TimeCycleMode, WeatherMode } from '../systems/atmosphereMath';
import { computeAtmosphereSnapshot } from '../systems/atmosphereMath';
import { getDifficultyTuning } from '../systems/DifficultyConfig';
import type { GameScreenState } from '../systems/GameStateMachine';
import { GHOST_PROFILES, GhostDirector, type GhostWorldEnvironment } from '../systems/GhostAI';
import { HorrorEventDirector } from '../systems/HorrorEventDirector';
import type { CameraMode, PlayerStatusSnapshot } from '../systems/playerState';
import { QuestSystem } from '../systems/QuestSystem';
import { applyRendererQuality, createConfiguredRenderer } from '../systems/RendererConfig';
import { loadGameFromStorage, saveGameToStorage } from '../systems/SaveManager';
import type { GameSettings } from '../systems/SettingsManager';
import { SoundEventBus } from '../systems/SoundEventBus';
import type { GameOverSummary } from '../ui/GameOverModal';
import { HauntedVillageScene } from './HauntedVillageScene';
import { MainMenuTourScene } from './MainMenuTourScene';

export interface ScareCaptionPayload {
  en: string;
  km: string;
}

export interface EngineCallbacks {
  onZoneChange: (zone: string, compass: string) => void;
  onPlayerStatusChange: (status: PlayerStatusSnapshot) => void;
  onInspectMessage: (message: InspectOutcome | null) => void;
  onScareCaption: (caption: ScareCaptionPayload | null) => void;
  onGameOver: (summary: GameOverSummary) => void;
  onPauseRequest: () => void;
  onMuteToggleRequest: () => void;
  onWebglError: (message: string) => void;
}

export class SceneManager {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly isSoftwareGl: boolean;
  private readonly disposeEnv: () => void;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly world: HauntedVillageScene;
  private readonly menuTour = new MainMenuTourScene();
  private readonly quest = new QuestSystem();
  private readonly player: PlayerController;
  private readonly ghostDirector: GhostDirector;
  private readonly ghostVisuals: GhostVisualPool;
  private readonly horrorEvents = new HorrorEventDirector();
  private readonly soundBus = new SoundEventBus();

  private lastFrameMs = 0;
  private screenState: GameScreenState = 'title';
  private settings: GameSettings;
  private elapsed = 0;
  private runElapsedSec = 0;
  private hitstopTimer = 0;
  private frameId = 0;
  private disposed = false;
  private skipNextTitleReset = false;
  private lastReportedZone = '';
  private lastReportedCompass = '';
  private lastStatusKey = '';
  private currentAtmosphere: AtmosphereSnapshot = computeAtmosphereSnapshot(0, 'auto', 'auto');
  private timeOverride: TimeCycleMode | null = null;
  private weatherOverride: WeatherMode | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private boundWindowResize: (() => void) | null = null;
  private boundContextLost: ((e: Event) => void) | null = null;
  private readonly ghostWorldEnv: GhostWorldEnvironment;

  constructor(
    private readonly container: HTMLElement,
    private readonly input: InputManager,
    private readonly audio: AmbientHorrorAudio,
    initialSettings: GameSettings,
    private readonly callbacks: EngineCallbacks,
  ) {
    this.settings = initialSettings;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('time');
      if (t === 'auto' || t === 'night' || t === 'dawn' || t === 'day' || t === 'dusk') {
        this.timeOverride = t;
      }
      const w = params.get('weather');
      if (w === 'auto' || w === 'clear' || w === 'rain' || w === 'storm') {
        this.weatherOverride = w;
      }
    }

    const tempScene = new THREE.Scene();
    const setup = createConfiguredRenderer(container, tempScene, initialSettings.graphicsQuality);
    this.renderer = setup.renderer;
    this.isSoftwareGl = setup.isSoftwareGl;
    this.disposeEnv = setup.disposeEnvironment;

    this.world = new HauntedVillageScene(
      setup.maxAnisotropy,
      initialSettings.fogDensity,
      setup.isSoftwareGl,
      initialSettings.graphicsQuality,
    );
    this.world.scene.environment = tempScene.environment;
    this.world.scene.environmentIntensity = tempScene.environmentIntensity;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.12, 240);
    this.camera.userData.collisionWorld = this.world.collisionWorld;
    this.player = new PlayerController(this.world.scene, this.quest);
    this.player.setPreferredCameraDistance(initialSettings.cameraDistance);
    this.player.setDifficultyTuning(getDifficultyTuning(initialSettings.difficulty));

    this.ghostDirector = new GhostDirector(
      initialSettings.difficulty,
      initialSettings.graphicsQuality,
    );
    this.ghostVisuals = new GhostVisualPool(this.world.scene);
    this.ghostWorldEnv = {
      boxes: this.world.collisionWorld.boxes,
      circles: this.world.collisionWorld.circles,
      undergroundBoxes: this.world.collisionWorld.undergroundBoxes,
      undergroundCircles: this.world.collisionWorld.undergroundCircles,
      walkableZones: this.world.collisionWorld.walkableZones,
      playableRadius: PROJECT_MANIFEST.worldPlayableRadius,
    };

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.world.scene, this.camera);
    }

    this.input.attach(this.renderer.domElement);
    this.setupResizeHandling();
    this.setupContextLossHandling();

    this.lastFrameMs = performance.now();
    this.frameId = window.setTimeout(this.tick, 0);
  }

  private applyUrlSpawnIfPresent(): void {
    if (typeof window === 'undefined') return;
    const spawnKey = new URLSearchParams(window.location.search).get('spawn');
    if (!spawnKey) return;
    const presets: Record<string, { x: number; z: number; yaw: number; floorY?: number }> = {
      pagoda: { x: -24, z: -29, yaw: 1.25 },
      temple: { x: 4, z: -42, yaw: 0 },
      jungle_temple: { x: -51.5, z: -48, yaw: 1.52 },
      bridge: { x: 18, z: -2, yaw: -Math.PI / 2 },
      bridge_upper: { x: 16, z: -28, yaw: -Math.PI / 2 },
      rice: { x: 42, z: -4, yaw: -1.1 },
      school: { x: -34, z: 8, yaw: Math.PI / 2 },
      hospital: { x: 48, z: 42, yaw: Math.PI },
      weaver: { x: -18.5, z: -11, yaw: 0 },
      hollow: { x: 61, z: -38, yaw: -0.95 },
      well: { x: -13.5, z: 43.0, yaw: 1.38 },
      cave: { x: -26, z: 21, yaw: 0, floorY: -4.2 },
      west_cave: { x: -45, z: -22.5, yaw: 0.4, floorY: -4.2 },
    };
    const preset = presets[spawnKey];
    if (preset) {
      this.player.setSpawnPose(preset.x, preset.z, preset.yaw, preset.floorY);
    }
  }

  private emitStatusIfChanged(force = false): void {
    const weatherLabel =
      this.currentAtmosphere.weather === 'thunderstorm'
        ? 'Storm'
        : this.currentAtmosphere.weather === 'light_rain'
          ? 'Rain'
          : 'Clear';
    const key = this.player.getHudSignature(this.currentAtmosphere.clockLabel, weatherLabel);
    if (force || key !== this.lastStatusKey) {
      this.lastStatusKey = key;
      this.callbacks.onPlayerStatusChange(
        this.player.getHudSnapshot(this.currentAtmosphere.clockLabel, weatherLabel),
      );
    }
  }

  public setScreenState(state: GameScreenState): void {
    const prev = this.screenState;
    this.screenState = state;
    this.input.setGameplayActive(state === 'playing');
    this.player.setVisible(state !== 'title');
    this.ghostVisuals.setAllVisible(state !== 'title');

    if (state === 'title') {
      this.player.setFlashlight(false);
      this.world.setUndergroundMode(false);
      this.world.updateStreaming(-2, 10, false);
      this.menuTour.applyMenuCamera(this.camera, this.elapsed);
      this.renderer.render(this.world.scene, this.camera);
    } else if (state === 'playing' && (prev === 'title' || prev === 'gameover')) {
      if (this.skipNextTitleReset) {
        this.skipNextTitleReset = false;
        this.emitStatusIfChanged(true);
      } else {
        this.resetGameplayRun();
      }
    } else if (state === 'playing') {
      this.emitStatusIfChanged(true);
    }

    if (state !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  private resetGameplayRun(): void {
    this.runElapsedSec = 0;
    this.hitstopTimer = 0;
    this.soundBus.clear();
    this.horrorEvents.reset();
    this.ghostDirector.reset();
    this.quest.reset();
    this.world.resetInteractiveProps();
    this.world.pickups.reset();
    this.player.reset();
    this.applyUrlSpawnIfPresent();
    this.player.syncCamera(this.camera, 0.016, this.elapsed);
    this.world.setUndergroundMode(this.player.isUnderground);
    this.audio.setUnderground(this.player.isUnderground);
    this.world.updateStreaming(this.player.x, this.player.z, this.player.isUnderground);
    this.callbacks.onInspectMessage(null);
    this.callbacks.onScareCaption(null);
    this.emitStatusIfChanged(true);
    const zone = this.player.getCurrentZoneLabel();
    const compass = this.player.getCompassBearing();
    this.lastReportedZone = zone;
    this.lastReportedCompass = compass;
    this.callbacks.onZoneChange(zone, compass);
  }

  public saveCurrentGame(): boolean {
    if (this.player.health <= 0) return false;
    const data = this.player.exportSaveData(this.runElapsedSec, this.settings.difficulty);
    return saveGameToStorage(data);
  }

  public loadSavedRun(): boolean {
    const data = loadGameFromStorage();
    if (!data) return false;

    this.runElapsedSec = data.runElapsedSec;
    this.hitstopTimer = 0;
    this.soundBus.clear();
    this.horrorEvents.reset();
    this.ghostDirector.reset();
    this.ghostDirector.setDifficulty(data.difficulty);
    this.player.setDifficultyTuning(getDifficultyTuning(data.difficulty));
    this.player.applySaveData(data, this.world);
    this.player.syncCamera(this.camera, 0.016, this.elapsed);
    this.world.setUndergroundMode(this.player.isUnderground);
    this.audio.setUnderground(this.player.isUnderground);
    this.world.updateStreaming(this.player.x, this.player.z, this.player.isUnderground);
    this.callbacks.onInspectMessage({
      title: 'Progress Restored',
      body: `Resumed in ${data.zoneLabel}.`,
      bodyKm: 'បានបន្តការលេងពីកំណត់ត្រាចុងក្រោយ។',
    });
    this.callbacks.onScareCaption(null);
    this.emitStatusIfChanged(true);
    const zone = this.player.getCurrentZoneLabel();
    const compass = this.player.getCompassBearing();
    this.lastReportedZone = zone;
    this.lastReportedCompass = compass;
    this.callbacks.onZoneChange(zone, compass);
    this.skipNextTitleReset = true;
    return true;
  }

  public restartScene(): void {
    this.resetGameplayRun();
  }

  public toggleFlashlight(): boolean {
    const next = !this.player.flashlightOn;
    const active = this.player.setFlashlight(next, this.soundBus, this.elapsed);
    this.audio.playFlashlightClick();
    if (next && !active) {
      this.callbacks.onInspectMessage({
        title: 'Lantern Battery Empty',
        body: 'Battery depleted (0%). Press [2] or tap Bat to replace the battery.',
        bodyKm: 'ថ្មពិលអស់ហើយ (0%)! ចុច [2] ដើម្បីប្រើថ្មបម្រុង។',
      });
    }
    this.emitStatusIfChanged(true);
    return active;
  }

  public toggleCameraMode(): CameraMode {
    const next = this.player.toggleCameraMode();
    this.audio.playUiSelect();
    this.emitStatusIfChanged(true);
    return next;
  }

  public useMedkit(): void {
    const outcome = this.player.useMedkit(this.audio);
    if (outcome) {
      this.callbacks.onInspectMessage(outcome);
      this.emitStatusIfChanged(true);
    }
  }

  public useBattery(): void {
    const outcome = this.player.useBattery(this.audio);
    if (outcome) {
      this.callbacks.onInspectMessage(outcome);
      this.emitStatusIfChanged(true);
    }
  }

  public triggerInteract(): void {
    const outcome = this.player.tryInteract(this.audio, this.world, this.soundBus, this.elapsed);
    if (outcome) {
      this.callbacks.onInspectMessage(outcome);
      this.emitStatusIfChanged(true);
      this.saveCurrentGame();
    }
  }

  public applySettings(next: GameSettings): void {
    this.settings = next;
    this.timeOverride = null;
    this.weatherOverride = null;
    applyRendererQuality(
      this.renderer,
      this.isSoftwareGl,
      next.graphicsQuality,
      this.world.getMoonLight(),
    );
    this.world.setQuality(next.graphicsQuality);
    this.world.setFogDensity(next.fogDensity);
    this.player.setPreferredCameraDistance(next.cameraDistance);
    this.ghostDirector.setDifficulty(next.difficulty);
    this.player.setDifficultyTuning(getDifficultyTuning(next.difficulty));
    this.ghostDirector.setQuality(next.graphicsQuality);
    this.audio.setVolume(next.audioVolume, next.muted);
    this.emitStatusIfChanged();
  }

  public getRendererCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  private setupResizeHandling(): void {
    const updateSize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(updateSize);
      this.resizeObserver.observe(this.container);
    } else {
      this.boundWindowResize = updateSize;
      window.addEventListener('resize', updateSize);
    }
  }

  private setupContextLossHandling(): void {
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onWebglError('WebGL rendering context was interrupted.');
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastFrameMs) * 0.001;
    this.lastFrameMs = nowMs;
    const dt = Math.min(Math.max(0, rawDt), 0.05);

    if (this.screenState !== 'paused' && this.screenState !== 'exited') {
      this.elapsed += dt;
      const effTime = this.timeOverride ?? this.settings.timeCycleMode;
      const effWeather = this.weatherOverride ?? this.settings.weatherMode;
      const focusX = this.screenState === 'title' ? 0 : this.player.x;
      const focusZ = this.screenState === 'title' ? 0 : this.player.z;
      this.currentAtmosphere = this.world.update(
        this.elapsed,
        dt,
        this.player.x,
        this.player.y,
        this.player.z,
        effTime,
        effWeather,
        focusX,
        focusZ,
      );
      this.audio.setWeatherAudio(
        this.currentAtmosphere.rainIntensity,
        this.currentAtmosphere.lightningFlash,
        this.player.isUnderground,
      );
    }

    if (this.screenState === 'title') {
      this.player.setVisible(false);
      this.ghostVisuals.setAllVisible(false);
      this.player.setFlashlight(false);
      this.world.setUndergroundMode(false);
      this.world.updateStreaming(-2, 10, false);
      this.menuTour.applyMenuCamera(this.camera, this.elapsed);
    } else if (this.screenState === 'playing') {
      this.player.setVisible(true);
      this.ghostVisuals.setAllVisible(true);

      const frame = this.input.consumeFrame();

      if (frame.togglePause) {
        this.callbacks.onPauseRequest();
      }
      if (frame.toggleMute) {
        this.callbacks.onMuteToggleRequest();
      }
      if (frame.toggleFlashlight) {
        this.toggleFlashlight();
      }
      if (frame.toggleCameraMode) {
        this.toggleCameraMode();
      }
      if (frame.interactPressed) {
        this.triggerInteract();
      }
      if (frame.useMedkitPressed) {
        this.useMedkit();
      }
      if (frame.useBatteryPressed) {
        this.useBattery();
      }

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.player.tickEffectsAndRecovery(dt, this.ghostDirector.getDifficulty(), this.elapsed);
        this.player.syncCamera(this.camera, dt, this.elapsed);
        this.emitStatusIfChanged();
      } else {
        this.runElapsedSec += dt;

        const playerUpdateOut = this.player.update(
          dt,
          frame,
          this.settings.lookSensitivity,
          this.world.collisionWorld,
          this.world.pickups,
          this.audio,
          this.soundBus,
          this.elapsed,
        );
        if (playerUpdateOut.flashlightAutoShutOff) {
          this.audio.playFlashlightClick();
          this.callbacks.onInspectMessage({
            title: 'Lantern Battery Empty',
            body: 'Your lantern died! Press [2] or tap Bat to load a spare battery.',
            bodyKm: 'ថ្មពិលអស់ហើយ! ចុច [2] ដើម្បីប្រើថ្មបម្រុង។',
          });
        }

        const ghostTick = this.ghostDirector.update(
          dt,
          this.elapsed,
          this.player.getTargetContext(),
          this.soundBus,
          this.ghostWorldEnv,
        );

        this.player.setThreatTelemetry(ghostTick.threatLevel, ghostTick.dangerBearing);

        for (let t = 0; t < ghostTick.audioTriggers.length; t++) {
          const trig = ghostTick.audioTriggers[t];
          this.audio.playGhostCue(trig.cue, trig.distance, trig.ghostId);
          if (trig.cue === 'spawn' && trig.distance <= 34) {
            const prof = GHOST_PROFILES[trig.ghostId];
            this.callbacks.onScareCaption({
              en: prof.spawnCaptionEn,
              km: prof.spawnCaptionKm,
            });
          }
        }

        if (ghostTick.damageDealt > 0) {
          this.hitstopTimer = 0.045;
          const defeated = this.player.applyDamage(ghostTick.damageDealt);
          if (defeated) {
            const killerProfile = ghostTick.attackedBy
              ? GHOST_PROFILES[ghostTick.attackedBy]
              : null;
            const killerName = killerProfile
              ? `${killerProfile.nameEnglish} (${killerProfile.nameKhmer})`
              : 'the Spirits';
            this.audio.playGameOverSting();
            this.callbacks.onGameOver({
              causeName: killerName,
              zoneLabel: this.player.getCurrentZoneLabel(),
              survivedSec: this.runElapsedSec,
              cluesFound: this.player.getCluesDiscoveredCount(),
            });
          }
        }

        this.player.tickEffectsAndRecovery(dt, this.ghostDirector.getDifficulty(), this.elapsed);
        this.ghostVisuals.update(dt, this.ghostDirector.ghosts, this.elapsed);

        const scare = this.horrorEvents.update(
          dt,
          this.player.x,
          this.player.z,
          this.player.yaw,
          this.player.isUnderground,
          ghostTick.activeChaseCount > 0,
        );
        if (scare) {
          this.audio.playScareEventCue(scare.kind);
          this.callbacks.onScareCaption({ en: scare.caption, km: scare.captionKm });
          if (scare.triggersDoorSlam) {
            this.world.triggerDoorSlamEvent();
          }
          if (scare.triggersObjectFall) {
            this.world.triggerObjectFallEvent();
          }
          if (scare.triggersLightFlicker) {
            this.world.triggerLightFlicker(2.8);
            this.player.triggerLightFlickerFx();
          }
          if (scare.triggersJumpScare) {
            this.player.triggerJumpScareJolt();
          }
          if (scare.showSilhouette) {
            this.ghostVisuals.spawnDistantApparition(
              scare.spawnX,
              scare.spawnZ,
              this.player.x,
              this.player.z,
              scare.durationSec,
            );
          }
        }

        this.player.syncCamera(this.camera, dt, this.elapsed);
      }

      this.world.setUndergroundMode(this.player.isUnderground);
      this.audio.setUnderground(this.player.isUnderground);
      this.world.updateStreaming(this.player.x, this.player.z, this.player.isUnderground);

      const zone = this.player.getCurrentZoneLabel();
      const compass = this.player.getCompassBearing();
      if (zone !== this.lastReportedZone || compass !== this.lastReportedCompass) {
        this.lastReportedZone = zone;
        this.lastReportedCompass = compass;
        this.callbacks.onZoneChange(zone, compass);
      }

      this.emitStatusIfChanged();
    }

    this.renderer.render(this.world.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    if (this.boundWindowResize) {
      window.removeEventListener('resize', this.boundWindowResize);
      this.boundWindowResize = null;
    }
    if (this.boundContextLost) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
      this.boundContextLost = null;
    }
    this.input.detach();
    this.ghostVisuals.dispose();
    this.player.dispose(this.world.scene);
    this.world.dispose();
    this.disposeEnv();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
