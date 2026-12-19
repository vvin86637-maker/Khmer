import test from 'node:test';
import assert from 'node:assert/strict';
import { getDifficultyTuning, normalizeDifficulty } from './DifficultyConfig';
import { HorrorEventDirector } from './HorrorEventDirector';
import {
  applyBatteryUse,
  applyMedkitUse,
  createInitialInventory,
  createInitialPlayerPhysicsState,
  PLAYER_CONSTANTS,
  stepFlashlightBattery,
} from './playerState';
import {
  QUEST_CHAPTERS,
  QuestSystem,
  STORY_DOCUMENTS,
  WORLD_PICKUPS,
} from './QuestSystem';
import {
  clearSavedGame,
  getSavedGameSummary,
  hasSavedGame,
  loadGameFromStorage,
  sanitizeSaveGameData,
  saveGameToStorage,
  type SaveGameData,
} from './SaveManager';

test('nightmare difficulty scales harsher than hard and has zero calm regen', () => {
  assert.equal(normalizeDifficulty('nightmare'), 'nightmare');
  const hard = getDifficultyTuning('hard');
  const nightmare = getDifficultyTuning('nightmare');

  assert.ok(nightmare.speedMult > hard.speedMult);
  assert.ok(nightmare.damageMult > hard.damageMult);
  assert.ok(nightmare.detectionRangeMult > hard.detectionRangeMult);
  assert.ok(nightmare.batteryDrainMult > hard.batteryDrainMult);
  assert.equal(nightmare.calmRegenRate, 0);
});

test('flashlight battery drains to 0% and medkit/battery inventory items restore resources', () => {
  const state = createInitialPlayerPhysicsState(0, 0, 0);
  const inv = createInitialInventory();
  state.flashlightBattery = 0.03;

  const depleted = stepFlashlightBattery(state, true, 0.05, 1.38);
  assert.equal(depleted, true);
  assert.equal(state.flashlightBattery, 0);

  const batRes = applyBatteryUse(state, inv);
  assert.equal(batRes.used, true);
  assert.equal(batRes.restored, PLAYER_CONSTANTS.batteryRestoreAmount);
  assert.equal(state.flashlightBattery, PLAYER_CONSTANTS.batteryRestoreAmount);
  assert.equal(inv.batteries, 0);

  state.health = 45;
  const medRes = applyMedkitUse(state, inv);
  assert.equal(medRes.used, true);
  assert.equal(medRes.healed, PLAYER_CONSTANTS.medkitHealAmount);
  assert.equal(state.health, 85);
  assert.equal(inv.medkits, 0);
});

test('quest system progresses across 3 bilingual Khmer/English chapters and unlocks key-gated doors', () => {
  assert.equal(QUEST_CHAPTERS.length, 3);
  assert.equal(STORY_DOCUMENTS.length, 5);
  assert.ok(WORLD_PICKUPS.some((p) => p.kind === 'battery'));
  assert.ok(WORLD_PICKUPS.some((p) => p.kind === 'medkit'));
  assert.equal(WORLD_PICKUPS.filter((p) => p.kind === 'document').length, 5);
  assert.equal(WORLD_PICKUPS.filter((p) => p.kind === 'key').length, 2);

  const quest = new QuestSystem();
  assert.equal(quest.chapterIndex, 1);
  assert.ok(quest.getCurrentChapter().titleKm.length > 0);

  // Locked doors block without matching keys
  const lockedSchool = quest.tryUnlockDoor('school_storage_door', []);
  assert.equal(lockedSchool.unlocked, false);

  quest.recordMission('clue_stilt_house');
  const ch1Done = quest.recordMission('collect_school_key');
  assert.equal(ch1Done.newlyCompletedChapter?.chapterIndex, 1);
  assert.equal(quest.chapterIndex, 2);

  const openSchool = quest.tryUnlockDoor('school_storage_door', ['school_storage_key']);
  assert.equal(openSchool.unlocked, true);

  quest.recordMission('unlock_school_storage');
  const ch2Done = quest.recordMission('collect_temple_key');
  assert.equal(ch2Done.newlyCompletedChapter?.chapterIndex, 2);
  assert.equal(quest.chapterIndex, 3);

  const lockedUg = quest.tryUnlockDoor('underground_secret_door', ['school_storage_key']);
  assert.equal(lockedUg.unlocked, false);

  const openUg = quest.tryUnlockDoor('underground_secret_door', ['temple_relic_key']);
  assert.equal(openUg.unlocked, true);

  quest.recordMission('inspect_underground_crystal');
  const ch3Done = quest.recordMission('unlock_underground_door');
  assert.equal(ch3Done.storyJustCompleted, true);
  assert.equal(quest.storyCompleted, true);
});

test('SaveManager validates, persists, summarizes, and clears local save game data', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  assert.equal(hasSavedGame(mockStorage), false);

  const sample: SaveGameData = {
    version: 1,
    savedAtIso: '2026-12-19T08:00:00.000Z',
    difficulty: 'nightmare',
    zoneLabel: 'Abandoned Rural School',
    runElapsedSec: 214,
    player: {
      x: -46.1,
      y: 0.4,
      z: 12.2,
      yaw: 1.57,
      pitch: -0.1,
      floorY: 0.4,
      isUnderground: false,
      isCrouched: false,
      cameraMode: 'first_person',
      flashlightOn: true,
      health: 72,
      stamina: 88,
      flashlightBattery: 61,
    },
    inventory: {
      batteries: 2,
      medkits: 1,
      keys: ['school_storage_key'],
      documents: ['doc_village_journal', 'doc_pagoda_chronicle'],
    },
    collectedPickups: ['bat_hero_porch', 'key_school_storage'],
    discoveredClues: ['hero_house_letter'],
    unlockedDoors: ['school_storage_door'],
    completedMissions: ['clue_stilt_house', 'collect_school_key', 'unlock_school_storage'],
    chapterIndex: 2,
    storyCompleted: false,
  };

  assert.equal(saveGameToStorage(sample, mockStorage), true);
  assert.equal(hasSavedGame(mockStorage), true);

  const summary = getSavedGameSummary(mockStorage);
  assert.equal(summary?.difficulty, 'nightmare');
  assert.equal(summary?.chapterIndex, 2);
  assert.equal(summary?.zoneLabel, 'Abandoned Rural School');
  assert.equal(summary?.health, 72);

  const loaded = loadGameFromStorage(mockStorage);
  assert.deepEqual(loaded, sample);

  clearSavedGame(mockStorage);
  assert.equal(hasSavedGame(mockStorage), false);
  assert.equal(sanitizeSaveGameData({ version: 99 }), null);
});

test('HorrorEventDirector triggers bilingual supernatural events near village and respects chases', () => {
  const director = new HorrorEventDirector();

  // Never triggers while chased
  for (let i = 0; i < 400; i++) {
    const evt = director.update(0.05, 1.6, -5.0, 0, false, true);
    assert.equal(evt, null);
  }

  // Trigger at least one event with Khmer & English subtitles near hero stilt house
  let fired = null;
  for (let i = 0; i < 800; i++) {
    const evt = director.update(0.05, 1.6, -4.0, 0, false, false);
    if (evt) {
      fired = evt;
      break;
    }
  }
  assert.ok(fired !== null);
  assert.ok(fired.caption.length > 0);
  assert.ok(fired.captionKm.length > 0);
});
