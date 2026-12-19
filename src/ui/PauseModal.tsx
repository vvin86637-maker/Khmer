import { useState } from 'react';

interface PauseModalProps {
  onResume: () => void;
  onSaveGame: () => boolean;
  onOpenSettings: () => void;
  onRestart: () => void;
  onExitToTitle: () => void;
}

export function PauseModal({
  onResume,
  onSaveGame,
  onOpenSettings,
  onRestart,
  onExitToTitle,
}: PauseModalProps) {
  const [savedFeedback, setSavedFeedback] = useState<'idle' | 'saved' | 'failed'>('idle');

  const handleSave = () => {
    const ok = onSaveGame();
    setSavedFeedback(ok ? 'saved' : 'failed');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#04060a]/78 p-4"
    >
      <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto border border-[#d8bc84]/30 bg-[#0b0f17] p-5 shadow-2xl sm:p-7">
        <h2
          id="pause-heading"
          className="font-display text-center text-xl font-semibold tracking-[0.1em] text-[#f2ece0] sm:text-2xl"
        >
          Paused
        </h2>
        <div className="mx-auto mt-2.5 h-px w-24 bg-[#d8bc84]/35 sm:mt-3" />

        <div className="mt-4 flex flex-col gap-2 sm:mt-6 sm:gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full cursor-pointer border border-[#d8bc84]/65 bg-[#1b150e] py-2.5 text-sm font-semibold tracking-wider text-[#f5efe2] transition-colors hover:bg-[#2a2015] sm:py-3"
          >
            Resume
          </button>
          <button
            type="button"
            data-save-game="true"
            onClick={handleSave}
            className="w-full cursor-pointer border border-[#5cd17a]/45 bg-[#0f1a15] py-2.5 text-sm font-medium tracking-wide text-[#cdeed6] transition-colors hover:border-[#5cd17a]/75 hover:bg-[#14261e] sm:py-3"
          >
            {savedFeedback === 'saved'
              ? 'Progress Saved ✓'
              : savedFeedback === 'failed'
                ? 'Unable to Save'
                : 'Save Game'}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full cursor-pointer border border-[#ede6d8]/18 bg-[#0f141f] py-2.5 text-sm font-medium tracking-wide text-[#d6cfc2] transition-colors hover:border-[#d8bc84]/45 hover:text-[#f5efe2] sm:py-3"
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full cursor-pointer border border-[#ede6d8]/18 bg-[#0f141f] py-2.5 text-sm font-medium tracking-wide text-[#d6cfc2] transition-colors hover:border-[#d8bc84]/45 hover:text-[#f5efe2] sm:py-3"
          >
            Restart Scene
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full cursor-pointer border border-[#ede6d8]/12 bg-[#090b10] py-2.5 text-sm font-medium tracking-wide text-[#a29b8e] transition-colors hover:border-[#c96f32]/50 hover:text-[#ede6d8] sm:py-3"
          >
            Exit to Title
          </button>
        </div>
      </div>
    </div>
  );
}
