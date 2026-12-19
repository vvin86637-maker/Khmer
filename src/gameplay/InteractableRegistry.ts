import { PROJECT_MANIFEST } from '../resources/projectManifest';
import { getPathCenterX } from '../systems/terrainMath';

export interface WorldInteractable {
  id: string;
  label: string;
  inspectNote: string;
  x: number;
  z: number;
  radius: number;
  underground: boolean;
}

const WORLD_INTERACTABLES: readonly WorldInteractable[] = [
  {
    id: 'spirit_shrine',
    label: 'Examine Spirit Shrine',
    inspectNote:
      'Fresh ash and dried lotus petals sit beside the incense bowl—someone lit it earlier tonight.',
    x: getPathCenterX(11.5) + 2.85,
    z: 11.5,
    radius: 2.8,
    underground: false,
  },
  {
    id: 'hero_house_letter',
    label: 'Read Torn Letter',
    inspectNote:
      '"Do not cross the east bridge after midnight. Lock the doors before the pagoda bell rings."',
    x: PROJECT_MANIFEST.landmarks.heroHouse.x + 1.3,
    z: PROJECT_MANIFEST.landmarks.heroHouse.z - 2.33,
    radius: 2.6,
    underground: false,
  },
  {
    id: 'west_house_belongings',
    label: 'Inspect Abandoned House',
    inspectNote:
      'Toppled wooden stools and scattered family papers—whoever lived here left in sudden panic.',
    x: PROJECT_MANIFEST.landmarks.westHouse.x,
    z: PROJECT_MANIFEST.landmarks.westHouse.z + 1.2,
    radius: 3.1,
    underground: false,
  },
  {
    id: 'east_house_door',
    label: 'Check Boarded Homestead',
    inspectNote:
      'Heavy teak planks nail the doorway shut from the outside. Faint claw marks score the wood.',
    x: PROJECT_MANIFEST.landmarks.eastHouse.x - 1.5,
    z: PROJECT_MANIFEST.landmarks.eastHouse.z + 2.2,
    radius: 3.1,
    underground: false,
  },
  {
    id: 'weaver_loom_note',
    label: "Inspect Weaver's Loom",
    inspectNote:
      'Half-woven crimson silk hangs torn across the loom frame alongside an overturned rice basket.',
    x: PROJECT_MANIFEST.landmarks.weaverHouse.x,
    z: PROJECT_MANIFEST.landmarks.weaverHouse.z - 0.8,
    radius: 2.9,
    underground: false,
  },
  {
    id: 'pagoda_bell',
    label: 'Inspect Pagoda Bell',
    inspectNote:
      'Ancient bronze cast with faded Khmer script. Cold wind hums softly inside its hollow rim.',
    x: PROJECT_MANIFEST.landmarks.pagoda.x + 4.0,
    z: PROJECT_MANIFEST.landmarks.pagoda.z - 3.6,
    radius: 3.4,
    underground: false,
  },
  {
    id: 'school_chalkboard',
    label: 'Read Classroom Chalkboard',
    inspectNote:
      'Chalk warnings list villagers missing since the flood. A single date is circled three times.',
    x: PROJECT_MANIFEST.landmarks.school.x - 1.6,
    z: PROJECT_MANIFEST.landmarks.school.z - 3.2,
    radius: 3.5,
    underground: false,
  },
  {
    id: 'school_storage_door',
    label: 'Unlock School Storage Door',
    inspectNote:
      'A heavy padlock seals the south storage room. Brass marks frame the keyhole.',
    x: PROJECT_MANIFEST.landmarks.school.x + 2.2,
    z: PROJECT_MANIFEST.landmarks.school.z + 5.2,
    radius: 2.6,
    underground: false,
  },
  {
    id: 'hospital_ward_log',
    label: 'Check Evacuation Log',
    inspectNote:
      'Rusted beds sit empty beneath flickering lights. The final ledger entry ends mid-sentence during a storm.',
    x: PROJECT_MANIFEST.landmarks.hospital.x,
    z: PROJECT_MANIFEST.landmarks.hospital.z + 0.5,
    radius: 3.4,
    underground: false,
  },
  {
    id: 'mysterious_well',
    label: 'Peer Into Village Well',
    inspectNote:
      'Pale turquoise light shimmers deep beneath the stone rim, untouched by the moonlight above.',
    x: PROJECT_MANIFEST.landmarks.well.x,
    z: PROJECT_MANIFEST.landmarks.well.z,
    radius: 3.1,
    underground: false,
  },
  {
    id: 'ancient_temple_sanctum',
    label: 'Examine Temple Sanctum',
    inspectNote:
      'Moss-covered sandstone reliefs depict an underground seal hidden beneath the northern steps.',
    x: PROJECT_MANIFEST.landmarks.templeRuins.x,
    z: PROJECT_MANIFEST.landmarks.templeRuins.z + 2.2,
    radius: 3.6,
    underground: false,
  },
  {
    id: 'jungle_temple_altar',
    label: 'Examine Prasat Prei Shrine',
    inspectNote:
      'Strangler roots split the jungle sanctum. Offerings of carved stone mark an old forest guardian pact.',
    x: PROJECT_MANIFEST.landmarks.jungleTemple.x - 1.4,
    z: PROJECT_MANIFEST.landmarks.jungleTemple.z,
    radius: 3.6,
    underground: false,
  },
  {
    id: 'secret_hollow_shrine',
    label: 'Inspect Spirit Hollow Altar',
    inspectNote:
      'Ancient sema boundary stones circle a glowing forest orb untouched by villagers for generations.',
    x: PROJECT_MANIFEST.landmarks.secretHollow.x,
    z: PROJECT_MANIFEST.landmarks.secretHollow.z,
    radius: 3.4,
    underground: false,
  },
  {
    id: 'underground_naga_altar',
    label: 'Examine Naga Vault Relic',
    inspectNote:
      'Hidden deep beneath the bamboo gorge, a smugglers tunnel links this forgotten Naga chamber to the main cave.',
    x: -45.0,
    z: -24.5,
    radius: 3.2,
    underground: true,
  },
  {
    id: 'underground_crystal_pedestal',
    label: 'Inspect Crystal Pedestal',
    inspectNote:
      'A humming teal relic resonates with the sandstone walls—part of an unfinished sealing ritual.',
    x: -2.5,
    z: -51.0,
    radius: 3.0,
    underground: true,
  },
  {
    id: 'underground_secret_door',
    label: 'Examine Sealed Stone Door',
    inspectNote:
      'Carved guardian reliefs bar the eastern chamber. The stone seam trembles when the crystal hums.',
    x: 5.5,
    z: -51.0,
    radius: 2.8,
    underground: true,
  },
];

export function findNearestInteractable(
  x: number,
  z: number,
  isUnderground: boolean,
): WorldInteractable | null {
  let best: WorldInteractable | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < WORLD_INTERACTABLES.length; i++) {
    const item = WORLD_INTERACTABLES[i];
    if (item.underground !== isUnderground) continue;
    const dx = x - item.x;
    const dz = z - item.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= item.radius * item.radius && distSq < bestDistSq) {
      bestDistSq = distSq;
      best = item;
    }
  }

  return best;
}
