export interface GameOverSummary {
  causeName: string;
  zoneLabel: string;
  survivedSec: number;
  cluesFound: number;
}

interface GameOverModalProps {
  summary: GameOverSummary;
  onRetry: () => void;
  onExitToTitle: () => void;
}

export function GameOverModal({ summary, onRetry, onExitToTitle }: GameOverModalProps) {
  const mins = Math.floor(summary.survivedSec / 60);
  const secs = Math.floor(summary.survivedSec % 60);
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#060304]/88 p-4"
    >
      <div className="w-full max-w-md border border-[#9e3e2d]/55 bg-[#0d0a0c] p-7 text-center shadow-2xl">
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#c96f32]">
          Claimed by the Night
        </p>
        <h2
          id="gameover-heading"
          className="font-display mt-1 text-2xl font-bold tracking-[0.1em] text-[#f2ece0]"
        >
          You Did Not Escape
        </h2>
        <p className="mt-2 text-xs text-[#b8afa2]">
          Struck down by <span className="text-[#ede6d8]">{summary.causeName}</span> near{' '}
          <span className="text-[#d8bc84]">{summary.zoneLabel}</span>.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#d8bc84]/15 py-4 text-left">
          <div>
            <p className="text-[10px] tracking-[0.14em] uppercase text-[#8f887b]">Survived</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#ede6d8]">{timeStr}</p>
          </div>
          <div>
            <p className="text-[10px] tracking-[0.14em] uppercase text-[#8f887b]">Clues Found</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#d8bc84]">
              {summary.cluesFound} / 10
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full cursor-pointer border border-[#d8bc84]/65 bg-[#1b150e] py-3 text-sm font-semibold tracking-wider text-[#f5efe2] transition-colors hover:bg-[#2a2015]"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="w-full cursor-pointer border border-[#ede6d8]/15 bg-[#090b10] py-3 text-sm font-medium tracking-wide text-[#a29b8e] transition-colors hover:border-[#c96f32]/50 hover:text-[#ede6d8]"
          >
            Exit to Title
          </button>
        </div>
      </div>
    </div>
  );
}
