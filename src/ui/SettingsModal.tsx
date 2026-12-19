import type { GraphicsQuality } from '../android/androidConfig';
import type { DifficultyLevel } from '../systems/DifficultyConfig';
import {
  type ControlMode,
  type GameSettings,
  getDefaultSettings,
} from '../systems/SettingsManager';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const difficultyOptions: Array<{ value: DifficultyLevel; label: string }> = [
    { value: 'easy', label: 'EASY' },
    { value: 'normal', label: 'NORMAL' },
    { value: 'hard', label: 'HARD' },
    { value: 'nightmare', label: 'NIGHTMARE' },
  ];

  const qualityOptions: Array<{ value: GraphicsQuality; label: string }> = [
    { value: 'low', label: 'LOW' },
    { value: 'medium', label: 'MEDIUM' },
    { value: 'high', label: 'HIGH' },
  ];

  const controlOptions: Array<{ value: ControlMode; label: string }> = [
    { value: 'auto', label: 'Auto' },
    { value: 'desktop', label: 'Desktop' },
    { value: 'touch', label: 'Touch' },
  ];

  const timeOptions: Array<{ value: GameSettings['timeCycleMode']; label: string }> = [
    { value: 'auto', label: 'Cycle' },
    { value: 'night', label: 'Night' },
    { value: 'dawn', label: 'Dawn' },
    { value: 'day', label: 'Day' },
    { value: 'dusk', label: 'Dusk' },
  ];

  const weatherOptions: Array<{ value: GameSettings['weatherMode']; label: string }> = [
    { value: 'auto', label: 'Auto' },
    { value: 'clear', label: 'Clear' },
    { value: 'rain', label: 'Rain' },
    { value: 'storm', label: 'Storm' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-heading"
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#04060a]/82 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-[#d8bc84]/30 bg-[#0b0f17] p-6 shadow-2xl sm:p-7">
        <div className="flex items-center justify-between border-b border-[#d8bc84]/15 pb-4">
          <h2
            id="settings-heading"
            className="font-display text-lg font-semibold tracking-[0.08em] text-[#ede6d8]"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="cursor-pointer border border-[#ede6d8]/15 px-3 py-1.5 text-xs font-medium text-[#a29b8e] transition-colors hover:border-[#d8bc84]/45 hover:text-[#ede6d8]"
          >
            Close
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Survival Difficulty */}
          <div>
            <span className="block text-xs font-medium tracking-wide text-[#a29b8e]">
              Difficulty
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5 border border-[#ede6d8]/10 bg-[#06080d] p-1 sm:grid-cols-4">
              {difficultyOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('difficulty', opt.value)}
                  className={`cursor-pointer py-2 text-[11px] font-medium transition-colors ${
                    settings.difficulty === opt.value
                      ? opt.value === 'nightmare'
                        ? 'border border-[#c94a38]/70 bg-[#2a0f0e] text-[#ffd8d1]'
                        : 'border border-[#d8bc84]/50 bg-[#261d14] text-[#f2ece0]'
                      : 'text-[#a29b8e] hover:text-[#ede6d8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Quality */}
          <div>
            <span className="block text-xs font-medium tracking-wide text-[#a29b8e]">
              Rendering Profile
            </span>
            <div className="mt-2 grid grid-cols-3 gap-1.5 border border-[#ede6d8]/10 bg-[#06080d] p-1">
              {qualityOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('graphicsQuality', opt.value)}
                  className={`cursor-pointer py-2 text-xs font-medium transition-colors ${
                    settings.graphicsQuality === opt.value
                      ? 'border border-[#d8bc84]/50 bg-[#261d14] text-[#f2ece0]'
                      : 'text-[#a29b8e] hover:text-[#ede6d8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time of Day */}
          <div>
            <span className="block text-xs font-medium tracking-wide text-[#a29b8e]">
              Time of Day
            </span>
            <div className="mt-2 grid grid-cols-5 gap-1 border border-[#ede6d8]/10 bg-[#06080d] p-1">
              {timeOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('timeCycleMode', opt.value)}
                  className={`cursor-pointer py-1.5 text-[11px] font-medium transition-colors ${
                    settings.timeCycleMode === opt.value
                      ? 'border border-[#d8bc84]/50 bg-[#261d14] text-[#f2ece0]'
                      : 'text-[#a29b8e] hover:text-[#ede6d8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Weather */}
          <div>
            <span className="block text-xs font-medium tracking-wide text-[#a29b8e]">
              Weather
            </span>
            <div className="mt-2 grid grid-cols-4 gap-1 border border-[#ede6d8]/10 bg-[#06080d] p-1">
              {weatherOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('weatherMode', opt.value)}
                  className={`cursor-pointer py-1.5 text-[11px] font-medium transition-colors ${
                    settings.weatherMode === opt.value
                      ? 'border border-[#d8bc84]/50 bg-[#261d14] text-[#f2ece0]'
                      : 'text-[#a29b8e] hover:text-[#ede6d8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Control Mode */}
          <div>
            <span className="block text-xs font-medium tracking-wide text-[#a29b8e]">
              Input Mode
            </span>
            <div className="mt-2 grid grid-cols-3 gap-1.5 border border-[#ede6d8]/10 bg-[#06080d] p-1">
              {controlOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('controlMode', opt.value)}
                  className={`cursor-pointer py-2 text-xs font-medium transition-colors ${
                    settings.controlMode === opt.value
                      ? 'border border-[#d8bc84]/50 bg-[#261d14] text-[#f2ece0]'
                      : 'text-[#a29b8e] hover:text-[#ede6d8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Volume & Mute */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="audio-volume-slider" className="font-medium text-[#a29b8e]">
                Ambient Volume
              </label>
              <span className="tabular-nums text-[#ede6d8]">
                {settings.muted ? 'Muted' : `${Math.round(settings.audioVolume * 100)}%`}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <input
                id="audio-volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audioVolume}
                onChange={(e) => update('audioVolume', parseFloat(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[#d8bc84]"
              />
              <button
                type="button"
                onClick={() => update('muted', !settings.muted)}
                className="shrink-0 cursor-pointer border border-[#ede6d8]/20 px-3 py-1.5 text-xs text-[#d6cfc2] hover:border-[#d8bc84]/50"
              >
                {settings.muted ? 'Unmute' : 'Mute'}
              </button>
            </div>
          </div>

          {/* Look Sensitivity */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="look-sens-slider" className="font-medium text-[#a29b8e]">
                Look Sensitivity
              </label>
              <span className="tabular-nums text-[#ede6d8]">
                {settings.lookSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              id="look-sens-slider"
              type="range"
              min={0.3}
              max={2.5}
              step={0.1}
              value={settings.lookSensitivity}
              onChange={(e) => update('lookSensitivity', parseFloat(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer accent-[#d8bc84]"
            />
          </div>

          {/* Third-Person Camera Distance */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="camera-dist-slider" className="font-medium text-[#a29b8e]">
                Camera Distance
              </label>
              <span className="tabular-nums text-[#ede6d8]">
                {settings.cameraDistance.toFixed(1)}m
              </span>
            </div>
            <input
              id="camera-dist-slider"
              type="range"
              min={2.4}
              max={5.2}
              step={0.2}
              value={settings.cameraDistance}
              onChange={(e) => update('cameraDistance', parseFloat(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer accent-[#d8bc84]"
            />
          </div>

          {/* Fog Density */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="fog-density-slider" className="font-medium text-[#a29b8e]">
                Night Fog Density
              </label>
              <span className="tabular-nums text-[#ede6d8]">
                {Math.round(((settings.fogDensity - 0.012) / (0.042 - 0.012)) * 100)}%
              </span>
            </div>
            <input
              id="fog-density-slider"
              type="range"
              min={0.012}
              max={0.042}
              step={0.002}
              value={settings.fogDensity}
              onChange={(e) => update('fogDensity', parseFloat(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer accent-[#d8bc84]"
            />
          </div>
        </div>

        <div className="mt-7 flex items-center justify-between border-t border-[#d8bc84]/15 pt-4">
          <button
            type="button"
            onClick={() => onChange(getDefaultSettings())}
            className="cursor-pointer text-xs font-medium text-[#a29b8e] underline-offset-4 hover:text-[#ede6d8] hover:underline"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-[#d8bc84]/60 bg-[#211910] px-5 py-2 text-xs font-semibold tracking-wider text-[#f5efe2] transition-colors hover:bg-[#2e2316]"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
