import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { ProceduralTextureSet } from '../textures/ProceduralTextures';
import type { CircleObstacle } from '../systems/terrainMath';
import { getNearestRoadDistance, getRiverCenterX, getTerrainHeightAt } from '../systems/terrainMath';

export interface FoliageHandle {
  group: THREE.Group;
  circleObstacles: CircleObstacle[];
  update: (elapsed: number) => void;
  dispose: () => void;
}

function pseudoRand(seed: number): number {
  const n = Math.sin(seed * 91.3458) * 47453.5453;
  return n - Math.floor(n);
}

function buildArchedPalmFrondGeometry(): THREE.BufferGeometry {
  const segs = 7;
  const length = 3.2;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * length;
    const y = Math.sin(t * Math.PI * 0.72) * 0.48 - t * t * 1.05;
    const halfW = Math.sin(Math.pow(t, 0.7) * Math.PI) * 0.56 + 0.04;

    positions.push(x, y - 0.06, -halfW);
    positions.push(x, y + 0.05, 0);
    positions.push(x, y - 0.06, halfW);

    if (i < segs) {
      const r0 = i * 3;
      const r1 = (i + 1) * 3;
      indices.push(r0, r1, r0 + 1, r1, r1 + 1, r0 + 1);
      indices.push(r0 + 1, r1 + 1, r0 + 2, r1 + 1, r1 + 2, r0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildGrassClumpGeometry(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  const bladeCount = 5;

  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.35;
    const h = 0.38 + (b % 3) * 0.14;
    const lean = 0.18 + (b % 2) * 0.12;
    const w = 0.055;

    const verts = new Float32Array([
      -w, 0, 0,
      w, 0, 0,
      0, h, lean,
      w * 0.45, h * 0.55, lean * 0.45,
    ]);
    const idx = [0, 1, 3, 0, 3, 2];
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    blade.setIndex(idx);
    blade.rotateY(angle);
    blade.computeVertexNormals();
    blades.push(blade);
  }

  const merged = mergeGeometries(blades, false);
  blades.forEach((b) => b.dispose());
  return merged;
}

export function createFoliageAndTrees(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
  textures: ProceduralTextureSet,
): FoliageHandle {
  const group = new THREE.Group();
  group.name = 'CambodianMultiBiomeFoliage';
  const disposables: Array<{ dispose: () => void }> = [];
  const circleObstacles: CircleObstacle[] = [];

  const nearLandmark = (x: number, z: number): boolean => {
    if (getNearestRoadDistance(x, z) < 2.6) return true;
    if (Math.abs(x - getRiverCenterX(z)) < 5.2) return true;
    if (Math.hypot(x - 44, z - 26) < 13.5) return true; // Lake
    if (x > 34 && x < 70 && z > -35 && z < 14) return true; // Rice fields
    if (Math.hypot(x - 1.6, z + 6.2) < 6.5) return true; // Hero house
    if (Math.hypot(x + 15.5, z - 5.5) < 5.8) return true; // West house
    if (Math.hypot(x - 15.5, z - 6.5) < 6.8) return true; // East house
    if (Math.hypot(x + 38, z + 34) < 14.5) return true; // Pagoda
    if (Math.hypot(x - 4, z + 60) < 13.5) return true; // Temple
    if (Math.hypot(x + 48, z - 8) < 13.0) return true; // School
    if (Math.hypot(x + 36, z - 46) < 11.5) return true; // Cemetery
    if (Math.hypot(x + 26, z - 34) < 4.5) return true; // Cave mouth
    return false;
  };

  // 1. Cambodian Sugar Palms & Coconut Palms
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 2.8, 0.1),
    new THREE.Vector3(0.45, 5.8, -0.08),
    new THREE.Vector3(0.28, 8.6, 0.05),
  ]);
  const palmTrunkGeo = new THREE.TubeGeometry(trunkCurve, 10, 0.24, 7, false);
  const frondGeo = buildArchedPalmFrondGeometry();
  const crownNodeGeo = new THREE.SphereGeometry(0.42, 8, 6);
  disposables.push(palmTrunkGeo, frondGeo, crownNodeGeo);

  const palmCoords: Array<[number, number, number]> = [
    [-7.8, 18.5, 1.0],
    [8.2, 16.0, 1.08],
    [-9.5, 4.5, 0.94],
    [9.8, 2.2, 1.12],
    [-7.6, -12.0, 1.05],
    [8.6, -13.5, 0.96],
    [13.8, 29.5, 1.02],
    [18.2, -14.5, 1.08],
    [-25.5, -10.5, 1.12],
    [52.0, 18.0, 1.06],
  ];

  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2;
    const radius = 34 + pseudoRand(i + 5) * 48;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    if (!nearLandmark(tx, tz)) {
      palmCoords.push([tx, tz, 0.88 + pseudoRand(i + 99) * 0.4]);
    }
  }

  for (let idx = 0; idx < palmCoords.length; idx++) {
    const [tx, tz, scale] = palmCoords[idx];
    const ty = getTerrainHeightAt(tx, tz);
    const tree = new THREE.Group();
    tree.position.set(tx, ty, tz);
    tree.rotation.y = pseudoRand(idx * 7 + 3) * Math.PI * 2;
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(palmTrunkGeo, materials.palmTrunk);
    trunk.castShadow = idx < 12;
    tree.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(0.28, 8.5, 0.05);
    crown.add(new THREE.Mesh(crownNodeGeo, materials.palmTrunk));

    for (let f = 0; f < 9; f++) {
      const frond = new THREE.Mesh(frondGeo, materials.palmFrond);
      frond.rotation.y = (f / 9) * Math.PI * 2 + pseudoRand(f + idx) * 0.22;
      frond.rotation.z = f % 2 === 0 ? 0.14 : -0.06;
      crown.add(frond);
    }
    tree.add(crown);
    group.add(tree);
    circleObstacles.push({ id: `palm_tree_${idx}`, x: tx, z: tz, radius: 0.42 * scale });
  }

  // 2. Banana Tree Clumps near village houses & gardens
  const bananaStemGeo = new THREE.CylinderGeometry(0.11, 0.16, 2.3, 6);
  const bananaLeafGeo = new THREE.PlaneGeometry(0.75, 1.9);
  bananaLeafGeo.translate(0, 0.95, 0);
  disposables.push(bananaStemGeo, bananaLeafGeo);
  for (const [bx, bz] of [
    [-19.5, 11.2],
    [11.2, 11.5],
    [-6.5, -1.5],
    [20.5, 14.5],
  ]) {
    const by = getTerrainHeightAt(bx, bz);
    const banana = new THREE.Group();
    banana.position.set(bx, by, bz);
    const stem = new THREE.Mesh(bananaStemGeo, materials.bamboo);
    stem.position.y = 1.15;
    banana.add(stem);
    for (let l = 0; l < 6; l++) {
      const leaf = new THREE.Mesh(bananaLeafGeo, materials.palmFrond);
      leaf.position.y = 2.15;
      leaf.rotation.y = (l / 6) * Math.PI * 2;
      leaf.rotation.x = 0.85;
      banana.add(leaf);
    }
    group.add(banana);
    circleObstacles.push({ id: `banana_${bx}`, x: bx, z: bz, radius: 0.55 });
  }

  // 3. Bamboo Forest Grove (InstancedMesh along western & southern trails)
  const bambooCulmGeo = new THREE.CylinderGeometry(0.055, 0.07, 7.2, 6);
  bambooCulmGeo.translate(0, 3.6, 0);
  disposables.push(bambooCulmGeo);

  const bambooCount = 120;
  const bambooMesh = new THREE.InstancedMesh(bambooCulmGeo, materials.bamboo, bambooCount);
  const dummy = new THREE.Object3D();
  let bPlaced = 0;

  for (let i = 0; i < 240 && bPlaced < bambooCount; i++) {
    // Cluster around western bamboo forest (-32..-20, 12..32) & NE edge
    const clusterA = i % 2 === 0;
    const bx = clusterA ? -31 + (pseudoRand(i + 10) - 0.5) * 16 : -22 + (pseudoRand(i + 14) - 0.5) * 18;
    const bz = clusterA ? 22 + (pseudoRand(i + 12) - 0.5) * 18 : -44 + (pseudoRand(i + 16) - 0.5) * 14;
    if (nearLandmark(bx, bz)) continue;
    const by = getTerrainHeightAt(bx, bz);
    dummy.position.set(bx, by - 0.1, bz);
    dummy.rotation.set(
      (pseudoRand(i + 22) - 0.5) * 0.14,
      pseudoRand(i + 24) * Math.PI * 2,
      (pseudoRand(i + 26) - 0.5) * 0.14,
    );
    const sc = 0.8 + pseudoRand(i + 28) * 0.45;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    bambooMesh.setMatrixAt(bPlaced, dummy.matrix);
    bPlaced++;
  }
  bambooMesh.count = bPlaced;
  bambooMesh.instanceMatrix.needsUpdate = true;
  bambooMesh.computeBoundingSphere();
  group.add(bambooMesh);

  // 4. Haunted & Ancient Forest Canopy Trees + Mossy Boulders + Fallen Logs
  const canopyTrunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 7.5, 7);
  canopyTrunkGeo.translate(0, 3.75, 0);
  const canopyCrownGeo = new THREE.IcosahedronGeometry(2.35, 1);
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const logGeo = new THREE.CylinderGeometry(0.24, 0.3, 4.4, 7);
  logGeo.rotateZ(Math.PI / 2);
  disposables.push(canopyTrunkGeo, canopyCrownGeo, rockGeo, logGeo);

  const canopyPositions: Array<[number, number]> = [
    [-12.5, -56],
    [20.5, -58],
    [-10, -74],
    [18, -74],
  ];
  for (let i = 0; i < 34; i++) {
    const angle = (i / 34) * Math.PI * 2 + 0.15;
    const dist = 54 + pseudoRand(i + 71) * 32;
    canopyPositions.push([Math.cos(angle) * dist, Math.sin(angle) * dist]);
  }

  for (let i = 0; i < canopyPositions.length; i++) {
    const [fx, fz] = canopyPositions[i];
    if (nearLandmark(fx, fz)) continue;
    const fy = getTerrainHeightAt(fx, fz);

    const fTree = new THREE.Group();
    fTree.position.set(fx, fy, fz);
    fTree.rotation.y = pseudoRand(i + 91) * Math.PI * 2;
    const trunk = new THREE.Mesh(canopyTrunkGeo, materials.palmTrunk);
    fTree.add(trunk);

    const c1 = new THREE.Mesh(canopyCrownGeo, materials.palmFrond);
    c1.position.set(0, 7.7, 0);
    c1.scale.set(1.25, 0.82, 1.25);
    fTree.add(c1);

    const c2 = new THREE.Mesh(canopyCrownGeo, materials.palmFrond);
    c2.position.set(-1.35, 6.7, 0.85);
    c2.scale.set(0.85, 0.7, 0.85);
    fTree.add(c2);

    const c3 = new THREE.Mesh(canopyCrownGeo, materials.palmFrond);
    c3.position.set(1.25, 6.9, -0.75);
    c3.scale.set(0.92, 0.75, 0.92);
    fTree.add(c3);

    group.add(fTree);
    circleObstacles.push({ id: `forest_canopy_${i}`, x: fx, z: fz, radius: 0.65 });
  }

  for (let r = 0; r < 18; r++) {
    const ang = pseudoRand(r + 801) * Math.PI * 2;
    const dist = 22 + pseudoRand(r + 802) * 58;
    const rx = Math.cos(ang) * dist;
    const rz = Math.sin(ang) * dist;
    if (nearLandmark(rx, rz)) continue;
    const ry = getTerrainHeightAt(rx, rz);
    const rock = new THREE.Mesh(rockGeo, materials.mossyStone);
    rock.position.set(rx, ry + 0.3, rz);
    rock.rotation.set(r, r * 0.7, 0);
    rock.scale.set(1.1, 0.68, 0.95);
    group.add(rock);
    circleObstacles.push({ id: `forest_rock_${r}`, x: rx, z: rz, radius: 0.95 });
  }

  // 5. Instanced Multi-Blade Grass Clumps across countryside
  const clumpGeo = buildGrassClumpGeometry();
  const clumpMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  disposables.push(clumpGeo, clumpMat);

  const tuftCount = 640;
  const tufts = new THREE.InstancedMesh(clumpGeo, clumpMat, tuftCount);
  const baseTint = new THREE.Color(0x283a1f);
  const tint = new THREE.Color();

  let placed = 0;
  for (let i = 0; i < 1600 && placed < tuftCount; i++) {
    const angle = pseudoRand(i * 3 + 1) * Math.PI * 2;
    const dist = 4.2 + pseudoRand(i * 5 + 2) * 78;
    const gx = Math.cos(angle) * dist;
    const gz = Math.sin(angle) * dist;
    if (nearLandmark(gx, gz)) continue;

    const gy = getTerrainHeightAt(gx, gz);
    dummy.position.set(gx, gy - 0.02, gz);
    dummy.rotation.set(
      (pseudoRand(i + 11) - 0.5) * 0.18,
      pseudoRand(i + 17) * Math.PI * 2,
      (pseudoRand(i + 23) - 0.5) * 0.18,
    );
    const s = 0.8 + pseudoRand(i + 31) * 0.9;
    dummy.scale.set(s, s * (0.85 + pseudoRand(i + 37) * 0.55), s);
    dummy.updateMatrix();
    tufts.setMatrixAt(placed, dummy.matrix);

    tint.copy(baseTint).offsetHSL(
      (pseudoRand(i + 41) - 0.5) * 0.04,
      0,
      (pseudoRand(i + 43) - 0.5) * 0.06,
    );
    tufts.setColorAt(placed, tint);
    placed++;
  }
  tufts.count = placed;
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  tufts.computeBoundingSphere();
  group.add(tufts);

  // 6. Ambient Fireflies hovering across village, rice paddies, and forest trails
  const fireflyCount = 64;
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflyBase: Array<{ x: number; y: number; z: number; phase: number }> = [];
  for (let i = 0; i < fireflyCount; i++) {
    const fx = (pseudoRand(i + 201) - 0.5) * 95;
    const fz = (pseudoRand(i + 307) - 0.5) * 95;
    const fy = getTerrainHeightAt(fx, fz) + 0.75 + pseudoRand(i + 409) * 1.8;
    fireflyBase.push({ x: fx, y: fy, z: fz, phase: pseudoRand(i + 503) * Math.PI * 2 });
    fireflyPositions[i * 3] = fx;
    fireflyPositions[i * 3 + 1] = fy;
    fireflyPositions[i * 3 + 2] = fz;
  }

  const fireflyGeo = new THREE.BufferGeometry();
  const fireflyAttr = new THREE.BufferAttribute(fireflyPositions, 3);
  fireflyGeo.setAttribute('position', fireflyAttr);
  const fireflyMat = new THREE.PointsMaterial({
    color: 0xe6f28a,
    map: textures.fireflyGlow,
    size: 0.3,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(fireflyGeo, fireflyMat);
  group.add(new THREE.Points(fireflyGeo, fireflyMat));

  scene.add(group);

  return {
    group,
    circleObstacles,
    update: (elapsed: number) => {
      for (let i = 0; i < fireflyCount; i++) {
        const b = fireflyBase[i];
        fireflyPositions[i * 3] = b.x + Math.sin(elapsed * 0.65 + b.phase) * 0.55;
        fireflyPositions[i * 3 + 1] = b.y + Math.sin(elapsed * 1.25 + b.phase * 1.7) * 0.28;
        fireflyPositions[i * 3 + 2] = b.z + Math.cos(elapsed * 0.58 + b.phase) * 0.55;
      }
      fireflyAttr.needsUpdate = true;
    },
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
