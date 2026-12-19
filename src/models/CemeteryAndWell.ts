import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { AabbObstacle, CircleObstacle } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface CemeteryAndWellHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  aabbObstacles: AabbObstacle[];
  update: (elapsed: number, lanternFactor?: number) => void;
  dispose: () => void;
}

export function createCemeteryAndWell(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): CemeteryAndWellHandle {
  const group = new THREE.Group();
  group.name = 'CemeteryAndMysteriousWell';
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const lights: THREE.PointLight[] = [];
  const circleObstacles: CircleObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];

  // ---------------------------------------------------------------------------
  // 1. MYSTERIOUS VILLAGE WELL (-19, 41)
  // ---------------------------------------------------------------------------
  const wx = -19;
  const wz = 41;
  const wy = getTerrainHeightAt(wx, wz);

  const well = new THREE.Group();
  well.position.set(wx, wy, wz);

  const curbGeo = track(new THREE.CylinderGeometry(1.18, 1.26, 0.92, 16, 1, true));
  const curb = new THREE.Mesh(curbGeo, materials.mossyStone);
  curb.position.y = 0.46;
  curb.castShadow = true;
  well.add(curb);

  const rimGeo = track(new THREE.TorusGeometry(1.15, 0.14, 8, 18));
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, materials.sandstone);
  rim.position.y = 0.92;
  well.add(rim);

  const wellWater = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.04, 16)),
    materials.paddyWater,
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 0.25;
  well.add(wellWater);

  // Wooden A-frame pulley roof over well
  const postGeo = track(new THREE.CylinderGeometry(0.06, 0.08, 2.25, 6));
  for (const px of [-1.25, 1.25]) {
    const p = new THREE.Mesh(postGeo, materials.darkStiltTimber);
    p.position.set(px, 1.12, 0);
    well.add(p);
  }
  const beam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.06, 0.06, 2.75, 6)),
    materials.darkStiltTimber,
  );
  beam.rotation.z = Math.PI / 2;
  beam.position.y = 2.2;
  well.add(beam);

  const rope = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.02, 0.02, 1.65, 6)),
    materials.thatchRoof,
  );
  rope.position.y = 1.38;
  well.add(rope);

  const wellGlow = new THREE.PointLight(WORLD_PALETTE.crystalGlowHex, 2.8, 12, 1.6);
  wellGlow.position.set(0, 1.15, 0);
  well.add(wellGlow);
  lights.push(wellGlow);

  group.add(well);
  circleObstacles.push({ id: 'mysterious_well', x: wx, z: wz, radius: 1.45 });

  // ---------------------------------------------------------------------------
  // 2. EXPANDED OLD ABANDONED CEMETERY (-36, 46)
  // ---------------------------------------------------------------------------
  const cx = -36;
  const cz = 46;
  const cy = getTerrainHeightAt(cx, cz);

  const cemetery = new THREE.Group();
  cemetery.position.set(cx, cy, cz);

  // Broken Stone Entrance Archway & Rusted Iron Gate Leaves (+X entrance facing village well)
  const archPostGeo = track(new THREE.BoxGeometry(0.68, 2.9, 0.68));
  for (const az of [-2.2, 2.2]) {
    const ap = new THREE.Mesh(archPostGeo, materials.graveStone);
    ap.position.set(8.5, 1.45, az);
    ap.rotation.z = az > 0 ? -0.06 : 0.04;
    cemetery.add(ap);
    circleObstacles.push({ id: `cem_gate_${az}`, x: cx + 8.5, z: cz + az, radius: 0.45 });

    // Ajar rusted iron gate leaf
    const gateFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.08, 1.9, 1.55)),
      materials.rustedIron,
    );
    gateFrame.position.set(8.5 + (az > 0 ? -0.55 : 0.45), 1.0, az > 0 ? 1.45 : -1.55);
    gateFrame.rotation.y = az > 0 ? 0.62 : -0.45;
    cemetery.add(gateFrame);
  }
  const brokenLintel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.7, 0.45, 5.2)),
    materials.mossyStone,
  );
  brokenLintel.position.set(8.5, 2.85, 0);
  brokenLintel.rotation.x = 0.09;
  cemetery.add(brokenLintel);

  // Low weathered laterite perimeter walls framing the expanded cemetery
  const addCemWall = (
    id: string,
    lx1: number,
    lx2: number,
    lz1: number,
    lz2: number,
  ) => {
    const w = lx2 - lx1;
    const d = lz2 - lz1;
    const mx = (lx1 + lx2) * 0.5;
    const mz = (lz1 + lz2) * 0.5;
    const baseWallY = getTerrainHeightAt(cx + mx, cz + mz) - cy;
    const wall = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, 1.05, d)),
      materials.mossyStone,
    );
    wall.position.set(mx, baseWallY + 0.5, mz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    cemetery.add(wall);
    aabbObstacles.push({
      id,
      minX: cx + lx1,
      maxX: cx + lx2,
      minZ: cz + lz1,
      maxZ: cz + lz2,
    });
  };

  addCemWall('cem_wall_east_n', 8.2, 8.75, -9.2, -2.5);
  addCemWall('cem_wall_east_s', 8.2, 8.75, 2.5, 9.8);
  addCemWall('cem_wall_north', -11.5, 8.75, -9.6, -9.05);
  addCemWall('cem_wall_south', -11.5, 8.75, 9.4, 9.95);
  addCemWall('cem_wall_west', -11.8, -11.2, -9.6, 9.95);

  // Central Khmer Chedi Memorial Stupa (-43.5, 48.0 world => local -7.5, 2.0)
  const chediX = -7.5;
  const chediZ = 2.0;
  const chediY = getTerrainHeightAt(cx + chediX, cz + chediZ) - cy;
  const chedi = new THREE.Group();
  chedi.position.set(chediX, chediY, chediZ);

  const chediPlinth1 = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.6, 0.55, 3.6)),
    materials.sandstone,
  );
  chediPlinth1.position.y = 0.28;
  chediPlinth1.castShadow = true;
  chedi.add(chediPlinth1);

  const chediPlinth2 = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.5, 0.65, 2.5)),
    materials.mossyStone,
  );
  chediPlinth2.position.y = 0.88;
  chediPlinth2.castShadow = true;
  chedi.add(chediPlinth2);

  const chediBell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.62, 1.05, 1.45, 8)),
    materials.pagodaPlaster,
  );
  chediBell.position.y = 1.92;
  chediBell.castShadow = true;
  chedi.add(chediBell);

  const chediSpire = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.56, 2.25, 8)),
    materials.sandstone,
  );
  chediSpire.position.y = 3.72;
  chediSpire.castShadow = true;
  chedi.add(chediSpire);

  const chediFinial = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.16, 0.55, 8)),
    materials.brassHardware,
  );
  chediFinial.position.y = 5.08;
  chedi.add(chediFinial);

  cemetery.add(chedi);
  circleObstacles.push({ id: 'cem_chedi_stupa', x: cx + chediX, z: cz + chediZ, radius: 2.0 });

  // Stone offering altar in cemetery courtyard (-3.4, 0.2)
  const altarY = getTerrainHeightAt(cx - 3.4, cz + 0.2) - cy;
  const altar = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 0.85, 0.8)),
    materials.sandstone,
  );
  altar.position.set(-3.4, altarY + 0.42, 0.2);
  cemetery.add(altar);
  const altarUrn = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.14, 0.26, 8)),
    materials.clayJar,
  );
  altarUrn.position.set(-3.4, altarY + 0.96, 0.2);
  cemetery.add(altarUrn);
  circleObstacles.push({ id: 'cem_offering_altar', x: cx - 3.4, z: cz + 0.2, radius: 0.72 });

  // Weathered Khmer Stupa-Style & Slanted Stone Grave Markers (expanded to 15 markers)
  const markerBaseGeo = track(new THREE.BoxGeometry(0.95, 0.28, 1.55));
  const markerSpireGeo = track(new THREE.ConeGeometry(0.32, 1.15, 4));
  markerSpireGeo.rotateY(Math.PI / 4);

  const graveOffsets: Array<[number, number, number]> = [
    [3.5, -4.5, 0.08],
    [0.2, -5.2, -0.12],
    [-3.8, -4.0, 0.05],
    [3.8, 0.2, -0.07],
    [-0.5, 0.8, 0.14],
    [-4.6, 3.2, -0.09],
    [2.8, 4.8, 0.11],
    [-2.2, 5.1, -0.06],
    [-6.5, -4.8, 0.16],
    [4.4, -7.2, -0.08],
    [0.4, -7.5, 0.05],
    [-8.8, -6.5, -0.11],
    [-8.6, 6.2, 0.09],
    [-4.2, 7.6, -0.13],
    [3.8, 7.4, 0.07],
  ];

  for (let i = 0; i < graveOffsets.length; i++) {
    const [gx, gz, tilt] = graveOffsets[i];
    const gy = getTerrainHeightAt(cx + gx, cz + gz) - cy;
    const grave = new THREE.Group();
    grave.position.set(gx, gy, gz);
    grave.rotation.set(tilt, i * 0.4, tilt * 0.7);

    const mb = new THREE.Mesh(markerBaseGeo, materials.graveStone);
    mb.position.y = 0.14;
    mb.castShadow = true;
    grave.add(mb);

    const spire = new THREE.Mesh(markerSpireGeo, materials.mossyStone);
    spire.position.set(0, 0.82, -0.35);
    spire.castShadow = true;
    grave.add(spire);

    cemetery.add(grave);
    circleObstacles.push({ id: `grave_marker_${i}`, x: cx + gx, z: cz + gz, radius: 0.75 });
  }

  // Gnarled Dead Trees framing the cemetery
  const deadTrunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.4, 2.2, 0.2),
    new THREE.Vector3(-0.3, 4.5, -0.2),
    new THREE.Vector3(0.5, 6.2, 0.4),
  ]);
  const deadTrunkGeo = track(new THREE.TubeGeometry(deadTrunkCurve, 10, 0.22, 6, false));
  const branchGeo = track(new THREE.CylinderGeometry(0.04, 0.11, 2.2, 5));

  for (const [dx, dz] of [
    [-9.5, -7.2],
    [5.5, 7.2],
    [-9.8, 7.4],
  ]) {
    const dy = getTerrainHeightAt(cx + dx, cz + dz) - cy;
    const deadTree = new THREE.Group();
    deadTree.position.set(dx, dy, dz);
    deadTree.add(new THREE.Mesh(deadTrunkGeo, materials.darkStiltTimber));
    const b1 = new THREE.Mesh(branchGeo, materials.darkStiltTimber);
    b1.position.set(0.6, 4.2, 0.2);
    b1.rotation.z = -0.8;
    deadTree.add(b1);
    const b2 = new THREE.Mesh(branchGeo, materials.darkStiltTimber);
    b2.position.set(-0.7, 3.8, -0.2);
    b2.rotation.z = 0.75;
    deadTree.add(b2);
    cemetery.add(deadTree);
    circleObstacles.push({ id: `cem_dead_tree_${dx}_${dz}`, x: cx + dx, z: cz + dz, radius: 0.45 });
  }

  const cemLantern = new THREE.PointLight(0xd4a45a, 3.2, 15, 1.65);
  cemLantern.position.set(6.8, 2.1, -1.8);
  cemetery.add(cemLantern);
  lights.push(cemLantern);

  const chediLantern = new THREE.PointLight(0x88b4a8, 2.6, 14, 1.6);
  chediLantern.position.set(chediX + 1.6, chediY + 1.8, chediZ);
  cemetery.add(chediLantern);
  lights.push(chediLantern);

  group.add(cemetery);
  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    aabbObstacles,
    update: (elapsed: number, lanternFactor = 1) => {
      wellGlow.intensity = 2.6 + Math.sin(elapsed * 2.2) * 0.45;
      cemLantern.intensity = (3.0 + Math.sin(elapsed * 5.8) * 0.25) * lanternFactor;
      chediLantern.intensity = (2.4 + Math.sin(elapsed * 3.2) * 0.35) * lanternFactor;
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
