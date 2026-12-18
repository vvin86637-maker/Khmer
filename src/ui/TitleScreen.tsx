import { useEffect } from 'react';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import { TitleEmblem } from './TitleEmblem';

interface TitleScreenProps {
  onNewGame: () => void;
  onOpenSettings: () => void;
  onExit: () => void;
  settingsOpen: boolean;
}

export function TitleScreen({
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
        onNewGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNewGame, settingsOpen]);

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

      <main className="relative z-10 flex flex-1 items-center px-6 py-10 sm:px-14 lg:px-20">
        <div className="pointer-events-auto max-w-lg">
          <TitleEmblem />

          <p
            lang="km"
            className="font-khmer mt-4 text-xl font-semibold tracking-wide text-[#d8bc84] sm:text-2xl"
            style={{ textShadow: '0 2px 14px rgba(0, 0, 0, 0.85)' }}
          >
            {PROJECT_MANIFEST.titleKhmer}
          </p>

          <h1
            className="font-display mt-2 text-3xl font-bold tracking-[0.06em] text-[#f2ece0] sm:text-5xl"
            style={{
              textWrap: 'balance',
              textShadow: '0 4px 24px rgba(0, 0, 0, 0.92)',
            }}
          >
            {PROJECT_MANIFEST.titleEnglish}
          </h1>

          <div className="mt-4 h-px w-40 bg-[#d8bc84]/35" />

          <nav aria-label="Main Menu" className="mt-8 flex flex-col items-start gap-3">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onNewGame();
              }}
              className="w-60 cursor-pointer border border-[#d8bc84]/65 bg-[#1b150e]/95 px-6 py-3.5 text-left font-display text-base font-semibold tracking-[0.12em] text-[#f5efe2] transition-colors duration-150 hover:border-[#d8bc84] hover:bg-[#2a2015] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bc84]"
            >
              New Game
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="w-60 cursor-pointer border border-[#ede6d8]/18 bg-[#0b0e15]/90 px-6 py-3 text-left text-sm font-medium tracking-[0.08em] text-[#d6cfc2] transition-colors duration-150 hover:border-[#d8bc84]/45 hover:bg-[#141925] hover:text-[#f5efe2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bc84]"
            >
              Settings
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onExit();
              }}
              className="w-60 cursor-pointer border border-[#ede6d8]/12 bg-[#090b10]/85 px-6 py-3 text-left text-sm font-medium tracking-[0.08em] text-[#a29b8e] transition-colors duration-150 hover:border-[#c96f32]/50 hover:bg-[#171112] hover:text-[#e6dcd0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bc84]"
            >
              Exit
            </button>
          </nav>
        </div>
      </main>

      <footer className="relative z-10 px-6 pb-5 sm:px-14 lg:px-20">
        <p className="text-xs tracking-wide text-[#a29b8e]">
          WASD / Arrows Move · Drag or Mouse Look · F Lantern · Esc Pause
        </p>
      </footer>
    </div>
  );
}
