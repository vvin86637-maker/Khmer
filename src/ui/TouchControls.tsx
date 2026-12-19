import { useEffect, useRef, useState } from 'react';

interface TouchControlsProps {
  isCrouched: boolean;
  canInteract: boolean;
  canJump: boolean;
  flashlightOn: boolean;
  medkits: number;
  batteries: number;
  onMove: (right: number, forward: number) => void;
  onLook: (dx: number, dy: number) => void;
  onSprintChange: (held: boolean) => void;
  onCrouchToggle: () => void;
  onJump: () => void;
  onInteract: () => void;
  onUseMedkit: () => void;
  onUseBattery: () => void;
  onToggleFlashlight: () => void;
}

export function TouchControls({
  isCrouched,
  canInteract,
  canJump,
  flashlightOn,
  medkits,
  batteries,
  onMove,
  onLook,
  onSprintChange,
  onCrouchToggle,
  onJump,
  onInteract,
  onUseMedkit,
  onUseBattery,
  onToggleFlashlight,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintHeld, setSprintHeld] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const sprintPointerIdRef = useRef<number | null>(null);
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef<{ x: number; y: number } | null>(null);

  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const onSprintRef = useRef(onSprintChange);
  onSprintRef.current = onSprintChange;

  useEffect(() => {
    return () => {
      onMoveRef.current(0, 0);
      onSprintRef.current(false);
    };
  }, []);

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const maxRadius = Math.max(26, rect.width * 0.35);
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onMoveRef.current(dx / maxRadius, -dy / maxRadius);
  };

  const resetJoystick = () => {
    joyPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMoveRef.current(0, 0);
  };

  const resetSprint = () => {
    sprintPointerIdRef.current = null;
    setSprintHeld(false);
    onSprintRef.current(false);
  };

  const safeSetPointerCapture = (el: HTMLElement, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic/expired pointerId errors on mobile WebViews
    }
  };

  const safeReleasePointerCapture = (el: HTMLElement, pointerId: number) => {
    try {
      if (el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore expired pointerId release errors
    }
  };

  const resetLook = () => {
    lookPointerIdRef.current = null;
    lookLastRef.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex items-end justify-between gap-2 px-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:bottom-3 sm:px-6">
      {/* Left virtual movement thumbstick + quick item buttons */}
      <div className="pointer-events-none flex flex-col items-start gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Use Medical Kit"
            onPointerDown={(e) => {
              e.stopPropagation();
              onUseMedkit();
            }}
            className={`min-h-9 touch-none select-none border px-2 text-[10px] font-semibold tracking-wider uppercase sm:min-h-10 sm:px-2.5 ${
              medkits > 0
                ? 'border-[#5cd17a]/55 bg-[#112217]/88 text-[#d3f2dc]'
                : 'border-[#ede6d8]/15 bg-[#090d14]/70 text-[#787266]'
            }`}
          >
            Med ×{medkits}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Use Battery"
            onPointerDown={(e) => {
              e.stopPropagation();
              onUseBattery();
            }}
            className={`min-h-9 touch-none select-none border px-2 text-[10px] font-semibold tracking-wider uppercase sm:min-h-10 sm:px-2.5 ${
              batteries > 0
                ? 'border-[#d8bc84]/55 bg-[#221a0f]/88 text-[#f2e2bf]'
                : 'border-[#ede6d8]/15 bg-[#090d14]/70 text-[#787266]'
            }`}
          >
            Bat ×{batteries}
          </button>
        </div>

        <div
          ref={padRef}
          aria-label="Movement Joystick"
          className="pointer-events-auto relative flex h-22 w-22 touch-none select-none items-center justify-center rounded-full border border-[#d8bc84]/40 bg-[#090d14]/78 [@media(min-height:461px)]:h-26 [@media(min-height:461px)]:w-26"
          onPointerDown={(e) => {
            if (joyPointerIdRef.current !== null && joyPointerIdRef.current !== e.pointerId) {
              return;
            }
            e.stopPropagation();
            joyPointerIdRef.current = e.pointerId;
            safeSetPointerCapture(e.currentTarget, e.pointerId);
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            if (e.buttons === 0 && e.pointerType === 'mouse') return;
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            safeReleasePointerCapture(e.currentTarget, e.pointerId);
            resetJoystick();
          }}
          onPointerCancel={(e) => {
            if (joyPointerIdRef.current === e.pointerId) {
              resetJoystick();
            }
          }}
          onLostPointerCapture={(e) => {
            if (joyPointerIdRef.current === e.pointerId) {
              resetJoystick();
            }
          }}
        >
          <div
            className="h-9 w-9 rounded-full border border-[#d8bc84]/75 bg-[#2b2116]/92 [@media(min-height:461px)]:h-10 [@media(min-height:461px)]:w-10"
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      </div>

      {/* Right mobile action cluster + look drag surface */}
      <div className="pointer-events-none flex flex-col items-end gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Interact"
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className={`min-h-9 min-w-12 touch-none select-none border px-2 text-[11px] font-semibold tracking-wider uppercase transition-colors sm:min-h-10 sm:min-w-13 sm:px-2.5 ${
              canInteract
                ? 'border-[#d8bc84] bg-[#302312]/92 text-[#f6eedb]'
                : 'border-[#ede6d8]/20 bg-[#090d14]/78 text-[#8f887b]'
            }`}
          >
            Use
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Flashlight"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleFlashlight();
            }}
            className={`min-h-9 min-w-12 touch-none select-none border px-2 text-[11px] font-semibold tracking-wider uppercase transition-colors sm:min-h-10 sm:min-w-13 sm:px-2.5 ${
              flashlightOn
                ? 'border-[#d8bc84]/60 bg-[#231b11]/90 text-[#efe5cf]'
                : 'border-[#ede6d8]/20 bg-[#090d14]/78 text-[#8f887b]'
            }`}
          >
            Light
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Hold to Sprint"
            onPointerDown={(e) => {
              if (
                sprintPointerIdRef.current !== null &&
                sprintPointerIdRef.current !== e.pointerId
              ) {
                return;
              }
              e.stopPropagation();
              sprintPointerIdRef.current = e.pointerId;
              safeSetPointerCapture(e.currentTarget, e.pointerId);
              setSprintHeld(true);
              onSprintRef.current(true);
            }}
            onPointerUp={(e) => {
              if (sprintPointerIdRef.current !== e.pointerId) return;
              safeReleasePointerCapture(e.currentTarget, e.pointerId);
              resetSprint();
            }}
            onPointerCancel={(e) => {
              if (sprintPointerIdRef.current === e.pointerId) {
                resetSprint();
              }
            }}
            onLostPointerCapture={(e) => {
              if (sprintPointerIdRef.current === e.pointerId) {
                resetSprint();
              }
            }}
            className={`min-h-9 min-w-12 touch-none select-none border px-2 text-[11px] font-semibold tracking-wider uppercase transition-colors sm:min-h-10 sm:min-w-13 ${
              sprintHeld
                ? 'border-[#c96f32] bg-[#301b10]/92 text-[#f5ece0]'
                : 'border-[#ede6d8]/25 bg-[#090d14]/82 text-[#d6cfc2]'
            }`}
          >
            Sprint
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Crouch"
            onPointerDown={(e) => {
              e.stopPropagation();
              onCrouchToggle();
            }}
            className={`min-h-9 min-w-12 touch-none select-none border px-2 text-[11px] font-semibold tracking-wider uppercase transition-colors sm:min-h-10 sm:min-w-13 ${
              isCrouched
                ? 'border-[#d8bc84] bg-[#241c13]/92 text-[#f5efe2]'
                : 'border-[#ede6d8]/25 bg-[#090d14]/82 text-[#d6cfc2]'
            }`}
          >
            Crouch
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Jump"
            disabled={!canJump}
            onPointerDown={(e) => {
              if (!canJump) return;
              e.stopPropagation();
              onJump();
            }}
            className={`min-h-9 min-w-12 touch-none select-none border px-2 text-[11px] font-semibold tracking-wider uppercase transition-colors sm:min-h-10 sm:min-w-13 ${
              canJump
                ? 'border-[#ede6d8]/25 bg-[#090d14]/82 text-[#d6cfc2] active:border-[#d8bc84]'
                : 'border-[#ede6d8]/10 bg-[#090d14]/45 text-[#645f55]'
            }`}
          >
            Jump
          </button>
        </div>

        {/* Right touch camera rotation surface */}
        <div
          aria-label="Look Pad"
          className="pointer-events-auto flex h-16 w-36 touch-none select-none items-center justify-center rounded-lg border border-[#d8bc84]/28 bg-[#090d14]/68 text-xs tracking-wide text-[#a29b8e] [@media(min-height:461px)]:h-20 [@media(min-height:461px)]:w-40"
          onPointerDown={(e) => {
            if (lookPointerIdRef.current !== null && lookPointerIdRef.current !== e.pointerId) {
              return;
            }
            e.stopPropagation();
            lookPointerIdRef.current = e.pointerId;
            safeSetPointerCapture(e.currentTarget, e.pointerId);
            lookLastRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (lookPointerIdRef.current !== e.pointerId || !lookLastRef.current) return;
            const dx = (e.clientX - lookLastRef.current.x) * 1.45;
            const dy = (e.clientY - lookLastRef.current.y) * 1.45;
            lookLastRef.current = { x: e.clientX, y: e.clientY };
            onLook(dx, dy);
          }}
          onPointerUp={(e) => {
            if (lookPointerIdRef.current !== e.pointerId) return;
            safeReleasePointerCapture(e.currentTarget, e.pointerId);
            resetLook();
          }}
          onPointerCancel={(e) => {
            if (lookPointerIdRef.current === e.pointerId) {
              resetLook();
            }
          }}
          onLostPointerCapture={(e) => {
            if (lookPointerIdRef.current === e.pointerId) {
              resetLook();
            }
          }}
        >
          Drag to Look
        </div>
      </div>
    </div>
  );
}
