import { useCallback, useEffect, useRef, useState } from 'react';
import {
  detectTouchEnvironment,
  exitFullscreenSafe,
  requestMobileFullscreenAndLandscape,
} from './android/androidConfig';
import type { InspectOutcome } from './characters/PlayerController';
import type { ScareCaptionPayload } from './scenes/SceneManager';
import { ErrorBoundary } from './scripts/ErrorBoundary';
import { bootstrapGameRuntime, type GameRuntimeHandle } from './scripts/GameBootstrap';
import {
  type GameScreenState,
  shouldAutostartFromUrl,
  syncDocumentBodyState,
  transitionGameState,
} from './systems/GameStateMachine';
import type { PlayerStatusSnapshot } from './systems/playerState';
import { getSavedGameSummary, type SaveGameSummary } from './systems/SaveManager';
import { type GameSettings, loadSettings, saveSettings } from './systems/SettingsManager';
import { ExitScreen } from './ui/ExitScreen';
import { GameOverModal, type GameOverSummary } from './ui/GameOverModal';
import { GameplayHud } from './ui/GameplayHud';
import { PauseModal } from './ui/PauseModal';
import { SettingsModal } from './ui/SettingsModal';
import { TitleScreen } from './ui/TitleScreen';

const INITIAL_PLAYER_STATUS: PlayerStatusSnapshot = {
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  flashlightOn: true,
  flashlightBattery: 100,
  batteries: 1,
  medkits: 1,
  keyCount: 0,
  documentCount: 0,
  totalDocuments: 5,
  cameraMode: 'third_person',
  movementMode: 'idle',
  isCrouched: false,
  isGrounded: true,
  interactionId: null,
  interactionPrompt: null,
  chapterIndex: 1,
  chapterTitle: 'Chapter I · Voices of the Village',
  chapterTitleKm: 'ជំពូកទី១ · សំឡេងហៅក្នុងភូមិ',
  objectiveText: 'Inspect the Stilt House clues & find the School Key near the Pagoda',
  objectiveTextKm: 'ស្វែងរកតម្រុយក្នុងផ្ទះឈើ និងយកកូនសោសាលានៅវត្ត',
  storyCompleted: false,
  difficultyLabel: 'Normal',
  clockLabel: '21:15',
  weatherLabel: 'Clear',
  threatLevel: 'calm',
  dangerBearing: null,
  damageFlash: 0,
};

function GameShell() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<GameRuntimeHandle | null>(null);
  const screenRef = useRef<GameScreenState>('title');
  const inspectTimeoutRef = useRef<number | null>(null);
  const scareTimeoutRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [screen, setScreen] = useState<GameScreenState>(() =>
    shouldAutostartFromUrl(typeof window !== 'undefined' ? window.location.search : '')
      ? 'playing'
      : 'title',
  );
  const [saveSummary, setSaveSummary] = useState<SaveGameSummary | null>(() =>
    getSavedGameSummary(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [zoneLabel, setZoneLabel] = useState('South Village Path');
  const [compassBearing, setCompassBearing] = useState('N');
  const [playerStatus, setPlayerStatus] = useState<PlayerStatusSnapshot>(INITIAL_PLAYER_STATUS);
  const [inspectMessage, setInspectMessage] = useState<InspectOutcome | null>(null);
  const [scareCaption, setScareCaption] = useState<ScareCaptionPayload | null>(null);
  const [gameOverSummary, setGameOverSummary] = useState<GameOverSummary | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  screenRef.current = screen;

  const commitScreen = useCallback((next: GameScreenState) => {
    screenRef.current = next;
    setScreen(next);
    syncDocumentBodyState(next);
    runtimeRef.current?.sceneManager.setScreenState(next);
    if (next === 'title') {
      setSaveSummary(getSavedGameSummary());
    }
  }, []);

  // Mount WebGLRenderer + Haunted Khmer Village scene once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    syncDocumentBodyState(screenRef.current);

    let handle: GameRuntimeHandle | null = null;
    try {
      handle = bootstrapGameRuntime(host, settingsRef.current, {
        onZoneChange: (zone, compass) => {
          setZoneLabel(zone);
          setCompassBearing(compass);
        },
        onPlayerStatusChange: (status) => setPlayerStatus(status),
        onInspectMessage: (msg) => {
          if (inspectTimeoutRef.current !== null) {
            window.clearTimeout(inspectTimeoutRef.current);
            inspectTimeoutRef.current = null;
          }
          setInspectMessage(msg);
          if (msg) {
            inspectTimeoutRef.current = window.setTimeout(() => {
              setInspectMessage(null);
              inspectTimeoutRef.current = null;
            }, 6400);
          }
        },
        onScareCaption: (caption) => {
          if (scareTimeoutRef.current !== null) {
            window.clearTimeout(scareTimeoutRef.current);
            scareTimeoutRef.current = null;
          }
          setScareCaption(caption);
          if (caption) {
            scareTimeoutRef.current = window.setTimeout(() => {
              setScareCaption(null);
              scareTimeoutRef.current = null;
            }, 4800);
          }
        },
        onGameOver: (summary) => {
          if (screenRef.current === 'playing') {
            setGameOverSummary(summary);
            commitScreen(transitionGameState(screenRef.current, 'GAME_OVER'));
          }
        },
        onPauseRequest: () => {
          if (screenRef.current === 'playing') {
            commitScreen('paused');
          }
        },
        onMuteToggleRequest: () => {
          const updated = saveSettings({
            ...settingsRef.current,
            muted: !settingsRef.current.muted,
          });
          setSettings(updated);
          handle?.sceneManager.applySettings(updated);
        },
        onWebglError: (msg) => setWebglError(msg),
      });

      handle.sceneManager.setScreenState(screenRef.current);
      runtimeRef.current = handle;
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL renderer.',
      );
    }

    return () => {
      if (inspectTimeoutRef.current !== null) {
        window.clearTimeout(inspectTimeoutRef.current);
      }
      if (scareTimeoutRef.current !== null) {
        window.clearTimeout(scareTimeoutRef.current);
      }
      handle?.dispose();
      runtimeRef.current = null;
    };
  }, [commitScreen]);

  // Allow Escape to resume from Pause or close Settings
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (screenRef.current === 'paused') {
          e.preventDefault();
          commitScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [commitScreen, settingsOpen]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    const saved = saveSettings(next);
    setSettings(saved);
    runtimeRef.current?.sceneManager.applySettings(saved);
  }, []);

  const handleNewGame = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.audio.playUiSelect();
    if (detectTouchEnvironment()) {
      void requestMobileFullscreenAndLandscape();
    }
    setSettingsOpen(false);
    setGameOverSummary(null);
    commitScreen(transitionGameState(screenRef.current, 'NEW_GAME'));
    runtimeRef.current?.sceneManager.getRendererCanvas().focus();
  }, [commitScreen]);

  const handleContinueGame = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.audio.playUiSelect();
    if (detectTouchEnvironment()) {
      void requestMobileFullscreenAndLandscape();
    }
    const loaded = runtimeRef.current?.sceneManager.loadSavedRun() ?? false;
    setSettingsOpen(false);
    setGameOverSummary(null);
    if (loaded) {
      commitScreen(transitionGameState(screenRef.current, 'NEW_GAME'));
      runtimeRef.current?.sceneManager.getRendererCanvas().focus();
    } else {
      handleNewGame();
    }
  }, [commitScreen, handleNewGame]);

  const handlePause = useCallback(() => {
    runtimeRef.current?.audio.playUiSelect();
    commitScreen(transitionGameState(screenRef.current, 'PAUSE'));
  }, [commitScreen]);

  const handleSaveGame = useCallback((): boolean => {
    const ok = runtimeRef.current?.sceneManager.saveCurrentGame() ?? false;
    if (ok) {
      runtimeRef.current?.audio.playUiSelect();
      setSaveSummary(getSavedGameSummary());
    }
    return ok;
  }, []);

  const handleResume = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.audio.playUiSelect();
    setSettingsOpen(false);
    commitScreen(transitionGameState(screenRef.current, 'RESUME'));
  }, [commitScreen]);

  const handleRestartScene = useCallback(() => {
    runtimeRef.current?.audio.playUiSelect();
    setGameOverSummary(null);
    runtimeRef.current?.sceneManager.restartScene();
    commitScreen('playing');
  }, [commitScreen]);

  const handleRetryFromGameOver = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.audio.playUiSelect();
    setGameOverSummary(null);
    commitScreen(transitionGameState(screenRef.current, 'RETRY'));
    runtimeRef.current?.sceneManager.getRendererCanvas().focus();
  }, [commitScreen]);

  const handleExitToTitle = useCallback(() => {
    runtimeRef.current?.audio.playUiSelect();
    setSettingsOpen(false);
    setGameOverSummary(null);
    commitScreen(transitionGameState(screenRef.current, 'EXIT_TO_TITLE'));
  }, [commitScreen]);

  const handleExitApp = useCallback(() => {
    runtimeRef.current?.audio.playUiSelect();
    setSettingsOpen(false);
    void exitFullscreenSafe();
    commitScreen(transitionGameState(screenRef.current, 'EXIT_APP'));
  }, [commitScreen]);

  const handleReturnFromExit = useCallback(() => {
    commitScreen(transitionGameState(screenRef.current, 'RETURN_FROM_EXIT'));
  }, [commitScreen]);

  const handleToggleFlashlight = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.sceneManager.toggleFlashlight();
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.sceneManager.toggleCameraMode();
  }, []);

  const handleUseMedkit = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.sceneManager.useMedkit();
  }, []);

  const handleUseBattery = useCallback(() => {
    runtimeRef.current?.audio.unlockAndStart();
    runtimeRef.current?.sceneManager.useBattery();
  }, []);

  const handleToggleMute = useCallback(() => {
    const updated = saveSettings({
      ...settingsRef.current,
      muted: !settingsRef.current.muted,
    });
    setSettings(updated);
    runtimeRef.current?.sceneManager.applySettings(updated);
  }, []);

  const handleTouchMove = useCallback((right: number, forward: number) => {
    runtimeRef.current?.input.setTouchMove(right, forward);
  }, []);

  const handleTouchLook = useCallback((dx: number, dy: number) => {
    runtimeRef.current?.input.addTouchLook(dx, dy);
  }, []);

  const handleTouchSprint = useCallback((held: boolean) => {
    runtimeRef.current?.input.setTouchSprint(held);
  }, []);

  const handleTouchCrouchToggle = useCallback(() => {
    runtimeRef.current?.input.queueTouchCrouchToggle();
  }, []);

  const handleTouchJump = useCallback(() => {
    runtimeRef.current?.input.queueTouchJump();
  }, []);

  const handleTouchInteract = useCallback(() => {
    runtimeRef.current?.input.queueTouchInteract();
  }, []);

  const showTouchControls =
    settings.controlMode === 'touch' ||
    (settings.controlMode === 'auto' && detectTouchEnvironment());

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#06080c]">
      {/* Isolated WebGL canvas mount point */}
      <div
        ref={canvasHostRef}
        data-testid="game-canvas-host"
        className="game-canvas-host absolute inset-0 h-full w-full"
      />

      {webglError && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#06080c]/95 p-6">
          <div className="max-w-md border border-[#c96f32]/45 bg-[#0e121a] p-7 text-center">
            <h2 className="font-display text-xl text-[#d8bc84]">3D Renderer Unavailable</h2>
            <p className="mt-3 text-sm text-[#a29b8e]">{webglError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 cursor-pointer border border-[#d8bc84]/50 bg-[#1b150e] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#ede6d8]"
            >
              Retry Initialization
            </button>
          </div>
        </div>
      )}

      {screen === 'title' && (
        <TitleScreen
          saveSummary={saveSummary}
          onContinueGame={handleContinueGame}
          onNewGame={handleNewGame}
          onOpenSettings={() => {
            runtimeRef.current?.audio.unlockAndStart();
            runtimeRef.current?.audio.playUiSelect();
            setSettingsOpen(true);
          }}
          onExit={handleExitApp}
          settingsOpen={settingsOpen}
        />
      )}

      {screen === 'playing' && (
        <GameplayHud
          zoneLabel={zoneLabel}
          compassBearing={compassBearing}
          status={playerStatus}
          inspectMessage={inspectMessage}
          scareCaption={scareCaption}
          muted={settings.muted}
          showTouchControls={showTouchControls}
          onToggleFlashlight={handleToggleFlashlight}
          onToggleCameraMode={handleToggleCameraMode}
          onUseMedkit={handleUseMedkit}
          onUseBattery={handleUseBattery}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onTouchMove={handleTouchMove}
          onTouchLook={handleTouchLook}
          onTouchSprint={handleTouchSprint}
          onTouchCrouchToggle={handleTouchCrouchToggle}
          onTouchJump={handleTouchJump}
          onTouchInteract={handleTouchInteract}
        />
      )}

      {screen === 'paused' && !settingsOpen && (
        <PauseModal
          onResume={handleResume}
          onSaveGame={handleSaveGame}
          onOpenSettings={() => {
            runtimeRef.current?.audio.playUiSelect();
            setSettingsOpen(true);
          }}
          onRestart={handleRestartScene}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {screen === 'gameover' && gameOverSummary && (
        <GameOverModal
          summary={gameOverSummary}
          onRetry={handleRetryFromGameOver}
          onExitToTitle={handleExitToTitle}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => {
            runtimeRef.current?.audio.playUiSelect();
            setSettingsOpen(false);
          }}
        />
      )}

      {screen === 'exited' && <ExitScreen onReturnToTitle={handleReturnFromExit} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameShell />
    </ErrorBoundary>
  );
}
