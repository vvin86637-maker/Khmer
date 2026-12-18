import { PROJECT_MANIFEST } from '../resources/projectManifest';

interface ExitScreenProps {
  onReturnToTitle: () => void;
}

export function ExitScreen({ onReturnToTitle }: ExitScreenProps) {
  return (
    <main className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#05070b] p-6">
      <div className="max-w-md border border-[#d8bc84]/25 bg-[#0b0f17] p-8 text-center shadow-2xl">
        <p lang="km" className="font-khmer text-lg text-[#d8bc84]">
          {PROJECT_MANIFEST.titleKhmer}
        </p>
        <h1 className="font-display mt-2 text-2xl font-semibold tracking-wider text-[#f2ece0]">
          Session Ended
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#a29b8e]">
          The village exploration session has been suspended. Return to the main menu whenever you are ready to enter again.
        </p>
        <button
          type="button"
          onClick={onReturnToTitle}
          className="mt-7 cursor-pointer border border-[#d8bc84]/60 bg-[#1b150e] px-6 py-3 text-sm font-semibold tracking-wider text-[#f5efe2] transition-colors hover:bg-[#2a2015]"
        >
          Return to Title
        </button>
      </div>
    </main>
  );
}
