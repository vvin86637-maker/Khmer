import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { CircleObstacle } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface CemeteryAndWellHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  update: (elapsed: number) => void;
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
  // 2. OLD ABANDONED CEMETERY (-36, 46)
  // ---------------------------------------------------------------------------
  const cx = -36;
  const cz = 46;
  const cy = getTerrainHeightAt(cx, cz);

  const cemetery = new THREE.Group();
  cemetery.position.set(cx, cy, cz);

  // Broken Stone Entrance Archway
  const archPostGeo = track(new THREE.BoxGeometry(0.68, 2.9, 0.68));
  for (const az of [-2.2, 2.2]) {
    const ap = new THREE.Mesh(archPostGeo, materials.graveStone);
    ap.position.set(8.5, 1.45, az);
    ap.rotation.z = az > 0 ? -0.06 : 0.04;
    cemetery.add(ap);
    circleObstacles.push({ id: `cem_gate_${az}`, x: cx + 8.5, z: cz + az, radius: 0.45 });
  }
  const brokenLintel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.7, 0.45, 5.2)),
    materials.mossyStone,
  );
  brokenLintel.position.set(8.5, 2.85, 0);
  brokenLintel.rotation.x = 0.09;
  cemetery.add(brokenLintel);

  // Weathered Khmer Stupa-Style & Slanted Stone Grave Markers
  const markerBaseGeo = track(new THREE.BoxGeometry(0.95, 0.28, 1.55));
  const markerSpireGeo = track(new THREE.ConeGeometry(0.32, 1.15, 4));
  markerSpireGeo.rotateY(Math.PI / 4);

  const graveOffsets: Array<[number, number, number]> = [
    [3.5, -4.5, 0.08],
    [0.2, -5.2, -0.12],
    [-3.8, -4.0, 0.05],
    [3.8, 0.2, -0.07],
    [-0.5, 0.8, 0.14],
    [-4.6, 1.2, -0.09],
    [2.8, 4.8, 0.11],
    [-2.2, 5.1, -0.06],
    [-6.5, -1.8, 0.16],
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
    [-7.5, -6.5],
    [5.5, 7.2],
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
    circleObstacles.push({ id: `cem_dead_tree_${dx}`, x: cx + dx, z: cz + dz, radius: 0.45 });
  }

  const cemLantern = new THREE.PointLight(0xd4a45a, 3.2, 14, 1.65);
  cemLantern.position.set(6.8, 2.1, -1.8);
  cemetery.add(cemLantern);
  lights.push(cemLantern);

  group.add(cemetery);
  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    update: (elapsed: number) => {
      wellGlow.intensity = 2.6 + Math.sin(elapsed * 2.2) * 0.45;
      cemLantern.intensity = 3.0 + Math.sin(elapsed * 5.8) * 0.25;
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
