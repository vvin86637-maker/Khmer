import * as THREE from 'three';
import type { GraphicsQuality } from '../android/androidConfig';
import { createFoliageAndTrees, type FoliageHandle } from '../environments/FoliageAndTrees';
import {
  createKhmerCountrysideTerrain,
  type CountrysideTerrainHandle,
} from '../environments/KhmerCountrysideTerrain';
import { createNightSkyAndFog, type NightEnvironmentRig } from '../environments/NightSkyAndFog';
import {
  createRainWeatherEffect,
  type RainWeatherHandle,
} from '../environments/RainWeatherEffect';
import {
  createRiversAndRiceFields,
  type RiversAndRiceFieldsHandle,
} from '../environments/RiversAndRiceFields';
import { createVillagePathway, type VillagePathwayHandle } from '../environments/VillagePathway';
import { CollisionWorld } from '../gameplay/CollisionWorld';
import { createKhmerMaterialLibrary, type KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import {
  createAbandonedHospital,
  type AbandonedHospitalHandle,
} from '../models/AbandonedHospital';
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
import { WorldPickupPool } from '../models/WorldPickupPool';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import {
  computeAtmosphereSnapshot,
  type AtmosphereSnapshot,
  type TimeCycleMode,
  type WeatherMode,
} from '../systems/atmosphereMath';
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
  private readonly rain: RainWeatherHandle;
  private readonly terrain: CountrysideTerrainHandle;
  private readonly pathway: VillagePathwayHandle;
  private readonly riversAndRice: RiversAndRiceFieldsHandle;
  private readonly stiltHouse: KhmerHouseHandle;
  private readonly villageProps: VillagePropsHandle;
  private readonly villageDistrict: VillageDistrictHandle;
  private readonly pagoda: BuddhistPagodaHandle;
  private readonly templeRuins: AncientTempleHandle;
  private readonly school: AbandonedSchoolHandle;
  private readonly hospital: AbandonedHospitalHandle;
  private readonly cemeteryAndWell: CemeteryAndWellHandle;
  private readonly underground: UndergroundWorldHandle;
  private readonly foliage: FoliageHandle;
  private readonly storytelling: EnvironmentalStorytellingHandle;
  public readonly pickups: WorldPickupPool;
  private readonly streamer: WorldStreamer;

  private surfaceFogDensity: number;
  private isUnderground = false;
  private lightFlickerTimer = 0;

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
    this.rain = createRainWeatherEffect(this.scene, initialQuality);
    this.terrain = createKhmerCountrysideTerrain(this.scene, this.materials);
    this.pathway = createVillagePathway(this.scene, this.materials);
    this.riversAndRice = createRiversAndRiceFields(this.scene, this.materials);
    this.stiltHouse = createKhmerStiltHouse(this.scene, this.materials);
    this.villageProps = createVillageProps(this.scene, this.materials);
    this.villageDistrict = createVillageDistrict(this.scene, this.materials);
    this.pagoda = createBuddhistPagoda(this.scene, this.materials);
    this.templeRuins = createAncientKhmerTemple(this.scene, this.materials);
    this.school = createAbandonedSchool(this.scene, this.materials);
    this.hospital = createAbandonedHospital(this.scene, this.materials);
    this.cemeteryAndWell = createCemeteryAndWell(this.scene, this.materials);
    this.underground = createUndergroundWorld(this.scene, this.materials);
    this.foliage = createFoliageAndTrees(this.scene, this.materials, this.textures);
    this.storytelling = createEnvironmentalStorytelling(this.scene, this.materials);
    this.pickups = new WorldPickupPool(this.scene);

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
    this.collisionWorld.addCircles(this.hospital.circleObstacles);
    this.collisionWorld.addBoxes(this.hospital.aabbObstacles);
    this.collisionWorld.addCircles(this.cemeteryAndWell.circleObstacles);
    this.collisionWorld.addBoxes(this.cemeteryAndWell.aabbObstacles);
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
    this.collisionWorld.addWalkableZones(this.hospital.walkableZones);
    this.collisionWorld.addWalkableZones(this.underground.walkableZones);

    // Configure distance & layer streaming for Android/WebGL budget
    this.streamer = new WorldStreamer(initialQuality);
    this.streamer.registerZone({
      id: 'pathway',
      group: this.pathway.group,
      centerX: 0,
      centerZ: 0,
      baseRadius: 240,
      lights: [],
      layer: 'always',
    });
    this.streamer.registerZone({
      id: 'rivers_and_rice',
      group: this.riversAndRice.group,
      centerX: 44,
      centerZ: 2,
      baseRadius: 165,
      lights: this.riversAndRice.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'hero_house',
      group: this.stiltHouse.group,
      centerX: PROJECT_MANIFEST.landmarks.heroHouse.x,
      centerZ: PROJECT_MANIFEST.landmarks.heroHouse.z,
      baseRadius: 95,
      lights: this.stiltHouse.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'village_props',
      group: this.villageProps.group,
      centerX: PROJECT_MANIFEST.landmarks.spiritShrine.x,
      centerZ: PROJECT_MANIFEST.landmarks.spiritShrine.z,
      baseRadius: 90,
      lights: [this.villageProps.shrineLight],
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'village_district',
      group: this.villageDistrict.group,
      centerX: 2,
      centerZ: 8,
      baseRadius: 145,
      lights: this.villageDistrict.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'pagoda',
      group: this.pagoda.group,
      centerX: PROJECT_MANIFEST.landmarks.pagoda.x,
      centerZ: PROJECT_MANIFEST.landmarks.pagoda.z,
      baseRadius: 105,
      lights: this.pagoda.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'temple_ruins',
      group: this.templeRuins.group,
      centerX: -29,
      centerZ: -54,
      baseRadius: 145,
      lights: this.templeRuins.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'abandoned_school',
      group: this.school.group,
      centerX: PROJECT_MANIFEST.landmarks.school.x,
      centerZ: PROJECT_MANIFEST.landmarks.school.z,
      baseRadius: 100,
      lights: this.school.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'abandoned_hospital',
      group: this.hospital.group,
      centerX: PROJECT_MANIFEST.landmarks.hospital.x,
      centerZ: PROJECT_MANIFEST.landmarks.hospital.z,
      baseRadius: 105,
      lights: this.hospital.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'cemetery_well',
      group: this.cemeteryAndWell.group,
      centerX: -30,
      centerZ: 45,
      baseRadius: 105,
      lights: this.cemeteryAndWell.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'storytelling',
      group: this.storytelling.group,
      centerX: 16,
      centerZ: -4,
      baseRadius: 155,
      lights: this.storytelling.lights,
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'foliage',
      group: this.foliage.group,
      centerX: 0,
      centerZ: 0,
      baseRadius: 210,
      lights: [],
      layer: 'surface',
    });
    this.streamer.registerZone({
      id: 'underground',
      group: this.underground.group,
      centerX: -18,
      centerZ: -20,
      baseRadius: 140,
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
    this.rain.setQuality(quality);
    this.streamer.setQuality(quality);
  }

  public setUndergroundMode(isUnderground: boolean): void {
    if (this.isUnderground === isUnderground) return;
    this.isUnderground = isUnderground;
    this.skyAndFog.setUndergroundAtmosphere(isUnderground, this.surfaceFogDensity);
  }

  public triggerDoorSlamEvent(): void {
    this.stiltHouse.triggerDoorSlam();
  }

  public triggerObjectFallEvent(): void {
    this.stiltHouse.triggerJarFall();
  }

  public triggerLightFlicker(durationSec = 2.8): void {
    this.lightFlickerTimer = Math.max(this.lightFlickerTimer, durationSec);
  }

  public setSchoolStorageUnlocked(unlocked: boolean): void {
    this.school.setStorageDoorUnlocked(unlocked);
  }

  public setUndergroundDoorUnlocked(unlocked: boolean): void {
    this.underground.setSecretDoorUnlocked(unlocked);
  }

  public resetInteractiveProps(): void {
    this.stiltHouse.resetProps();
    this.school.setStorageDoorUnlocked(false);
    this.underground.setSecretDoorUnlocked(false);
    this.lightFlickerTimer = 0;
  }

  public updateStreaming(playerX: number, playerZ: number, isUnderground: boolean): void {
    this.streamer.update(playerX, playerZ, isUnderground);
  }

  public update(
    elapsed: number,
    dt = 0.016,
    playerX = 0,
    playerY = 0,
    playerZ = 0,
    timeMode: TimeCycleMode = 'auto',
    weatherMode: WeatherMode = 'auto',
    shadowFocusX = playerX,
    shadowFocusZ = playerZ,
  ): AtmosphereSnapshot {
    let flickerMult = 1;
    if (this.lightFlickerTimer > 0) {
      this.lightFlickerTimer = Math.max(0, this.lightFlickerTimer - dt);
      flickerMult = Math.sin(elapsed * 42) > -0.15 ? 0.28 + Math.abs(Math.sin(elapsed * 29)) * 0.65 : 0.12;
    }

    const atmosphere = this.skyAndFog.update(
      elapsed,
      timeMode,
      weatherMode,
      this.surfaceFogDensity,
      this.isUnderground,
      shadowFocusX,
      shadowFocusZ,
    );
    this.materials.waterSurface.uniforms.uFogDensity.value = this.isUnderground
      ? Math.max(this.surfaceFogDensity, 0.044)
      : Math.min(0.055, this.surfaceFogDensity * atmosphere.fogDensityMultiplier);
    this.materials.update(elapsed, atmosphere);
    this.rain.update(
      dt,
      playerX,
      playerY,
      playerZ,
      atmosphere.rainIntensity,
      atmosphere.windStrength,
      this.isUnderground,
    );

    this.riversAndRice.update(elapsed, atmosphere.lanternFactor);
    this.stiltHouse.update(elapsed, flickerMult, dt);
    this.villageProps.update(elapsed);
    this.villageDistrict.update(elapsed, atmosphere.lanternFactor);
    this.pagoda.update(elapsed);
    this.templeRuins.update(elapsed, atmosphere.lanternFactor);
    this.school.update(elapsed, flickerMult, atmosphere.lanternFactor, dt);
    this.hospital.update(elapsed, flickerMult, atmosphere.lanternFactor);
    this.cemeteryAndWell.update(elapsed, atmosphere.lanternFactor);
    this.underground.update(elapsed, flickerMult, dt);
    this.foliage.update(elapsed, atmosphere.daylightFactor);
    this.storytelling.update(elapsed, atmosphere.lanternFactor);
    this.pickups.update(elapsed, this.isUnderground);

    return atmosphere ?? computeAtmosphereSnapshot(elapsed, timeMode, weatherMode);
  }

  public dispose(): void {
    this.pickups.dispose();
    this.storytelling.dispose();
    this.foliage.dispose();
    this.underground.dispose();
    this.cemeteryAndWell.dispose();
    this.hospital.dispose();
    this.school.dispose();
    this.templeRuins.dispose();
    this.pagoda.dispose();
    this.villageDistrict.dispose();
    this.villageProps.dispose();
    this.stiltHouse.dispose();
    this.riversAndRice.dispose();
    this.pathway.dispose();
    this.terrain.dispose();
    this.rain.dispose();
    this.skyAndFog.dispose();
    this.materials.dispose();
    this.textures.dispose();
  }
}
