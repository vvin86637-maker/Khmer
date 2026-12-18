import * as THREE from 'three';
import type { GraphicsQuality } from '../android/androidConfig';
import { createFoliageAndTrees, type FoliageHandle } from '../environments/FoliageAndTrees';
import {
  createKhmerCountrysideTerrain,
  type CountrysideTerrainHandle,
} from '../environments/KhmerCountrysideTerrain';
import { createNightSkyAndFog, type NightEnvironmentRig } from '../environments/NightSkyAndFog';
import {
  createRiversAndRiceFields,
  type RiversAndRiceFieldsHandle,
} from '../environments/RiversAndRiceFields';
import { createVillagePathway, type VillagePathwayHandle } from '../environments/VillagePathway';
import { CollisionWorld } from '../gameplay/CollisionWorld';
import { createKhmerMaterialLibrary, type KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { createAbandonedSchool, type AbandonedSchoolHandle } from '../models/AbandonedSchool';
import { createAncientKhmerTemple, type AncientTempleHandle } from '../models/AncientKhmerTemple';
import { createBuddhistPagoda, type BuddhistPagodaHandle } from '../models/BuddhistPagoda';
import { createCemeteryAndWell, type CemeteryAndWellHandle } from '../models/CemeteryAndWell';
import {
  createEnvironmentalStorytelling,
  type EnvironmentalStorytellingHandle,
} from '../models/EnvironmentalStorytelling';
import { createKhmerStiltHouse, type KhmerHouseHandle } from '../models/KhmerStiltHouse';
import { createUndergroundWorld, type UndergroundWorldHandle } from '../models/UndergroundWorld';
import { createVillageDistrict, type VillageDistrictHandle } from '../models/VillageDistrict';
import { createVillageProps, type VillagePropsHandle } from '../models/VillageProps';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import { WorldStreamer } from '../systems/WorldStreamer';
import {
  createProceduralTextureSet,
  type ProceduralTextureSet,
} from '../textures/ProceduralTextures';

export class HauntedVillageScene {
  public readonly scene = new THREE.Scene();
  public readonly collisionWorld = new CollisionWorld();

  private readonly textures: ProceduralTextureSet;
  private readonly materials: KhmerMaterialLibrary;
  private readonly skyAndFog: NightEnvironmentRig;
  private readonly terrain: CountrysideTerrainHandle;
  private readonly pathway: VillagePathwayHandle;
  private readonly riversAndRice: RiversAndRiceFieldsHandle;
  private readonly stiltHouse: KhmerHouseHandle;
  private readonly villageProps: VillagePropsHandle;
  private readonly villageDistrict: VillageDistrictHandle;
  private readonly pagoda: BuddhistPagodaHandle;
  private readonly templeRuins: AncientTempleHandle;
  private readonly school: AbandonedSchoolHandle;
  private readonly cemeteryAndWell: CemeteryAndWellHandle;
  private readonly underground: UndergroundWorldHandle;
  private readonly foliage: FoliageHandle;
  private readonly storytelling: EnvironmentalStorytellingHandle;
  private readonly streamer: WorldStreamer;

  private surfaceFogDensity: number;
  private isUnderground = false;

  constructor(
    maxAnisotropy: number,
    initialFogDensity: number,
    isSoftwareGl: boolean,
    initialQuality: GraphicsQuality = 'medium',
  ) {
    this.surfaceFogDensity = initialFogDensity;
    this.textures = createProceduralTextureSet(maxAnisotropy);
    this.materials = createKhmerMaterialLibrary(this.textures);
    this.materials.waterSurface.uniforms.uFogDensity.value = initialFogDensity;

    this.skyAndFog = createNightSkyAndFog(
      this.scene,
      initialFogDensity,
      isSoftwareGl,
      initialQuality,
    );
    this.terrain = createKhmerCountrysideTerrain(this.scene, this.materials);
    this.pathway = createVillagePathway(this.scene, this.materials);
    this.riversAndRice = createRiversAndRiceFields(this.scene, this.materials);
    this.stiltHouse = createKhmerStiltHouse(this.scene, this.materials);
    this.villageProps = createVillageProps(this.scene, this.materials);
    this.villageDistrict = createVillageDistrict(this.scene, this.materials);
    this.pagoda = createBuddhistPagoda(this.scene, this.materials);
    this.templeRuins = createAncientKhmerTemple(this.scene, this.materials);
    this.school = createAbandonedSchool(this.scene, this.materials);
    this.cemeteryAndWell = createCemeteryAndWell(this.scene, this.materials);
    this.underground = createUndergroundWorld(this.scene, this.materials);
    this.foliage = createFoliageAndTrees(this.scene, this.materials, this.textures);
    this.storytelling = createEnvironmentalStorytelling(this.scene, this.materials);

    // Register surface collisions
    this.collisionWorld.addCircles(this.pathway.circleObstacles);
    this.collisionWorld.addCircles(this.riversAndRice.circleObstacles);
    this.collisionWorld.addCircles(this.stiltHouse.circleObstacles);
    this.collisionWorld.addBoxes(this.stiltHouse.aabbObstacles);
    this.collisionWorld.addCircles(this.villageProps.circleObstacles);
    this.collisionWorld.addCircles(this.villageDistrict.circleObstacles);
    this.collisionWorld.addBoxes(this.villageDistrict.aabbObstacles);
    this.collisionWorld.addCircles(this.pagoda.circleObstacles);
    this.collisionWorld.addBoxes(this.pagoda.aabbObstacles);
    this.collisionWorld.addCircles(this.templeRuins.circleObstacles);
    this.collisionWorld.addBoxes(this.templeRuins.aabbObstacles);
    this.collisionWorld.addCircles(this.school.circleObstacles);
    this.collisionWorld.addBoxes(this.school.aabbObstacles);
    this.collisionWorld.addCircles(this.cemeteryAndWell.circleObstacles);
    this.collisionWorld.addCircles(this.foliage.circleObstacles);
    this.collisionWorld.addCircles(this.storytelling.circleObstacles);

    // Register underground collisions
    this.collisionWorld.addUndergroundCircles(this.underground.undergroundCircles);
    this.collisionWorld.addUndergroundBoxes(this.underground.undergroundBoxes);

    // Register walkable multi-elevation zones (bridges, elevated decks/stairs, interior plinths, cave tunnels)
    this.collisionWorld.addWalkableZones(this.riversAndRice.walkableZones);
    this.collisionWorld.addWalkableZones(this.stiltHouse.walkableZones);
    this.collisionWorld.addWalkableZones(this.villageDistrict.walkableZones);
    this.collisionWorld.addWalkableZones(this.pagoda.walkableZones);
    this.collisionWorld.addWalkableZones(this.templeRuins.walkableZones);
    this.collisionWorld.addWalkableZones(this.school.walkableZones);
    this.collisionWorld.addWalkableZones(this.underground.walkableZones);

    // Configure distance & layer streaming for Android/WebGL budget
    this.streamer = new WorldStreamer(initialQuality);
    this.streamer.registerZone({
      id: 'pathway',
      group: this.pathway.group,
      centerX: 0,
      centerZ: 0,
      baseRadius: 200,
      lights: [],
      layer: 'always',
    });
    this.streamer.registerZone({
      id: 'rivers_and_rice',
      group: this.riversAndRice.group,
      centerX: 40,
      centerZ: 6,
      baseRadius: 140,
      lights: this.riversAndRice.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'hero_house',
      group: this.stiltHouse.group,
      centerX: PROJECT_MANIFEST.landmarks.heroHouse.x,
      centerZ: PROJECT_MANIFEST.landmarks.heroHouse.z,
      baseRadius: 85,
      lights: this.stiltHouse.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'village_props',
      group: this.villageProps.group,
      centerX: PROJECT_MANIFEST.landmarks.spiritShrine.x,
      centerZ: PROJECT_MANIFEST.landmarks.spiritShrine.z,
      baseRadius: 80,
      lights: [this.villageProps.shrineLight],
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'village_district',
      group: this.villageDistrict.group,
      centerX: 2,
      centerZ: 12,
      baseRadius: 90,
      lights: this.villageDistrict.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'pagoda',
      group: this.pagoda.group,
      centerX: PROJECT_MANIFEST.landmarks.pagoda.x,
      centerZ: PROJECT_MANIFEST.landmarks.pagoda.z,
      baseRadius: 95,
      lights: this.pagoda.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'temple_ruins',
      group: this.templeRuins.group,
      centerX: PROJECT_MANIFEST.landmarks.templeRuins.x,
      centerZ: PROJECT_MANIFEST.landmarks.templeRuins.z,
      baseRadius: 100,
      lights: this.templeRuins.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'abandoned_school',
      group: this.school.group,
      centerX: PROJECT_MANIFEST.landmarks.school.x,
      centerZ: PROJECT_MANIFEST.landmarks.school.z,
      baseRadius: 90,
      lights: this.school.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'cemetery_well',
      group: this.cemeteryAndWell.group,
      centerX: -28,
      centerZ: 44,
      baseRadius: 90,
      lights: this.cemeteryAndWell.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'storytelling',
      group: this.storytelling.group,
      centerX: -4,
      centerZ: 4,
      baseRadius: 110,
      lights: this.storytelling.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'foliage',
      group: this.foliage.group,
      centerX: 0,
      centerZ: 0,
      baseRadius: 180,
      lights: [],
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'underground',
      group: this.underground.group,
      centerX: -12,
      centerZ: -20,
      baseRadius: 120,
      lights: this.underground.lights,
      layer: 'underground',
    });

    this.streamer.update(PROJECT_MANIFEST.playerSpawn.x, PROJECT_MANIFEST.playerSpawn.z, false);
  }

  public getMoonLight(): THREE.DirectionalLight {
    return this.skyAndFog.moonLight;
  }

  public setFogDensity(density: number): void {
    this.surfaceFogDensity = density;
    this.materials.waterSurface.uniforms.uFogDensity.value = density;
    if (!this.isUnderground) {
      this.skyAndFog.setFogDensity(density);
    }
  }

  public setQuality(quality: GraphicsQuality): void {
    this.skyAndFog.setQuality(quality);
    this.streamer.setQuality(quality);
  }

  public setUndergroundMode(isUnderground: boolean): void {
    if (this.isUnderground === isUnderground) return;
    this.isUnderground = isUnderground;
    this.skyAndFog.setUndergroundAtmosphere(isUnderground, this.surfaceFogDensity);
  }

  public updateStreaming(playerX: number, playerZ: number, isUnderground: boolean): void {
    this.streamer.update(playerX, playerZ, isUnderground);
  }

  public update(elapsed: number): void {
    this.skyAndFog.update(elapsed);
    this.materials.update(elapsed);
    this.riversAndRice.update(elapsed);
    this.stiltHouse.update(elapsed);
    this.villageProps.update(elapsed);
    this.villageDistrict.update(elapsed);
    this.pagoda.update(elapsed);
    this.templeRuins.update(elapsed);
    this.school.update(elapsed);
    this.cemeteryAndWell.update(elapsed);
    this.underground.update(elapsed);
    this.foliage.update(elapsed);
    this.storytelling.update(elapsed);
  }

  public dispose(): void {
    this.storytelling.dispose();
    this.foliage.dispose();
    this.underground.dispose();
    this.cemeteryAndWell.dispose();
    this.school.dispose();
    this.templeRuins.dispose();
    this.pagoda.dispose();
    this.villageDistrict.dispose();
    this.villageProps.dispose();
    this.stiltHouse.dispose();
    this.riversAndRice.dispose();
    this.pathway.dispose();
    this.terrain.dispose();
    this.skyAndFog.dispose();
    this.materials.dispose();
    this.textures.dispose();
  }
}
