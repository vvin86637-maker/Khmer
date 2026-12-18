interface PauseModalProps {
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onExitToTitle: () => void;
}

export function PauseModal({
  onResume,
  onOpenSettings,
  onRestart,
  onExitToTitle,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#04060a]/78 p-4"
    >
      <div className="w-full max-w-sm border border-[#d8bc84]/30 bg-[#0b0f17] p-7 shadow-2xl">
        <h2
          id="pause-heading"
          className="font-display text-center text-2xl font-semibold tracking-[0.1em] text-[#f2ece0]"
        >
          Paused
        </h2>
        <div className="mx-auto mt-3 h-px w-24 bg-[#d8bc84]/35" />

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="w-full cursor-pointer border border-[#d8bc84]/65 bg-[#1b150e] py-3 text-sm font-semibold tracking-wider text-[#f5efe2] transition-colors hover:bg-[#2a2015]"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full cursor-pointer border border-[#ede6d8]/18 bg-[#0f141f] py-3 text-sm font-medium tracking-wide text-[#d6cfc2] transition-colors hover:border-[#d8bc84]/45 hover:text-[#f5efe2]"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full cursor-pointer border border-[#ede6d8]/18 bg-[#0f141f] py-3 text-sm font-medium tracking-wide text-[#d6cfc2] transition-colors hover:border-[#d8bc84]/45 hover:text-[#f5efe2]"
          >
            Restart Scene
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full cursor-pointer border border-[#ede6d8]/12 bg-[#090b10] py-3 text-sm font-medium tracking-wide text-[#a29b8e] transition-colors hover:border-[#c96f32]/50 hover:text-[#ede6d8]"
          >
            Exit to Title
          </button>
        </div>
      </div>
    </div>
  );
}
