import type { InspectOutcome } from '../characters/PlayerController';
import type { ScareCaptionPayload } from '../scenes/SceneManager';
import type { PlayerStatusSnapshot } from '../systems/playerState';
import { TouchControls } from './TouchControls';

interface GameplayHudProps {
  zoneLabel: string;
  compassBearing: string;
  status: PlayerStatusSnapshot;
  inspectMessage: InspectOutcome | null;
  scareCaption: ScareCaptionPayload | null;
  muted: boolean;
  showTouchControls: boolean;
  onToggleFlashlight: () => void;
  onToggleCameraMode: () => void;
  onUseMedkit: () => void;
  onUseBattery: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onTouchMove: (right: number, forward: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onTouchSprint: (held: boolean) => void;
  onTouchCrouchToggle: () => void;
  onTouchJump: () => void;
  onTouchInteract: () => void;
}

export function GameplayHud({
  zoneLabel,
  compassBearing,
  status,
  inspectMessage,
  scareCaption,
  muted,
  showTouchControls,
  onToggleFlashlight,
  onToggleCameraMode,
  onUseMedkit,
  onUseBattery,
  onToggleMute,
  onPause,
  onTouchMove,
  onTouchLook,
  onTouchSprint,
  onTouchCrouchToggle,
  onTouchJump,
  onTouchInteract,
}: GameplayHudProps) {
  const postureLabel = !status.isGrounded
    ? 'Airborne'
    : status.isCrouched
      ? 'Crouched'
      : status.movementMode === 'run'
        ? 'Sprinting'
        : status.movementMode === 'walk'
          ? 'Walking'
          : 'Standing';

  const threatBadge =
    status.threatLevel === 'chased'
      ? {
          text: status.dangerBearing ? `Pursued · ${status.dangerBearing}` : 'Pursued',
          cls: 'border-[#c94a38]/75 bg-[#2a0c0a]/90 text-[#ffcfc7]',
        }
      : status.threatLevel === 'danger'
        ? {
            text: status.dangerBearing ? `Danger · ${status.dangerBearing}` : 'Nearby Threat',
            cls: 'border-[#c96f32]/65 bg-[#23140b]/88 text-[#f7d5b2]',
          }
        : status.threatLevel === 'uneasy'
          ? {
              text: 'Eerie Presence',
              cls: 'border-[#d8bc84]/45 bg-[#12100d]/85 text-[#d8bc84]',
            }
          : null;

  const lowHpTint = status.health <= 30 ? (30 - status.health) / 75 : 0;
  const vignetteOpacity = Math.min(0.65, Math.max(status.damageFlash * 0.55, lowHpTint));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 pl-[max(0.65rem,env(safe-area-inset-left))] pr-[max(0.65rem,env(safe-area-inset-right))] sm:p-6">
      {/* Peripheral impact & low-HP blood vignette */}
      {vignetteOpacity > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            background: `radial-gradient(circle at center, rgba(0,0,0,0) 52%, rgba(120, 18, 14, ${vignetteOpacity}) 100%)`,
          }}
        />
      )}

      {/* Top perimeter corner clusters */}
      <div className="relative flex items-start justify-between gap-2 sm:gap-3">
        <div
          className="max-w-xs px-1 py-0.5 sm:max-w-sm"
          style={{ textShadow: '0 2px 10px rgba(0,0,0,0.9)' }}
        >
          <p className="text-[10px] font-medium tracking-[0.1em] uppercase text-[#a29b8e] sm:text-[11px] sm:tracking-[0.12em]">
            {compassBearing} · <span className="text-[#c5beb2]">{postureLabel}</span> ·{' '}
            <span className="text-[#d8bc84]">{status.difficultyLabel}</span> ·{' '}
            <span className="tabular-nums text-[#c5beb2]">{status.clockLabel}</span> ·{' '}
            <span className="text-[#9ec3d6]">{status.weatherLabel}</span>
          </p>
          <p className="font-display mt-0.5 text-sm font-semibold tracking-wide text-[#ede6d8] sm:text-base">
            {zoneLabel}
          </p>

          {/* Health & Stamina survival meters */}
          <div className="mt-1 w-36 space-y-1 sm:mt-2 sm:w-52 sm:space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-7 text-[10px] font-semibold tracking-wider uppercase text-[#c9b99b] sm:w-8">
                HP
              </span>
              <div className="h-1.5 flex-1 overflow-hidden border border-[#ede6d8]/20 bg-[#080b12]/90">
                <div
                  className="h-full bg-[#9e3e2d] transition-[width] duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, status.health))}%` }}
                />
              </div>
              <span className="w-6 text-right text-[10px] tabular-nums text-[#d6cfc2] sm:w-7">
                {status.health}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-7 text-[10px] font-semibold tracking-wider uppercase text-[#a29b8e] sm:w-8">
                STM
              </span>
              <div className="h-1.5 flex-1 overflow-hidden border border-[#ede6d8]/20 bg-[#080b12]/90">
                <div
                  className="h-full bg-[#d8bc84] transition-[width] duration-100"
                  style={{ width: `${Math.max(0, Math.min(100, status.stamina))}%` }}
                />
              </div>
              <span className="w-6 text-right text-[10px] tabular-nums text-[#d6cfc2] sm:w-7">
                {status.stamina}
              </span>
            </div>
          </div>

          {/* Bilingual Khmer + English Chapter & Objective */}
          <div className="mt-1 border-l-2 border-[#d8bc84]/45 pl-2 sm:mt-2">
            <p lang="km" className="font-khmer text-[10px] font-medium text-[#d8bc84] sm:text-[11px]">
              {status.chapterTitleKm}
            </p>
            <p className="hidden text-[11px] font-semibold tracking-wide text-[#ede6d8] [@media(min-height:461px)]:block">
              {status.chapterTitle}
            </p>
            <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#c5beb2] sm:text-[11px]">
              {status.objectiveText}
            </p>
            <p lang="km" className="font-khmer hidden text-[10px] leading-snug text-[#9b9385] [@media(min-height:461px)]:block">
              {status.objectiveTextKm}
            </p>
          </div>

          {/* Compact Survival Pack Row */}
          <div className="pointer-events-auto mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
            {!showTouchControls && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUseMedkit();
                  }}
                  className="cursor-pointer border border-[#5cd17a]/35 bg-[#0b140f]/85 px-2 py-0.5 text-[#c2ecd0] hover:border-[#5cd17a]/70"
                  title="Use Medical Kit [1]"
                >
                  [1] Med ×{status.medkits}
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUseBattery();
                  }}
                  className="cursor-pointer border border-[#d8bc84]/35 bg-[#15110a]/85 px-2 py-0.5 text-[#ead8b4] hover:border-[#d8bc84]/75"
                  title="Replace Lantern Battery [2]"
                >
                  [2] Bat ×{status.batteries}
                </button>
              </>
            )}
            <span className="border border-[#ede6d8]/15 bg-[#090d14]/80 px-2 py-0.5 text-[#d6cfc2]">
              Keys {status.keyCount}/2
            </span>
            <span className="border border-[#ede6d8]/15 bg-[#090d14]/80 px-2 py-0.5 text-[#d6cfc2]">
              Docs {status.documentCount}/{status.totalDocuments}
            </span>
          </div>

          {threatBadge && (
            <div
              className={`mt-2 inline-block border px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] uppercase ${threatBadge.cls}`}
            >
              {threatBadge.text}
            </div>
          )}
        </div>

        {/* Top-right compact square utility buttons */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label={
              status.cameraMode === 'third_person'
                ? 'Switch to First-Person View (V)'
                : 'Switch to Third-Person View (V)'
            }
            title="Switch Camera View [V]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCameraMode();
            }}
            className="flex h-10 cursor-pointer items-center gap-1.5 border border-[#ede6d8]/20 bg-[#0b0e15]/90 px-2.5 text-xs font-medium text-[#d6cfc2] transition-colors hover:border-[#d8bc84]/45"
          >
            <span>{status.cameraMode === 'third_person' ? '3P' : '1P'}</span>
            <span className="hidden text-[#a29b8e] sm:inline">[V]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={status.flashlightOn ? 'Turn Lantern Off (F)' : 'Turn Lantern On (F)'}
            title="Toggle Lantern [F]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFlashlight();
            }}
            className={`flex h-10 cursor-pointer items-center gap-2 border px-3 text-xs font-medium transition-colors ${
              status.flashlightBattery <= 15
                ? 'border-[#c94a38]/65 bg-[#2a100c]/90 text-[#ffcfc7]'
                : status.flashlightOn
                  ? 'border-[#d8bc84]/55 bg-[#231a10]/90 text-[#f2ece0]'
                  : 'border-[#ede6d8]/20 bg-[#0b0e15]/90 text-[#a29b8e]'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="M9 18h6M10 21h4M12 3v2M5.6 5.6l1.4 1.4M18.4 5.6l-1.4 1.4M9 14a4 4 0 1 1 6 0c-.6.6-1 1.4-1 2.2V17h-4v-.8c0-.8-.4-1.6-1-2.2Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="tabular-nums text-[11px]">{status.flashlightBattery}%</span>
            <span className="hidden sm:inline">[F]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
            title="Toggle Mute [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="flex h-10 w-10 cursor-pointer items-center justify-center border border-[#ede6d8]/20 bg-[#0b0e15]/90 text-[#d6cfc2] transition-colors hover:border-[#d8bc84]/45"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="M11 5L6 9H3v6h3l5 4V5Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              {muted ? (
                <path
                  d="M21 9l-6 6M15 9l6 6"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game (P)"
            title="Pause [P / Esc]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="flex h-10 w-10 cursor-pointer items-center justify-center border border-[#ede6d8]/20 bg-[#0b0e15]/90 text-[#d6cfc2] transition-colors hover:border-[#d8bc84]/45"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="M9 5v14M15 5v14"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Bilingual Khmer + English scare event subtitle */}
      {scareCaption && !inspectMessage && (
        <div className="pointer-events-none flex justify-center">
          <div className="max-w-md border border-[#d8bc84]/25 bg-[#07090f]/82 px-4 py-2 text-center">
            <p
              lang="km"
              className="font-khmer text-xs text-[#e5cfa1]"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}
            >
              {scareCaption.km}
            </p>
            <p
              className="mt-0.5 text-xs italic tracking-wide text-[#d4cab8]"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}
            >
              {scareCaption.en}
            </p>
          </div>
        </div>
      )}

      {/* Exact center aim reticle dot */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ede6d8]/45"
      />

      {/* Context Interaction Prompt & Bilingual Inspection / Dialogue Card */}
      <div className="pointer-events-none relative flex flex-col items-center gap-2 pb-1">
        {inspectMessage && (
          <div className="max-w-md border border-[#d8bc84]/45 bg-[#0b0f17]/95 px-4 py-3 text-center">
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#d8bc84]">
              {inspectMessage.title}
            </p>
            {inspectMessage.bodyKm && (
              <p lang="km" className="font-khmer mt-1 text-xs leading-relaxed text-[#f2dfba]">
                {inspectMessage.bodyKm}
              </p>
            )}
            <p className="mt-1 text-xs leading-relaxed text-[#ede6d8]">{inspectMessage.body}</p>
          </div>
        )}

        {status.interactionPrompt && (
          <div className="border border-[#d8bc84]/55 bg-[#120e09]/92 px-3.5 py-1.5 text-xs font-medium tracking-wide text-[#f2ece0]">
            {showTouchControls ? (
              <span>Tap Use · {status.interactionPrompt}</span>
            ) : (
              <span>
                <span className="font-semibold text-[#d8bc84]">[E]</span> {status.interactionPrompt}
              </span>
            )}
          </div>
        )}

        {showTouchControls ? (
          <TouchControls
            isCrouched={status.isCrouched}
            canInteract={Boolean(status.interactionPrompt)}
            canJump={!status.isCrouched}
            flashlightOn={status.flashlightOn}
            medkits={status.medkits}
            batteries={status.batteries}
            onMove={onTouchMove}
            onLook={onTouchLook}
            onSprintChange={onTouchSprint}
            onCrouchToggle={onTouchCrouchToggle}
            onJump={onTouchJump}
            onInteract={onTouchInteract}
            onUseMedkit={onUseMedkit}
            onUseBattery={onUseBattery}
            onToggleFlashlight={onToggleFlashlight}
          />
        ) : (
          <div className="flex justify-center">
            <p
              className="text-xs tracking-wide text-[#a29b8e]"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}
            >
              WASD Walk · Shift Sprint · C Crouch · Space Jump · E Collect/Inspect · 1 Med · 2 Bat · V 1P/3P · F Lantern · Esc Pause
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
