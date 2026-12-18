import * as THREE from 'three';
import type { AmbientHorrorAudio } from '../audio/AmbientHorrorAudio';
import { GhostVisualPool } from '../characters/GhostVisualModels';
import { type InspectOutcome, PlayerController } from '../characters/PlayerController';
import type { InputManager } from '../gameplay/InputManager';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import type { GameScreenState } from '../systems/GameStateMachine';
import { GHOST_PROFILES, GhostDirector } from '../systems/GhostAI';
import { HorrorEventDirector } from '../systems/HorrorEventDirector';
import type { CameraMode, PlayerStatusSnapshot } from '../systems/playerState';
import { applyRendererQuality, createConfiguredRenderer } from '../systems/RendererConfig';
import type { GameSettings } from '../systems/SettingsManager';
import { SoundEventBus } from '../systems/SoundEventBus';
import type { GameOverSummary } from '../ui/GameOverModal';
import { HauntedVillageScene } from './HauntedVillageScene';
import { MainMenuTourScene } from './MainMenuTourScene';

export interface EngineCallbacks {
  onZoneChange: (zone: string, compass: string) => void;
  onPlayerStatusChange: (status: PlayerStatusSnapshot) => void;
  onInspectMessage: (message: InspectOutcome | null) => void;
  onScareCaption: (caption: string | null) => void;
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
  private lastReportedZone = '';
  private lastReportedCompass = '';
  private lastStatusKey = '';
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private readonly container: HTMLElement,
    private readonly input: InputManager,
    private readonly audio: AmbientHorrorAudio,
    initialSettings: GameSettings,
    private readonly callbacks: EngineCallbacks,
  ) {
    this.settings = initialSettings;

    // 1. Pre-create temporary scene placeholder before renderer setup, then attach RoomEnvironment
    const tempScene = new THREE.Scene();
    const setup = createConfiguredRenderer(container, tempScene, initialSettings.graphicsQuality);
    this.renderer = setup.renderer;
    this.isSoftwareGl = setup.isSoftwareGl;
    this.disposeEnv = setup.disposeEnvironment;

    // 2. Build the full Haunted Khmer Village 3D world and copy environment map
    this.world = new HauntedVillageScene(
      setup.maxAnisotropy,
      initialSettings.fogDensity,
      setup.isSoftwareGl,
      initialSettings.graphicsQuality,
    );
    this.world.scene.environment = tempScene.environment;
    this.world.scene.environmentIntensity = tempScene.environmentIntensity;

    // 3. Camera, Player, Ghost AI & Folklore Visuals
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.12, 240);
    this.camera.userData.collisionWorld = this.world.collisionWorld;
    this.player = new PlayerController(this.world.scene);
    this.player.setPreferredCameraDistance(initialSettings.cameraDistance);

    this.ghostDirector = new GhostDirector(
      initialSettings.difficulty,
      initialSettings.graphicsQuality,
    );
    this.ghostVisuals = new GhostVisualPool(this.world.scene);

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
      bridge: { x: 18, z: -2, yaw: -Math.PI / 2 },
      rice: { x: 42, z: -4, yaw: -1.1 },
      school: { x: -34, z: 8, yaw: Math.PI / 2 },
      well: { x: -13.5, z: 43.0, yaw: 1.38 },
      cave: { x: -26, z: 21, yaw: 0, floorY: -4.2 },
    };
    const preset = presets[spawnKey];
    if (preset) {
      this.player.setSpawnPose(preset.x, preset.z, preset.yaw, preset.floorY);
    }
  }

  private emitStatusIfChanged(force = false): void {
    const snap = this.player.getHudSnapshot();
    const key = [
      snap.health,
      snap.stamina,
      snap.flashlightOn ? 1 : 0,
      snap.flashlightBattery,
      snap.cameraMode,
      snap.movementMode,
      snap.isCrouched ? 1 : 0,
      snap.isGrounded ? 1 : 0,
      snap.interactionId ?? '',
      snap.objectiveText,
      snap.threatLevel,
      snap.dangerBearing ?? '',
      snap.damageFlash > 0 ? Math.round(snap.damageFlash * 10) : 0,
    ].join('|');

    if (force || key !== this.lastStatusKey) {
      this.lastStatusKey = key;
      this.callbacks.onPlayerStatusChange(snap);
    }
  }

  public setScreenState(state: GameScreenState): void {
    const prev = this.screenState;
    this.screenState = state;
    this.input.setGameplayActive(state === 'playing');
    this.player.setVisible(state !== 'title');
    this.ghostVisuals.setAllVisible(state !== 'title');

    if (state === 'playing' && (prev === 'title' || prev === 'gameover')) {
      this.resetGameplayRun();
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

  public restartScene(): void {
    this.resetGameplayRun();
  }

  public toggleFlashlight(): boolean {
    const next = !this.player.flashlightOn;
    this.player.setFlashlight(next, this.soundBus, this.elapsed);
    this.audio.playFlashlightClick();
    this.emitStatusIfChanged(true);
    return next;
  }

  public toggleCameraMode(): CameraMode {
    const next = this.player.toggleCameraMode();
    this.audio.playUiSelect();
    this.emitStatusIfChanged(true);
    return next;
  }

  public triggerInteract(): void {
    const outcome = this.player.tryInteract(this.audio, this.soundBus, this.elapsed);
    if (outcome) {
      this.callbacks.onInspectMessage(outcome);
      this.emitStatusIfChanged(true);
    }
  }

  public applySettings(next: GameSettings): void {
    this.settings = next;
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
    this.ghostDirector.setQuality(next.graphicsQuality);
    this.audio.setVolume(next.audioVolume, next.muted);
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
      window.addEventListener('resize', updateSize);
    }
  }

  private setupContextLossHandling(): void {
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onWebglError('WebGL rendering context was interrupted.');
    });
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
      this.world.update(this.elapsed);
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

      // Sim hitstop pauses world movement briefly on heavy ghost strike while camera shake renders
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.player.tickEffectsAndRecovery(dt, this.ghostDirector.getDifficulty());
        this.player.syncCamera(this.camera, dt, this.elapsed);
        this.emitStatusIfChanged();
      } else {
        this.runElapsedSec += dt;

        this.player.update(
          dt,
          frame,
          this.settings.lookSensitivity,
          this.world.collisionWorld,
          this.audio,
          this.soundBus,
          this.elapsed,
        );

        const ghostTick = this.ghostDirector.update(
          dt,
          this.elapsed,
          this.player.getTargetContext(),
          this.soundBus,
          {
            boxes: this.world.collisionWorld.boxes,
            circles: this.world.collisionWorld.circles,
            undergroundBoxes: this.world.collisionWorld.undergroundBoxes,
            undergroundCircles: this.world.collisionWorld.undergroundCircles,
            walkableZones: this.world.collisionWorld.walkableZones,
            playableRadius: PROJECT_MANIFEST.worldPlayableRadius,
          },
        );

        this.player.setThreatTelemetry(ghostTick.threatLevel, ghostTick.dangerBearing);

        for (let t = 0; t < ghostTick.audioTriggers.length; t++) {
          const trig = ghostTick.audioTriggers[t];
          this.audio.playGhostCue(trig.cue, trig.distance);
        }

        if (ghostTick.damageDealt > 0) {
          this.hitstopTimer = 0.045;
          const defeated = this.player.applyDamage(ghostTick.damageDealt);
          if (defeated) {
            const killerName = ghostTick.attackedBy
              ? GHOST_PROFILES[ghostTick.attackedBy].nameEnglish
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

        this.player.tickEffectsAndRecovery(dt, this.ghostDirector.getDifficulty());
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
          this.callbacks.onScareCaption(scare.caption);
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
    this.input.detach();
    this.ghostVisuals.dispose();
    this.player.dispose(this.world.scene);
    this.world.dispose();
    this.disposeEnv();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
