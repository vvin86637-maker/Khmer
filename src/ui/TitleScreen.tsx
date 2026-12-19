import { useEffect } from 'react';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import type { SaveGameSummary } from '../systems/SaveManager';
import { TitleEmblem } from './TitleEmblem';

interface TitleScreenProps {
  saveSummary: SaveGameSummary | null;
  onContinueGame: () => void;
  onNewGame: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
  settingsOpen: boolean;
}

export function TitleScreen({
  saveSummary,
  onContinueGame,
  onNewGame,
  onOpenSettings,
  onExit,
  settingsOpen,
}: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (saveSummary) {
          onContinueGame();
        } else {
          onNewGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onContinueGame, onNewGame, saveSummary, settingsOpen]);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Asymmetric dark atmospheric scrim on left third so 3D stilt house shines on the right */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,8,12,0.90) 0%, rgba(6,8,12,0.62) 42%, rgba(6,8,12,0.12) 100%)',
        }}
      />

      <main className="relative z-10 flex flex-1 items-center overflow-y-auto px-6 py-3 [@media(min-height:520px)]:px-14 [@media(min-height:520px)]:py-8 lg:px-20">
        <div className="pointer-events-auto max-w-lg">
          <div className="hidden [@media(min-height:520px)]:block">
            <TitleEmblem />
          </div>

          <p
            lang="km"
            className="font-khmer text-base font-semibold tracking-wide text-[#d8bc84] [@media(min-height:520px)]:mt-4 [@media(min-height:520px)]:text-2xl"
            style={{ textShadow: '0 2px 14px rgba(0, 0, 0, 0.85)' }}
          >
            {PROJECT_MANIFEST.titleKhmer}
          </p>

          <h1
            className="font-display mt-0.5 text-2xl font-bold tracking-[0.06em] text-[#f2ece0] [@media(min-height:520px)]:mt-2 [@media(min-height:520px)]:text-5xl"
            style={{
              textWrap: 'balance',
              textShadow: '0 4px 24px rgba(0, 0, 0, 0.92)',
            }}
          >
            {PROJECT_MANIFEST.titleEnglish}
          </h1>

          <div className="mt-1.5 h-px w-32 bg-[#d8bc84]/35 [@media(min-height:520px)]:mt-4 [@media(min-height:520px)]:w-40" />

          <nav aria-label="Main Menu" className="mt-2.5 flex flex-col items-start gap-1.5 [@media(min-height:520px)]:mt-7 [@media(min-height:520px)]:gap-2.5">
            {saveSummary && (
              <button
                type="button"
                data-continue="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onContinueGame();
                }}
                className="w-64 cursor-pointer border border-[#d8bc84]/80 bg-[#23190f]/95 px-4 py-1.5 text-left transition-colors duration-150 hover:border-[#f0d89d] hover:bg-[#312315] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bc84] [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-3"
              >
                <span className="font-display block text-sm font-semibold tracking-[0.12em] text-[#f7f0df] [@media(min-height:520px)]:text-base">
                  Continue Game
                </span>
                <span className="mt-0.5 block text-[10px] text-[#cbb894] [@media(min-height:520px)]:text-[11px]">
                  Ch.{saveSummary.chapterIndex} · {saveSummary.zoneLabel} · HP {saveSummary.health}
                </span>
              </button>
            )}

            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onNewGame();
              }}
              className="w-64 cursor-pointer border border-[#d8bc84]/65 bg-[#1b150e]/95 px-4 py-1.5 text-left font-display text-sm font-semibold tracking-[0.12em] text-[#f5efe2] transition-colors duration-150 hover:border-[#d8bc84] hover:bg-[#2a2015] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bc84] [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-3 [@media(min-height:520px)]:text-base"
            >
              New Game
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="w-64 cursor-pointer border border-[#ede6d8]/18 bg-[#0b0e15]/90 px-4 py-1.5 text-left text-xs font-medium tracking-[0.08em] text-[#d6cfc2] transition-colors duration-150 hover:border-[#d8bc84]/45 hover:bg-[#141925] hover:text-[#f5efe2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bc84] [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2.5 [@media(min-height:520px)]:text-sm"
            >
              Settings
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onExit();
              }}
              className="w-64 cursor-pointer border border-[#ede6d8]/12 bg-[#090b10]/85 px-4 py-1.5 text-left text-xs font-medium tracking-[0.08em] text-[#a29b8e] transition-colors duration-150 hover:border-[#c96f32]/50 hover:bg-[#171112] hover:text-[#e6dcd0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bc84] [@media(min-height:520px)]:px-5 [@media(min-height:520px)]:py-2.5 [@media(min-height:520px)]:text-sm"
            >
              Exit
            </button>
          </nav>
        </div>
      </main>

      <footer className="relative z-10 hidden px-6 pb-3 [@media(min-height:520px)]:block [@media(min-height:520px)]:px-14 [@media(min-height:520px)]:pb-5 lg:px-20">
        <p className="text-xs tracking-wide text-[#a29b8e]">
          WASD Move · Mouse / Drag Look · E Collect/Use · 1 Medkit · 2 Battery · F Lantern · Esc Pause
        </p>
      </footer>
    </div>
  );
}
