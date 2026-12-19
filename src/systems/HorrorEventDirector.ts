import { PROJECT_MANIFEST } from '../resources/projectManifest';

export type ScareEventKind =
  | 'distant_silhouette'
  | 'forest_rustle'
  | 'well_whisper'
  | 'window_shadow'
  | 'house_apparition'
  | 'temple_omen'
  | 'lake_ripple'
  | 'sudden_door'
  | 'falling_object'
  | 'ghost_footsteps'
  | 'flicker_lights'
  | 'shadow_figure'
  | 'jump_scare';

export interface ActiveScareEvent {
  kind: ScareEventKind;
  caption: string;
  captionKm: string;
  spawnX: number;
  spawnZ: number;
  showSilhouette: boolean;
  durationSec: number;
  triggersDoorSlam?: boolean;
  triggersObjectFall?: boolean;
  triggersLightFlicker?: boolean;
  triggersJumpScare?: boolean;
}

interface ScareRule {
  kind: ScareEventKind;
  caption: string;
  captionKm: string;
  anchorX: number;
  anchorZ: number;
  minDist: number;
  maxDist: number;
  cooldownSec: number;
  showSilhouette: boolean;
  allowUnderground?: boolean;
  triggersDoorSlam?: boolean;
  triggersObjectFall?: boolean;
  triggersLightFlicker?: boolean;
  triggersJumpScare?: boolean;
}

const SCARE_RULES: readonly ScareRule[] = [
  {
    kind: 'sudden_door',
    caption: 'The stilt house wooden door slams shut and swings slowly back open!',
    captionKm: 'ទ្វារផ្ទះឈើបិទគ្រាំងដោយឯកឯង រួចបើកឡើងវិញយឺតៗ!',
    anchorX: PROJECT_MANIFEST.landmarks.heroHouse.x,
    anchorZ: PROJECT_MANIFEST.landmarks.heroHouse.z,
    minDist: 2,
    maxDist: 22,
    cooldownSec: 46,
    showSilhouette: false,
    triggersDoorSlam: true,
  },
  {
    kind: 'falling_object',
    caption: 'A clay water jar rattles and crashes to the earth outside!',
    captionKm: 'ពាងទឹកដីឥដ្ឋរង្គើហើយរលំធ្លាក់បែកសំឡេង!',
    anchorX: PROJECT_MANIFEST.landmarks.heroHouse.x,
    anchorZ: PROJECT_MANIFEST.landmarks.heroHouse.z,
    minDist: 1,
    maxDist: 20,
    cooldownSec: 52,
    showSilhouette: false,
    triggersObjectFall: true,
  },
  {
    kind: 'flicker_lights',
    caption: 'Every oil lantern in the village flickers violently as cold air rushes past.',
    captionKm: 'ចង្កៀងប្រេងជុំវិញភូមិភ្លឹបភ្លែតយ៉ាងខ្លាំង ខ្យល់ត្រជាក់បក់កាត់!',
    anchorX: 0,
    anchorZ: 0,
    minDist: 0,
    maxDist: 95,
    cooldownSec: 42,
    showSilhouette: false,
    allowUnderground: true,
    triggersLightFlicker: true,
  },
  {
    kind: 'ghost_footsteps',
    caption: 'Slow, wet footsteps pad softly right behind you... then stop.',
    captionKm: 'សំឡេងជើងដើរយឺតៗលាន់ឮនៅពីក្រោយខ្នងអ្នក... រួចស្ងាត់បាត់!',
    anchorX: 0,
    anchorZ: 0,
    minDist: 0,
    maxDist: 100,
    cooldownSec: 38,
    showSilhouette: false,
    allowUnderground: true,
  },
  {
    kind: 'shadow_figure',
    caption: 'A tall dark figure stands motionless down the path before dissolving into fog.',
    captionKm: 'ស្រមោលខ្មៅខ្ពស់ឈរស្ងៀមនៅចុងផ្លូវ មុននឹងរលាយបាត់ក្នុងអ័ព្ទ!',
    anchorX: 0,
    anchorZ: 0,
    minDist: 0,
    maxDist: 95,
    cooldownSec: 44,
    showSilhouette: true,
  },
  {
    kind: 'jump_scare',
    caption: 'Something lunges from the darkness just beside your shoulder!',
    captionKm: 'មានវិញ្ញាណស្ទុះចេញពីភាពងងឹតក្បែរស្មាអ្នក!',
    anchorX: 0,
    anchorZ: 0,
    minDist: 0,
    maxDist: 95,
    cooldownSec: 68,
    showSilhouette: true,
    allowUnderground: true,
    triggersLightFlicker: true,
    triggersJumpScare: true,
  },
  {
    kind: 'distant_silhouette',
    caption: 'A pale figure drifts across the distant lantern light and vanishes.',
    captionKm: 'ស្រមោលសមួយហោះឆ្លងកាត់ពន្លឺចង្កៀងនៅឆ្ងាយ រួចរលាយបាត់។',
    anchorX: 0,
    anchorZ: 4,
    minDist: 10,
    maxDist: 45,
    cooldownSec: 42,
    showSilhouette: true,
  },
  {
    kind: 'forest_rustle',
    caption: 'Dry bamboo stalks snap sharply somewhere behind the grove.',
    captionKm: 'ដើមឫស្សីស្ងួតបាក់ឮផាំងនៅក្នុងព្រៃងងឹត។',
    anchorX: -32,
    anchorZ: 24,
    minDist: 0,
    maxDist: 28,
    cooldownSec: 36,
    showSilhouette: false,
  },
  {
    kind: 'well_whisper',
    caption: 'Cold whispers echo up from deep inside the stone well.',
    captionKm: 'សំឡេងខ្សឹបត្រជាក់លាន់ចេញពីជម្រៅអណ្តូងទឹកបុរាណ។',
    anchorX: PROJECT_MANIFEST.landmarks.well.x,
    anchorZ: PROJECT_MANIFEST.landmarks.well.z,
    minDist: 0,
    maxDist: 20,
    cooldownSec: 45,
    showSilhouette: false,
  },
  {
    kind: 'window_shadow',
    caption: 'A shadow darts past the wooden shutter of the stilt house.',
    captionKm: 'ស្រមោលមួយហោះឆ្លងកាត់បង្អួចផ្ទះឈើបុរាណ។',
    anchorX: PROJECT_MANIFEST.landmarks.heroHouse.x,
    anchorZ: PROJECT_MANIFEST.landmarks.heroHouse.z,
    minDist: 4,
    maxDist: 24,
    cooldownSec: 40,
    showSilhouette: true,
  },
  {
    kind: 'house_apparition',
    caption: 'The floorboards creak inside the abandoned west house.',
    captionKm: 'ក្តារក្រាលផ្ទះឈើទ្រុឌទ្រោមខាងលិចលាន់សំឡេងដូចមានមនុស្សដើរ។',
    anchorX: PROJECT_MANIFEST.landmarks.westHouse.x,
    anchorZ: PROJECT_MANIFEST.landmarks.westHouse.z,
    minDist: 3,
    maxDist: 24,
    cooldownSec: 48,
    showSilhouette: true,
  },
  {
    kind: 'temple_omen',
    caption: 'A hollow bronze chime trembles through the ancient temple stones.',
    captionKm: 'សំឡេងគងសំរឹទ្ធលាន់រន្ទឺឆ្លងកាត់ប្រាសាទបុរាណ។',
    anchorX: PROJECT_MANIFEST.landmarks.templeRuins.x,
    anchorZ: PROJECT_MANIFEST.landmarks.templeRuins.z,
    minDist: 0,
    maxDist: 28,
    cooldownSec: 44,
    showSilhouette: false,
  },
  {
    kind: 'lake_ripple',
    caption: 'Pale ripples spread across the moonlit lotus lake with no wind.',
    captionKm: 'រលកទឹករីកសាយលើបឹងឈូកក្រោមពន្លឺចន្ទ ទោះគ្មានខ្យល់បក់។',
    anchorX: PROJECT_MANIFEST.landmarks.lake.x,
    anchorZ: PROJECT_MANIFEST.landmarks.lake.z,
    minDist: 0,
    maxDist: 28,
    cooldownSec: 44,
    showSilhouette: true,
  },
];

export class HorrorEventDirector {
  private globalCooldownTimer = 11;
  private readonly perRuleCooldowns = new Map<ScareEventKind, number>();
  private readonly candidatesBuf: ScareRule[] = [];
  private rngSeed = 1337;

  private nextRand(): number {
    this.rngSeed = (this.rngSeed * 1664525 + 1013904223) >>> 0;
    return this.rngSeed / 4294967296;
  }

  public reset(): void {
    this.globalCooldownTimer = 11;
    this.perRuleCooldowns.clear();
    this.candidatesBuf.length = 0;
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

    if (isUnderground || isChased || this.globalCooldownTimer > 0) {
      return null;
    }

    const candidates = this.candidatesBuf;
    candidates.length = 0;
    for (let i = 0; i < SCARE_RULES.length; i++) {
      const rule = SCARE_RULES[i];
      if ((this.perRuleCooldowns.get(rule.kind) ?? 0) > 0) continue;

      const dist = Math.hypot(playerX - rule.anchorX, playerZ - rule.anchorZ);
      if (dist < rule.minDist || dist > rule.maxDist) continue;
      candidates.push(rule);
    }

    if (candidates.length === 0) return null;

    if (this.nextRand() > 0.42) {
      this.globalCooldownTimer = 4.2;
      return null;
    }

    const chosen = candidates[Math.floor(this.nextRand() * candidates.length) % candidates.length];
    this.globalCooldownTimer = 18 + this.nextRand() * 14;
    this.perRuleCooldowns.set(chosen.kind, chosen.cooldownSec);

    const aheadDist = chosen.triggersJumpScare ? 4.2 : 16 + this.nextRand() * 6;
    const sideOffset = chosen.triggersJumpScare ? (this.nextRand() - 0.5) * 1.4 : (this.nextRand() - 0.5) * 7;
    const fx = -Math.sin(playerYaw);
    const fz = -Math.cos(playerYaw);
    const rx = Math.cos(playerYaw);
    const rz = -Math.sin(playerYaw);

    return {
      kind: chosen.kind,
      caption: chosen.caption,
      captionKm: chosen.captionKm,
      spawnX: chosen.showSilhouette ? playerX + fx * aheadDist + rx * sideOffset : chosen.anchorX,
      spawnZ: chosen.showSilhouette ? playerZ + fz * aheadDist + rz * sideOffset : chosen.anchorZ,
      showSilhouette: chosen.showSilhouette,
      durationSec: chosen.triggersJumpScare ? 1.35 : 3.4,
      triggersDoorSlam: chosen.triggersDoorSlam,
      triggersObjectFall: chosen.triggersObjectFall,
      triggersLightFlicker: chosen.triggersLightFlicker,
      triggersJumpScare: chosen.triggersJumpScare,
    };
  }
}
