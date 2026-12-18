import { PROJECT_MANIFEST } from '../resources/projectManifest';

export type ScareEventKind =
  | 'distant_silhouette'
  | 'forest_rustle'
  | 'well_whisper'
  | 'window_shadow'
  | 'house_apparition'
  | 'temple_omen'
  | 'lake_ripple';

export interface ActiveScareEvent {
  kind: ScareEventKind;
  caption: string;
  spawnX: number;
  spawnZ: number;
  showSilhouette: boolean;
  durationSec: number;
}

interface ScareRule {
  kind: ScareEventKind;
  caption: string;
  anchorX: number;
  anchorZ: number;
  minDist: number;
  maxDist: number;
  cooldownSec: number;
  showSilhouette: boolean;
  undergroundOnly?: boolean;
}

const SCARE_RULES: readonly ScareRule[] = [
  {
    kind: 'distant_silhouette',
    caption: 'A pale figure drifts across the distant lantern light and vanishes.',
    anchorX: 0,
    anchorZ: 4,
    minDist: 10,
    maxDist: 38,
    cooldownSec: 42,
    showSilhouette: true,
  },
  {
    kind: 'forest_rustle',
    caption: 'Dry bamboo stalks snap sharply somewhere behind the grove.',
    anchorX: -32,
    anchorZ: 24,
    minDist: 0,
    maxDist: 26,
    cooldownSec: 36,
    showSilhouette: false,
  },
  {
    kind: 'well_whisper',
    caption: 'Cold whispers echo up from deep inside the stone well.',
    anchorX: PROJECT_MANIFEST.landmarks.well.x,
    anchorZ: PROJECT_MANIFEST.landmarks.well.z,
    minDist: 0,
    maxDist: 18,
    cooldownSec: 45,
    showSilhouette: false,
  },
  {
    kind: 'window_shadow',
    caption: 'A shadow darts past the wooden shutter of the stilt house.',
    anchorX: PROJECT_MANIFEST.landmarks.heroHouse.x,
    anchorZ: PROJECT_MANIFEST.landmarks.heroHouse.z,
    minDist: 4,
    maxDist: 22,
    cooldownSec: 40,
    showSilhouette: true,
  },
  {
    kind: 'house_apparition',
    caption: 'The floorboards creak inside the abandoned west house.',
    anchorX: PROJECT_MANIFEST.landmarks.westHouse.x,
    anchorZ: PROJECT_MANIFEST.landmarks.westHouse.z,
    minDist: 3,
    maxDist: 22,
    cooldownSec: 48,
    showSilhouette: true,
  },
  {
    kind: 'temple_omen',
    caption: 'A hollow bronze chime trembles through the ancient temple stones.',
    anchorX: PROJECT_MANIFEST.landmarks.templeRuins.x,
    anchorZ: PROJECT_MANIFEST.landmarks.templeRuins.z,
    minDist: 0,
    maxDist: 26,
    cooldownSec: 44,
    showSilhouette: false,
  },
  {
    kind: 'lake_ripple',
    caption: 'Pale ripples spread across the moonlit lotus lake with no wind.',
    anchorX: PROJECT_MANIFEST.landmarks.lake.x,
    anchorZ: PROJECT_MANIFEST.landmarks.lake.z,
    minDist: 0,
    maxDist: 26,
    cooldownSec: 44,
    showSilhouette: true,
  },
];

export class HorrorEventDirector {
  private globalCooldownTimer = 14; // keep initial 14s calm
  private readonly perRuleCooldowns = new Map<ScareEventKind, number>();
  private rngSeed = 1337;

  private nextRand(): number {
    this.rngSeed = (this.rngSeed * 1664525 + 1013904223) >>> 0;
    return this.rngSeed / 4294967296;
  }

  public reset(): void {
    this.globalCooldownTimer = 14;
    this.perRuleCooldowns.clear();
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerYaw: number,
    isUnderground: boolean,
    isChased: boolean,
  ): ActiveScareEvent | null {
    const safeDt = Math.min(Math.max(0, dt), 0.05);
    this.globalCooldownTimer = Math.max(0, this.globalCooldownTimer - safeDt);

    for (const [k, v] of this.perRuleCooldowns) {
      if (v > 0) this.perRuleCooldowns.set(k, Math.max(0, v - safeDt));
    }

    // Never fire background scare events during active chases or while cooldown active
    if (isUnderground || isChased || this.globalCooldownTimer > 0) {
      return null;
    }

    // Collect eligible rules near player
    for (let i = 0; i < SCARE_RULES.length; i++) {
      const rule = SCARE_RULES[i];
      if ((this.perRuleCooldowns.get(rule.kind) ?? 0) > 0) continue;

      const dist = Math.hypot(playerX - rule.anchorX, playerZ - rule.anchorZ);
      if (dist < rule.minDist || dist > rule.maxDist) continue;

      // Controlled randomness so events stay unpredictable without spamming
      if (this.nextRand() > 0.35) {
        this.globalCooldownTimer = 4.5;
        return null;
      }

      this.globalCooldownTimer = 20 + this.nextRand() * 14;
      this.perRuleCooldowns.set(rule.kind, rule.cooldownSec);

      // Place visual silhouette ahead of player gaze if showSilhouette
      const aheadDist = 17 + this.nextRand() * 6;
      const sideOffset = (this.nextRand() - 0.5) * 8;
      const fx = -Math.sin(playerYaw);
      const fz = -Math.cos(playerYaw);
      const rx = Math.cos(playerYaw);
      const rz = -Math.sin(playerYaw);

      return {
        kind: rule.kind,
        caption: rule.caption,
        spawnX: rule.showSilhouette ? playerX + fx * aheadDist + rx * sideOffset : rule.anchorX,
        spawnZ: rule.showSilhouette ? playerZ + fz * aheadDist + rz * sideOffset : rule.anchorZ,
        showSilhouette: rule.showSilhouette,
        durationSec: 3.4,
      };
    }

    return null;
  }
}
