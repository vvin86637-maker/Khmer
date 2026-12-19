import { getTerrainHeightAt } from './terrainMath';
import { PROJECT_MANIFEST } from '../resources/projectManifest';

export type PickupKind = 'battery' | 'medkit' | 'key' | 'document';

export interface WorldPickupDef {
  id: string;
  kind: PickupKind;
  label: string;
  labelKm: string;
  x: number;
  z: number;
  yOffset: number;
  underground: boolean;
  keyId?: string;
  documentId?: string;
  inspectNote?: string;
  inspectNoteKm?: string;
}

export interface KhmerDialogueLine {
  speaker: string;
  speakerKm: string;
  textEn: string;
  textKm: string;
  durationSec: number;
}

export interface StoryDocumentDef {
  id: string;
  titleEn: string;
  titleKm: string;
  contentEn: string;
  contentKm: string;
}

export interface QuestChapterDef {
  chapterIndex: number;
  titleEn: string;
  titleKm: string;
  objectiveEn: string;
  objectiveKm: string;
  requiredMissionIds: string[];
  rewardTextEn: string;
  rewardTextKm: string;
  rewardHp: number;
  rewardBattery: number;
}

export const STORY_DOCUMENTS: readonly StoryDocumentDef[] = [
  {
    id: 'doc_village_journal',
    titleEn: "Elder Sokha's Torn Diary",
    titleKm: 'កំណត់ហេតុរហែករបស់តាសុខា',
    contentEn:
      'The monks hid the School Storage Key beside the Pagoda bell before the flood took the south road.',
    contentKm:
      'ព្រះសង្ឃបានលាក់កូនសោឃ្លាំងសាលានៅក្បែរជួងវត្ត មុនពេលទឹកជំនន់បិទផ្លូវខាងត្បូង។',
  },
  {
    id: 'doc_pagoda_chronicle',
    titleEn: 'Wat Palm-Leaf Chronicle',
    titleKm: 'សាស្ត្រាស្លឹករឹតវត្តអារាម',
    contentEn:
      'Five restless spirits awake whenever the underground seal cracks beneath the ancient prasat.',
    contentKm:
      'វិញ្ញាណទាំងប្រាំនឹងភ្ញាក់ឡើង រាល់ពេលត្រាបុរាណនៅក្រោមប្រាសាទត្រូវប្រេះបែក។',
  },
  {
    id: 'doc_school_roster',
    titleEn: 'Abandoned School Attendance Ledger',
    titleKm: 'បញ្ជីវត្តមានសាលារៀនចាស់',
    contentEn:
      'The final teacher locked the relic chest in the south storage room and never returned from the well.',
    contentKm:
      'គ្រូបង្រៀនចុងក្រោយបានចាក់សោហិបវត្ថុបុរាណក្នុងបន្ទប់ឃ្លាំងខាងត្បូង រួចបាត់ខ្លួននៅក្បែរអណ្តូង។',
  },
  {
    id: 'doc_well_prophecy',
    titleEn: 'Scribe Note by the Well',
    titleKm: 'សំបុត្រព្រមានក្បែរអណ្តូងទឹក',
    contentEn:
      'Beneath the rocky cave mouth lies the stone corridor leading under the northern Khmer temple.',
    contentKm:
      'នៅក្រោមមាត់ល្អាងថ្ម មានផ្លូវរូងបុរាណតភ្ជាប់ទៅក្រោមប្រាសាទខាងជើង។',
  },
  {
    id: 'doc_temple_seal',
    titleEn: 'Sanctum Sealing Inscription',
    titleKm: 'សិលាចារឹកបិទត្រាប្រាសាទ',
    contentEn:
      'Carry the Temple Relic Key down to the underground altar door to restore peace to the village.',
    contentKm:
      'យកកូនសោវត្ថុបុរាណប្រាសាទចុះទៅបើកទ្វារថ្មក្រោមដី ដើម្បីនាំភាពស្ងប់ស្ងាត់មកភូមិវិញ។',
  },
];

export const QUEST_CHAPTERS: readonly QuestChapterDef[] = [
  {
    chapterIndex: 1,
    titleEn: 'Chapter I · Voices of the Village',
    titleKm: 'ជំពូកទី១ · សំឡេងហៅក្នុងភូមិ',
    objectiveEn: 'Inspect the Stilt House clues & find the School Key near the Pagoda',
    objectiveKm: 'ស្វែងរកតម្រុយក្នុងផ្ទះឈើ និងយកកូនសោសាលានៅវត្ត',
    requiredMissionIds: ['clue_stilt_house', 'collect_school_key'],
    rewardTextEn: 'Chapter I Clear · +20 HP & +25% Lantern Charge',
    rewardTextKm: 'បញ្ចប់ជំពូកទី១ · +20 ឈាម និង +25% ថ្មពិល',
    rewardHp: 20,
    rewardBattery: 25,
  },
  {
    chapterIndex: 2,
    titleEn: 'Chapter II · Secrets of the School',
    titleKm: 'ជំពូកទី២ · អាថ៌កំបាំងសាលាចាស់',
    objectiveEn: 'Unlock the School Storage Room & recover the Temple Relic Key',
    objectiveKm: 'បើកបន្ទប់ឃ្លាំងសាលារៀន និងយកកូនសោប្រាសាទបុរាណ',
    requiredMissionIds: ['unlock_school_storage', 'collect_temple_key'],
    rewardTextEn: 'Chapter II Clear · +25 HP, +35% Lantern & Stamina Refilled',
    rewardTextKm: 'បញ្ចប់ជំពូកទី២ · +25 ឈាម +35% ថ្មពិល និងកម្លាំងពេញ',
    rewardHp: 25,
    rewardBattery: 35,
  },
  {
    chapterIndex: 3,
    titleEn: 'Chapter III · The Underground Seal',
    titleKm: 'ជំពូកទី៣ · ត្រាបុរាណក្រោមដី',
    objectiveEn: 'Enter the Underground Chamber & unlock the Sealed Stone Door',
    objectiveKm: 'ចុះទៅល្អាងក្រោមដី ហើយបើកទ្វារថ្មអាថ៌កំបាំង',
    requiredMissionIds: ['inspect_underground_crystal', 'unlock_underground_door'],
    rewardTextEn: 'The Village Seal Is Restored! Free Exploration Unlocked',
    rewardTextKm: 'ត្រាភូមិត្រូវបានស្ដារឡើងវិញ! អាថ៌កំបាំងត្រូវបានដោះស្រាយ',
    rewardHp: 100,
    rewardBattery: 100,
  },
];

export const WORLD_PICKUPS: readonly WorldPickupDef[] = [
  // Batteries (6 scattered safely across landmarks & cave)
  {
    id: 'bat_hero_porch',
    kind: 'battery',
    label: 'Lantern Battery',
    labelKm: 'ថ្មពិល',
    x: PROJECT_MANIFEST.landmarks.heroHouse.x + 1.8,
    z: PROJECT_MANIFEST.landmarks.heroHouse.z + 2.4,
    yOffset: 1.82,
    underground: false,
  },
  {
    id: 'bat_marketplace',
    kind: 'battery',
    label: 'Lantern Battery',
    labelKm: 'ថ្មពិល',
    x: 12.2,
    z: 23.0,
    yOffset: 0.14,
    underground: false,
  },
  {
    id: 'bat_pagoda_hall',
    kind: 'battery',
    label: 'Lantern Battery',
    labelKm: 'ថ្មពិល',
    x: PROJECT_MANIFEST.landmarks.pagoda.x + 2.0,
    z: PROJECT_MANIFEST.landmarks.pagoda.z + 2.0,
    yOffset: 0.85,
    underground: false,
  },
  {
    id: 'bat_school_veranda',
    kind: 'battery',
    label: 'Lantern Battery',
    labelKm: 'ថ្មពិល',
    x: PROJECT_MANIFEST.landmarks.school.x + 2.5,
    z: PROJECT_MANIFEST.landmarks.school.z - 1.0,
    yOffset: 0.44,
    underground: false,
  },
  {
    id: 'bat_cave_corridor',
    kind: 'battery',
    label: 'Lantern Battery',
    labelKm: 'ថ្មពិល',
    x: -26.0,
    z: 8.0,
    yOffset: 0.16,
    underground: true,
  },
  {
    id: 'bat_temple_courtyard',
    kind: 'battery',
    label: 'Lantern Battery',
    labelKm: 'ថ្មពិល',
    x: PROJECT_MANIFEST.landmarks.templeRuins.x + 5.0,
    z: PROJECT_MANIFEST.landmarks.templeRuins.z + 8.0,
    yOffset: 0.16,
    underground: false,
  },

  // Medical Supplies (5 scattered safely)
  {
    id: 'med_west_house',
    kind: 'medkit',
    label: 'Herbal Medical Kit',
    labelKm: 'ប្រអប់ថ្នាំសង្គ្រោះ',
    x: PROJECT_MANIFEST.landmarks.westHouse.x + 1.2,
    z: PROJECT_MANIFEST.landmarks.westHouse.z + 1.2,
    yOffset: 0.9,
    underground: false,
  },
  {
    id: 'med_pagoda_courtyard',
    kind: 'medkit',
    label: 'Herbal Medical Kit',
    labelKm: 'ប្រអប់ថ្នាំសង្គ្រោះ',
    x: PROJECT_MANIFEST.landmarks.pagoda.x + 5.2,
    z: PROJECT_MANIFEST.landmarks.pagoda.z + 5.5,
    yOffset: 0.14,
    underground: false,
  },
  {
    id: 'med_school_storage',
    kind: 'medkit',
    label: 'Herbal Medical Kit',
    labelKm: 'ប្រអប់ថ្នាំសង្គ្រោះ',
    x: PROJECT_MANIFEST.landmarks.school.x - 1.0,
    z: PROJECT_MANIFEST.landmarks.school.z + 6.4,
    yOffset: 0.44,
    underground: false,
  },
  {
    id: 'med_well_side',
    kind: 'medkit',
    label: 'Herbal Medical Kit',
    labelKm: 'ប្រអប់ថ្នាំសង្គ្រោះ',
    x: PROJECT_MANIFEST.landmarks.well.x + 2.4,
    z: PROJECT_MANIFEST.landmarks.well.z - 1.0,
    yOffset: 0.14,
    underground: false,
  },
  {
    id: 'med_cave_storage',
    kind: 'medkit',
    label: 'Herbal Medical Kit',
    labelKm: 'ប្រអប់ថ្នាំសង្គ្រោះ',
    x: -16.5,
    z: -24.5,
    yOffset: 0.16,
    underground: true,
  },

  // Keys (2 progression keys)
  {
    id: 'key_school_storage',
    kind: 'key',
    keyId: 'school_storage_key',
    label: 'School Storage Key',
    labelKm: 'កូនសោបន្ទប់ឃ្លាំងសាលា',
    x: PROJECT_MANIFEST.landmarks.pagoda.x + 3.2,
    z: PROJECT_MANIFEST.landmarks.pagoda.z - 2.2,
    yOffset: 0.85,
    underground: false,
    inspectNote: 'Brass key tagged "SALA — South Storage". Needed for the locked room at the Abandoned School.',
    inspectNoteKm: 'កូនសោស្ពាន់សម្រាប់បើកបន្ទប់ឃ្លាំងខាងត្បូងនៅសាលារៀនចាស់។',
  },
  {
    id: 'key_temple_relic',
    kind: 'key',
    keyId: 'temple_relic_key',
    label: 'Temple Relic Key',
    labelKm: 'កូនសោវត្ថុបុរាណប្រាសាទ',
    x: PROJECT_MANIFEST.landmarks.school.x - 1.8,
    z: PROJECT_MANIFEST.landmarks.school.z + 5.6,
    yOffset: 0.46,
    underground: false,
    inspectNote: 'Carved bronze relic key. Opens the Sealed Stone Door inside the Underground Puzzle Chamber.',
    inspectNoteKm: 'កូនសោប្រាសាទបុរាណ សម្រាប់បើកទ្វារថ្មនៅល្អាងក្រោមដី។',
  },

  // Hidden Documents (5 collectible lore scrolls)
  {
    id: 'doc_village_journal',
    kind: 'document',
    documentId: 'doc_village_journal',
    label: STORY_DOCUMENTS[0].titleEn,
    labelKm: STORY_DOCUMENTS[0].titleKm,
    x: PROJECT_MANIFEST.landmarks.heroHouse.x - 0.8,
    z: PROJECT_MANIFEST.landmarks.heroHouse.z - 1.2,
    yOffset: 1.84,
    underground: false,
  },
  {
    id: 'doc_pagoda_chronicle',
    kind: 'document',
    documentId: 'doc_pagoda_chronicle',
    label: STORY_DOCUMENTS[1].titleEn,
    labelKm: STORY_DOCUMENTS[1].titleKm,
    x: PROJECT_MANIFEST.landmarks.pagoda.x - 1.5,
    z: PROJECT_MANIFEST.landmarks.pagoda.z - 1.5,
    yOffset: 0.85,
    underground: false,
  },
  {
    id: 'doc_school_roster',
    kind: 'document',
    documentId: 'doc_school_roster',
    label: STORY_DOCUMENTS[2].titleEn,
    labelKm: STORY_DOCUMENTS[2].titleKm,
    x: PROJECT_MANIFEST.landmarks.school.x - 0.5,
    z: PROJECT_MANIFEST.landmarks.school.z - 4.2,
    yOffset: 0.44,
    underground: false,
  },
  {
    id: 'doc_well_prophecy',
    kind: 'document',
    documentId: 'doc_well_prophecy',
    label: STORY_DOCUMENTS[3].titleEn,
    labelKm: STORY_DOCUMENTS[3].titleKm,
    x: PROJECT_MANIFEST.landmarks.well.x - 2.3,
    z: PROJECT_MANIFEST.landmarks.well.z + 1.8,
    yOffset: 0.14,
    underground: false,
  },
  {
    id: 'doc_temple_seal',
    kind: 'document',
    documentId: 'doc_temple_seal',
    label: STORY_DOCUMENTS[4].titleEn,
    labelKm: STORY_DOCUMENTS[4].titleKm,
    x: PROJECT_MANIFEST.landmarks.templeRuins.x + 0.5,
    z: PROJECT_MANIFEST.landmarks.templeRuins.z - 1.5,
    yOffset: 1.05,
    underground: false,
  },
];

export function getPickupWorldY(def: WorldPickupDef): number {
  const base = def.underground ? -4.2 : getTerrainHeightAt(def.x, def.z);
  return base + def.yOffset;
}

export class QuestSystem {
  public chapterIndex = 1;
  public storyCompleted = false;
  public readonly completedMissions = new Set<string>();
  public readonly unlockedDoors = new Set<string>();

  public reset(): void {
    this.chapterIndex = 1;
    this.storyCompleted = false;
    this.completedMissions.clear();
    this.unlockedDoors.clear();
  }

  public restoreState(
    chapterIndex: number,
    storyCompleted: boolean,
    completedMissions: readonly string[],
    unlockedDoors: readonly string[],
  ): void {
    this.chapterIndex = Math.max(1, Math.min(QUEST_CHAPTERS.length, chapterIndex));
    this.storyCompleted = storyCompleted;
    this.completedMissions.clear();
    for (const id of completedMissions) this.completedMissions.add(id);
    this.unlockedDoors.clear();
    for (const id of unlockedDoors) this.unlockedDoors.add(id);
    this.evaluateChapterAdvance();
  }

  public getCurrentChapter(): QuestChapterDef {
    const idx = Math.max(0, Math.min(QUEST_CHAPTERS.length - 1, this.chapterIndex - 1));
    return QUEST_CHAPTERS[idx];
  }

  public recordMission(missionId: string): {
    newlyCompletedChapter: QuestChapterDef | null;
    storyJustCompleted: boolean;
  } {
    this.completedMissions.add(missionId);
    return this.evaluateChapterAdvance();
  }

  public evaluateChapterAdvance(): {
    newlyCompletedChapter: QuestChapterDef | null;
    storyJustCompleted: boolean;
  } {
    let newlyCompletedChapter: QuestChapterDef | null = null;
    let storyJustCompleted = false;

    while (!this.storyCompleted) {
      const current = this.getCurrentChapter();
      const allDone = current.requiredMissionIds.every((id) => this.completedMissions.has(id));
      if (!allDone) break;

      newlyCompletedChapter = current;
      if (this.chapterIndex < QUEST_CHAPTERS.length) {
        this.chapterIndex += 1;
      } else {
        this.storyCompleted = true;
        storyJustCompleted = true;
      }
    }

    return { newlyCompletedChapter, storyJustCompleted };
  }

  public tryUnlockDoor(
    doorId: 'school_storage_door' | 'underground_secret_door',
    heldKeys: readonly string[],
  ): {
    unlocked: boolean;
    alreadyOpen: boolean;
    requiredKeyName: string;
    requiredKeyNameKm: string;
  } {
    if (this.unlockedDoors.has(doorId)) {
      return {
        unlocked: true,
        alreadyOpen: true,
        requiredKeyName: '',
        requiredKeyNameKm: '',
      };
    }

    if (doorId === 'school_storage_door') {
      if (heldKeys.includes('school_storage_key')) {
        this.unlockedDoors.add(doorId);
        return { unlocked: true, alreadyOpen: false, requiredKeyName: '', requiredKeyNameKm: '' };
      }
      return {
        unlocked: false,
        alreadyOpen: false,
        requiredKeyName: 'School Storage Key (near Pagoda Bell)',
        requiredKeyNameKm: 'កូនសោបន្ទប់ឃ្លាំងសាលា (នៅក្បែរជួងវត្ត)',
      };
    }

    if (heldKeys.includes('temple_relic_key')) {
      this.unlockedDoors.add(doorId);
      return { unlocked: true, alreadyOpen: false, requiredKeyName: '', requiredKeyNameKm: '' };
    }
    return {
      unlocked: false,
      alreadyOpen: false,
      requiredKeyName: 'Temple Relic Key (locked inside Abandoned School)',
      requiredKeyNameKm: 'កូនសោវត្ថុបុរាណប្រាសាទ (ក្នុងបន្ទប់ឃ្លាំងសាលា)',
    };
  }
}
