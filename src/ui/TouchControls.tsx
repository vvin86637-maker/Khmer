import { useRef, useState } from 'react';

interface TouchControlsProps {
  isCrouched: boolean;
  canInteract: boolean;
  canJump: boolean;
  flashlightOn: boolean;
  onMove: (right: number, forward: number) => void;
  onLook: (dx: number, dy: number) => void;
  onSprintChange: (held: boolean) => void;
  onCrouchToggle: () => void;
  onJump: () => void;
  onInteract: () => void;
  onToggleFlashlight: () => void;
}

export function TouchControls({
  isCrouched,
  canInteract,
  canJump,
  flashlightOn,
  onMove,
  onLook,
  onSprintChange,
  onCrouchToggle,
  onJump,
  onInteract,
  onToggleFlashlight,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintHeld, setSprintHeld] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const lookLastRef = useRef<{ x: number; y: number } | null>(null);

  const maxRadius = 38;

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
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
    onMove(dx / maxRadius, -dy / maxRadius);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex items-end justify-between gap-3 px-4 sm:px-7">
      {/* Left virtual movement thumbstick */}
      <div
        ref={padRef}
        aria-label="Movement Joystick"
        className="pointer-events-auto relative flex h-28 w-28 touch-none select-none items-center justify-center rounded-full border border-[#d8bc84]/40 bg-[#090d14]/78"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 0 && e.pointerType === 'mouse') return;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            updateJoystick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          setKnobOffset({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        onPointerCancel={() => {
          setKnobOffset({ x: 0, y: 0 });
          onMove(0, 0);
        }}
      >
        <div
          className="h-11 w-11 rounded-full border border-[#d8bc84]/75 bg-[#2b2116]/92"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right mobile action cluster + look drag surface */}
      <div className="pointer-events-none flex flex-col items-end gap-2.5">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Interact"
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className={`min-h-11 min-w-14 touch-none select-none border px-3 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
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
            className={`min-h-11 min-w-14 touch-none select-none border px-2.5 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
              flashlightOn
                ? 'border-[#d8bc84]/60 bg-[#231b11]/90 text-[#efe5cf]'
                : 'border-[#ede6d8]/20 bg-[#090d14]/78 text-[#8f887b]'
            }`}
          >
            Light
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Hold to Sprint"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setSprintHeld(true);
              onSprintChange(true);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              setSprintHeld(false);
              onSprintChange(false);
            }}
            onPointerCancel={() => {
              setSprintHeld(false);
              onSprintChange(false);
            }}
            className={`min-h-11 min-w-14 touch-none select-none border px-2.5 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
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
            className={`min-h-11 min-w-14 touch-none select-none border px-2.5 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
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
            className={`min-h-11 min-w-14 touch-none select-none border px-2.5 text-[11px] font-semibold tracking-wider uppercase transition-colors ${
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
          className="pointer-events-auto flex h-24 w-44 touch-none select-none items-center justify-center rounded-lg border border-[#d8bc84]/28 bg-[#090d14]/68 text-xs tracking-wide text-[#a29b8e]"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            lookLastRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!lookLastRef.current) return;
            const dx = (e.clientX - lookLastRef.current.x) * 1.45;
            const dy = (e.clientY - lookLastRef.current.y) * 1.45;
            lookLastRef.current = { x: e.clientX, y: e.clientY };
            onLook(dx, dy);
          }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            lookLastRef.current = null;
          }}
          onPointerCancel={() => {
            lookLastRef.current = null;
          }}
        >
          Drag to Look
        </div>
      </div>
    </div>
  );
}
