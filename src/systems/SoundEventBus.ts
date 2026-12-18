export type SoundEventType =
  | 'walk'
  | 'run'
  | 'crouch_step'
  | 'jump'
  | 'land'
  | 'interact'
  | 'door'
  | 'item'
  | 'flashlight';

export interface SoundEvent {
  type: SoundEventType;
  x: number;
  y: number;
  z: number;
  radius: number;
  intensity: number; // 0..1.5
  isUnderground: boolean;
  timeSec: number;
}

const SOUND_RADIUS_DEFAULTS: Record<SoundEventType, { radius: number; intensity: number; minGapSec: number }> = {
  crouch_step: { radius: 3.2, intensity: 0.25, minGapSec: 0.25 },
  walk: { radius: 8.5, intensity: 0.55, minGapSec: 0.2 },
  run: { radius: 17.5, intensity: 1.0, minGapSec: 0.18 },
  jump: { radius: 10.5, intensity: 0.7, minGapSec: 0.25 },
  land: { radius: 15.5, intensity: 0.95, minGapSec: 0.25 },
  interact: { radius: 13.0, intensity: 0.8, minGapSec: 0.35 },
  door: { radius: 15.0, intensity: 0.9, minGapSec: 0.35 },
  item: { radius: 13.5, intensity: 0.85, minGapSec: 0.3 },
  flashlight: { radius: 9.5, intensity: 0.6, minGapSec: 0.3 },
};

const MAX_RECENT_SOUNDS = 12;

export class SoundEventBus {
  private readonly events: SoundEvent[] = [];
  private readonly lastEmitTime = new Map<SoundEventType, number>();

  public emit(
    type: SoundEventType,
    x: number,
    y: number,
    z: number,
    isUnderground: boolean,
    timeSec: number,
    radiusOverride?: number,
  ): SoundEvent | null {
    const cfg = SOUND_RADIUS_DEFAULTS[type];
    const prev = this.lastEmitTime.get(type) ?? -999;
    if (timeSec - prev < cfg.minGapSec) {
      return null;
    }
    this.lastEmitTime.set(type, timeSec);

    const evt: SoundEvent = {
      type,
      x,
      y,
      z,
      radius: radiusOverride ?? cfg.radius,
      intensity: cfg.intensity,
      isUnderground,
      timeSec,
    };

    if (this.events.length >= MAX_RECENT_SOUNDS) {
      this.events.shift();
    }
    this.events.push(evt);
    return evt;
  }

  /**
   * Returns the strongest active sound heard by a listener at (lx, lz) within maxAgeSec.
   */
  public findLoudestHeardEvent(
    lx: number,
    lz: number,
    listenerUnderground: boolean,
    hearingMult: number,
    nowSec: number,
    maxAgeSec = 2.5,
  ): SoundEvent | null {
    let best: SoundEvent | null = null;
    let bestScore = 0;

    for (let i = this.events.length - 1; i >= 0; i--) {
      const evt = this.events[i];
      const age = nowSec - evt.timeSec;
      if (age < 0 || age > maxAgeSec) continue;

      const dist = Math.hypot(evt.x - lx, evt.z - lz);
      // Sounds between surface and underground attenuate heavily unless right by portal
      const layerPenalty = evt.isUnderground === listenerUnderground ? 1 : 0.35;
      const effectiveRadius = evt.radius * hearingMult * layerPenalty;
      if (dist > effectiveRadius) continue;

      const score = evt.intensity * (1 - dist / Math.max(0.5, effectiveRadius));
      if (score > bestScore) {
        bestScore = score;
        best = evt;
      }
    }

    return best;
  }

  public clear(): void {
    this.events.length = 0;
    this.lastEmitTime.clear();
  }
}
