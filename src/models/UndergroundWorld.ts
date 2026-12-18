import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface UndergroundWorldHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  undergroundCircles: CircleObstacle[];
  undergroundBoxes: AabbObstacle[];
  walkableZones: WalkableZone[];
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds an explorable underground cave & ancient stone corridor network at y = -4.2m:
 * - South Cave Mouth near Mysterious Well (-26, 34) -> sloping earthen ramp down to (-26, 22)
 * - Winding Cave Tunnel heading north (-26, 22) -> (-26, -12) -> (-12, -26)
 * - Hidden Underground Storage Chamber at (-12, -26)
 * - Ancient Stone Puzzle Chamber at (-4, -50) with glowing crystal altar & ancient sealed door
 * - Temple Underground Chamber at (4, -76) connecting to the Ancient Temple Ruins exit stairway!
 */
export function createUndergroundWorld(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): UndergroundWorldHandle {
  const group = new THREE.Group();
  group.name = 'UndergroundCaveAndTempleNetwork';
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const lights: THREE.PointLight[] = [];
  const undergroundCircles: CircleObstacle[] = [];
  const undergroundBoxes: AabbObstacle[] = [];
  const walkableZones: WalkableZone[] = [];

  const caveFloorY = -4.2;
  const ceilingH = 3.05;

  // 1. Surface Rocky Cave Mouth Portal & Mound at (-26, 34)
  const mouthY = getTerrainHeightAt(-26, 34);
  const archGroup = new THREE.Group();
  archGroup.position.set(-26, mouthY, 34);
  const boulderGeo = track(new THREE.DodecahedronGeometry(1.4, 0));
  for (const [bx, by, bz, sc] of [
    [-2.05, 0.85, 0.25, 1.15],
    [2.05, 0.85, 0.25, 1.15],
    [0, 2.35, -0.35, 1.45],
    [-1.45, 1.85, -1.35, 1.18],
    [1.45, 1.85, -1.35, 1.18],
    [0, 1.85, -2.2, 1.45],
    [-1.8, 0.9, -2.4, 1.2],
    [1.8, 0.9, -2.4, 1.2],
    [0, 1.0, -3.5, 1.35],
  ]) {
    const rock = new THREE.Mesh(boulderGeo, materials.caveRock);
    rock.position.set(bx, by, bz);
    rock.scale.set(sc, sc * 0.82, sc);
    rock.castShadow = true;
    archGroup.add(rock);
  }
  group.add(archGroup);

  // Sloping Cave Ramp from (-26, 34, mouthY) -> (-26, 24, -4.2) cleanly below surface
  const rampLen = 10.6;
  const rampMidZ = 29.0;
  const rampSlope = Math.atan2(mouthY - caveFloorY, 10.0);
  const rampMidY = (mouthY + caveFloorY) * 0.5;
  const rampCeilingH = 2.15;

  const rampFloor = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.6, 0.25, rampLen)),
    materials.caveRock,
  );
  rampFloor.position.set(-26, rampMidY - 0.12, rampMidZ);
  rampFloor.rotation.x = -rampSlope;
  group.add(rampFloor);

  const rampRoof = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.8, 0.35, rampLen)),
    materials.caveRock,
  );
  rampRoof.position.set(-26, rampMidY + rampCeilingH, rampMidZ);
  rampRoof.rotation.x = -rampSlope;
  group.add(rampRoof);

  for (const side of [-1.85, 1.85]) {
    const wall = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.35, 2.6, rampLen)),
      materials.caveRock,
    );
    wall.position.set(-26 + side, rampMidY + 1.05, rampMidZ);
    wall.rotation.x = -rampSlope;
    group.add(wall);
  }

  walkableZones.push({
    id: 'cave_south_ramp',
    kind: 'underground',
    minX: -27.5,
    maxX: -24.5,
    minZ: 24.0,
    maxZ: 34.4,
    getElevation: (_x, z) => {
      const t = Math.max(0, Math.min(1, (34.4 - z) / 10.4));
      return THREE.MathUtils.lerp(mouthY, caveFloorY, t);
    },
  });

  // Helper to construct rectangular underground tunnel/chamber segments + automatic perimeter walls
  const addSegment = (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material,
  ) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const floor = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.25, d)), mat);
    floor.position.set(cx, caveFloorY - 0.125, cz);
    floor.receiveShadow = true;
    group.add(floor);

    const ceil = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.3, d)), mat);
    ceil.position.set(cx, caveFloorY + ceilingH, cz);
    group.add(ceil);

    walkableZones.push({
      id,
      kind: 'underground',
      minX,
      maxX,
      minZ,
      maxZ,
      getElevation: () => caveFloorY,
    });
  };

  const addWall = (id: string, minX: number, maxX: number, minZ: number, maxZ: number, mat: THREE.Material) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, ceilingH + 0.4, d)), mat);
    mesh.position.set((minX + maxX) * 0.5, caveFloorY + ceilingH * 0.5, (minZ + maxZ) * 0.5);
    group.add(mesh);
    undergroundBoxes.push({ id, minX, maxX, minZ, maxZ });
  };

  // Segment A: Main North-South Cave Tunnel (-27.8..-24.2, z: -26..24.2)
  addSegment('cave_corridor_west', -27.8, -24.2, -26.0, 24.2, materials.caveRock);
  addWall('cave_w_wall', -28.3, -27.8, -26.5, 34.0, materials.caveRock);
  addWall('cave_e_wall_lower', -24.2, -23.7, -21.0, 34.0, materials.caveRock);
  addWall('cave_n_cap_west', -28.3, -24.0, -26.6, -26.0, materials.caveRock);

  // Organic cave rock protrusions & aged timber bracing arches along tunnel
  const cavePillarGeo = track(new THREE.BoxGeometry(0.22, ceilingH, 0.22));
  const caveBeamGeo = track(new THREE.BoxGeometry(3.4, 0.24, 0.24));
  const ribRockGeo = track(new THREE.DodecahedronGeometry(0.55, 0));
  for (let tz = 18; tz >= -18; tz -= 6) {
    for (const sx of [-27.65, -24.35]) {
      const post = new THREE.Mesh(cavePillarGeo, materials.darkStiltTimber);
      post.position.set(sx, caveFloorY + ceilingH * 0.5, tz);
      group.add(post);

      const rock = new THREE.Mesh(ribRockGeo, materials.caveRock);
      rock.position.set(sx + (sx < -26 ? -0.08 : 0.08), caveFloorY + 1.1, tz + 2.8);
      rock.scale.set(0.65, 1.9, 1.2);
      group.add(rock);
    }
    const cross = new THREE.Mesh(caveBeamGeo, materials.darkStiltTimber);
    cross.position.set(-26, caveFloorY + ceilingH - 0.22, tz);
    group.add(cross);
  }

  // Segment B: Hidden Underground Storage Room (-24.2..-8.0, z: -27.5..-21.0)
  addSegment('cave_hidden_storage', -24.2, -8.0, -27.5, -21.0, materials.caveRock);
  addWall('storage_n_wall', -24.2, -10.5, -28.0, -27.5, materials.caveRock);
  addWall('storage_s_wall', -24.2, -7.5, -21.0, -20.5, materials.caveRock);
  addWall('storage_e_wall', -8.0, -7.5, -27.5, -20.5, materials.caveRock);

  // Storage room wooden crates & ancient jars
  const crateGeo = track(new THREE.BoxGeometry(0.95, 0.85, 0.95));
  for (const [kx, kz] of [
    [-21.2, -22.5],
    [-19.8, -26.2],
  ]) {
    const crate = new THREE.Mesh(crateGeo, materials.teakPlanks);
    crate.position.set(kx, caveFloorY + 0.42, kz);
    group.add(crate);
    undergroundCircles.push({ id: `cave_crate_${kx}`, x: kx, z: kz, radius: 0.65 });
  }

  // Segment C: Ancient Stone Passage (-10.8..-7.2, z: -53.0..-27.2)
  addSegment('ancient_stone_passage', -10.8, -7.2, -53.0, -27.2, materials.sandstone);
  addWall('passage_w_wall', -11.3, -10.8, -53.5, -27.5, materials.sandstone);
  addWall('passage_e_wall', -7.2, -6.7, -47.0, -27.2, materials.sandstone);

  // Segment D: Ancient Underground Puzzle Chamber (-10.8..6.2, z: -55.0..-47.0)
  addSegment('underground_puzzle_chamber', -10.8, 6.2, -55.0, -47.0, materials.mossyStone);
  addWall('puzzle_s_wall', -7.2, 2.2, -47.0, -46.5, materials.sandstone);
  addWall('puzzle_n_wall', -11.2, 2.0, -55.5, -55.0, materials.sandstone);
  addWall('puzzle_e_wall', 6.2, 6.7, -55.5, -46.5, materials.sandstone);

  // Glowing Crystal Puzzle Pedestal + Ancient Sealed Secret Door inside Puzzle Chamber
  const pedestal = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.62, 0.78, 1.1, 8)),
    materials.sandstone,
  );
  pedestal.position.set(-2.5, caveFloorY + 0.55, -51.0);
  group.add(pedestal);
  const crystal = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.32, 0)),
    materials.crystalEmissive,
  );
  crystal.position.set(-2.5, caveFloorY + 1.48, -51.0);
  group.add(crystal);
  undergroundCircles.push({ id: 'puzzle_pedestal', x: -2.5, z: -51.0, radius: 0.85 });

  // Ancient Carved Stone Secret Door on east wall of Puzzle Chamber
  const secretDoor = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 2.45, 2.2)),
    materials.carvedGableWood,
  );
  secretDoor.position.set(6.1, caveFloorY + 1.22, -51.0);
  group.add(secretDoor);

  // Segment E: Temple Underground Chamber & Exit Link (2.2..5.8, z: -76.0..-54.5)
  addSegment('temple_underground_chamber', 2.2, 5.8, -76.0, -54.5, materials.sandstone);
  addWall('temple_ug_w', 1.7, 2.2, -76.5, -55.0, materials.sandstone);
  addWall('temple_ug_e', 5.8, 6.3, -76.5, -55.0, materials.sandstone);
  addWall('temple_ug_n', 1.7, 6.3, -76.5, -76.0, materials.sandstone);

  // Underground Torch & Crystal Lights
  const lightSpecs: Array<[number, number, number, number]> = [
    [-26, caveFloorY + 2.3, 24, WORLD_PALETTE.caveTorchHex],
    [-26, caveFloorY + 2.3, 4, WORLD_PALETTE.caveTorchHex],
    [-20, caveFloorY + 2.3, -24, WORLD_PALETTE.caveTorchHex],
    [-9, caveFloorY + 2.3, -38, WORLD_PALETTE.caveTorchHex],
    [-2.5, caveFloorY + 2.1, -51, WORLD_PALETTE.crystalGlowHex],
    [4.0, caveFloorY + 2.3, -64, WORLD_PALETTE.caveTorchHex],
  ];
  for (const [lx, ly, lz, color] of lightSpecs) {
    const pt = new THREE.PointLight(color, 4.2, 18, 1.45);
    pt.position.set(lx, ly, lz);
    group.add(pt);
    lights.push(pt);
  }

  scene.add(group);

  return {
    group,
    lights,
    undergroundCircles,
    undergroundBoxes,
    walkableZones,
    update: (elapsed: number) => {
      crystal.rotation.y = elapsed * 0.8;
      crystal.position.y = caveFloorY + 1.48 + Math.sin(elapsed * 2.1) * 0.08;
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
