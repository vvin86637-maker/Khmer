import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attachWindSwayShader, type KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { ProceduralTextureSet } from '../textures/ProceduralTextures';
import type { CircleObstacle } from '../systems/terrainMath';
import { getNearestRoadDistance, getRiverCenterX, getTerrainHeightAt } from '../systems/terrainMath';

export interface FoliageHandle {
  group: THREE.Group;
  circleObstacles: CircleObstacle[];
  update: (elapsed: number, daylightFactor?: number) => void;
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
    const h = 0.42 + (b % 3) * 0.16;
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
    if (getNearestRoadDistance(x, z) < 2.7) return true;
    if (Math.abs(x - getRiverCenterX(z)) < 5.4) return true;
    if (Math.hypot(x - 44, z - 26) < 13.8) return true; // Lake
    if (x > 34 && x < 82 && z > -38 && z < 14) return true; // Expanded rice fields
    if (Math.hypot(x - 1.6, z + 6.2) < 6.8) return true; // Hero house
    if (Math.hypot(x + 15.5, z - 5.5) < 6.0) return true; // West house
    if (Math.hypot(x - 15.5, z - 6.5) < 7.0) return true; // East house
    if (Math.hypot(x + 18.5, z + 18.5) < 6.5) return true; // NW Weaver's house
    if (Math.hypot(x - 14.5, z + 18.5) < 6.5) return true; // NE Elder's house
    if (Math.hypot(x - 18.5, z - 36.0) < 6.5) return true; // SE Fisherman's house
    if (Math.hypot(x - 11.5, z - 24.5) < 8.5) return true; // Marketplace
    if (Math.hypot(x + 38, z + 34) < 14.8) return true; // Pagoda
    if (Math.hypot(x - 4, z + 60) < 15.0) return true; // Temple
    if (Math.hypot(x + 62, z + 48) < 12.5) return true; // Jungle Temple
    if (Math.hypot(x + 48, z - 8) < 13.5) return true; // School
    if (Math.hypot(x - 48, z - 54) < 13.5) return true; // Abandoned Hospital
    if (Math.hypot(x + 36, z - 48) < 14.0) return true; // Expanded Cemetery
    if (Math.hypot(x + 26, z - 34) < 4.5) return true; // South cave mouth
    if (Math.hypot(x + 48, z + 15) < 4.8) return true; // West hidden cave mouth
    if (Math.hypot(x - 68, z + 42) < 8.0) return true; // Secret hollow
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
    [35.0, 52.0, 1.04],
    [-24.0, -32.0, 1.02],
  ];

  for (let i = 0; i < 62; i++) {
    const angle = (i / 62) * Math.PI * 2;
    const radius = 34 + pseudoRand(i + 5) * 72;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    if (!nearLandmark(tx, tz)) {
      palmCoords.push([tx, tz, 0.88 + pseudoRand(i + 99) * 0.42]);
    }
  }

  const treeMatrixHelper = new THREE.Object3D();
  const childMatrixHelper = new THREE.Object3D();
  const frondMatrixHelper = new THREE.Object3D();
  const combinedMat = new THREE.Matrix4();

  const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, materials.palmTrunk, palmCoords.length);
  palmTrunks.castShadow = true;
  const palmCrowns = new THREE.InstancedMesh(crownNodeGeo, materials.palmTrunk, palmCoords.length);
  const palmFronds = new THREE.InstancedMesh(frondGeo, materials.palmFrond, palmCoords.length * 9);

  let palmFrondIndex = 0;
  for (let idx = 0; idx < palmCoords.length; idx++) {
    const [tx, tz, scale] = palmCoords[idx];
    const ty = getTerrainHeightAt(tx, tz);
    treeMatrixHelper.position.set(tx, ty, tz);
    treeMatrixHelper.rotation.set(0, pseudoRand(idx * 7 + 3) * Math.PI * 2, 0);
    treeMatrixHelper.scale.setScalar(scale);
    treeMatrixHelper.updateMatrix();

    palmTrunks.setMatrixAt(idx, treeMatrixHelper.matrix);

    childMatrixHelper.position.set(0.28, 8.5, 0.05);
    childMatrixHelper.rotation.set(0, 0, 0);
    childMatrixHelper.scale.setScalar(1);
    childMatrixHelper.updateMatrix();
    combinedMat.multiplyMatrices(treeMatrixHelper.matrix, childMatrixHelper.matrix);
    palmCrowns.setMatrixAt(idx, combinedMat);

    for (let f = 0; f < 9; f++) {
      frondMatrixHelper.position.set(0.28, 8.5, 0.05);
      frondMatrixHelper.rotation.set(
        0,
        (f / 9) * Math.PI * 2 + pseudoRand(f + idx) * 0.22,
        f % 2 === 0 ? 0.14 : -0.06,
      );
      frondMatrixHelper.scale.setScalar(1);
      frondMatrixHelper.updateMatrix();
      combinedMat.multiplyMatrices(treeMatrixHelper.matrix, frondMatrixHelper.matrix);
      palmFronds.setMatrixAt(palmFrondIndex++, combinedMat);
    }

    circleObstacles.push({ id: `palm_tree_${idx}`, x: tx, z: tz, radius: 0.42 * scale });
  }
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  palmFronds.instanceMatrix.needsUpdate = true;
  palmTrunks.computeBoundingSphere();
  palmCrowns.computeBoundingSphere();
  palmFronds.computeBoundingSphere();
  group.add(palmTrunks, palmCrowns, palmFronds);

  // 2. Banana Tree Clumps near village houses & gardens (InstancedMesh)
  const bananaStemGeo = new THREE.CylinderGeometry(0.11, 0.16, 2.3, 6);
  const bananaLeafGeo = new THREE.PlaneGeometry(0.75, 1.9);
  bananaLeafGeo.translate(0, 0.95, 0);
  disposables.push(bananaStemGeo, bananaLeafGeo);
  const bananaCoords: ReadonlyArray<[number, number]> = [
    [-19.5, 11.2],
    [11.2, 11.5],
    [-6.5, -1.5],
    [20.5, 14.5],
    [-23.5, -16.5],
    [19.5, -16.0],
    [14.0, 39.0],
  ];
  const bananaStems = new THREE.InstancedMesh(bananaStemGeo, materials.bamboo, bananaCoords.length);
  const bananaLeaves = new THREE.InstancedMesh(
    bananaLeafGeo,
    materials.palmFrond,
    bananaCoords.length * 6,
  );
  let bananaLeafIdx = 0;
  for (let bIdx = 0; bIdx < bananaCoords.length; bIdx++) {
    const [bx, bz] = bananaCoords[bIdx];
    const by = getTerrainHeightAt(bx, bz);
    treeMatrixHelper.position.set(bx, by, bz);
    treeMatrixHelper.rotation.set(0, 0, 0);
    treeMatrixHelper.scale.setScalar(1);
    treeMatrixHelper.updateMatrix();

    childMatrixHelper.position.set(0, 1.15, 0);
    childMatrixHelper.rotation.set(0, 0, 0);
    childMatrixHelper.scale.setScalar(1);
    childMatrixHelper.updateMatrix();
    combinedMat.multiplyMatrices(treeMatrixHelper.matrix, childMatrixHelper.matrix);
    bananaStems.setMatrixAt(bIdx, combinedMat);

    for (let l = 0; l < 6; l++) {
      childMatrixHelper.position.set(0, 2.15, 0);
      childMatrixHelper.rotation.set(0.85, (l / 6) * Math.PI * 2, 0);
      childMatrixHelper.scale.setScalar(1);
      childMatrixHelper.updateMatrix();
      combinedMat.multiplyMatrices(treeMatrixHelper.matrix, childMatrixHelper.matrix);
      bananaLeaves.setMatrixAt(bananaLeafIdx++, combinedMat);
    }
    circleObstacles.push({ id: `banana_${bx}_${bz}`, x: bx, z: bz, radius: 0.55 });
  }
  bananaStems.instanceMatrix.needsUpdate = true;
  bananaLeaves.instanceMatrix.needsUpdate = true;
  bananaStems.computeBoundingSphere();
  bananaLeaves.computeBoundingSphere();
  group.add(bananaStems, bananaLeaves);

  // 3. Expanded Bamboo Forest Groves (InstancedMesh)
  const bambooCulmGeo = new THREE.CylinderGeometry(0.055, 0.07, 7.6, 6);
  bambooCulmGeo.translate(0, 3.8, 0);
  disposables.push(bambooCulmGeo);

  const bambooMat = materials.bamboo.clone();
  attachWindSwayShader(bambooMat, materials.windUniforms, 0.055, 1.35, 0.25);
  disposables.push(bambooMat);

  const bambooCount = 190;
  const bambooMesh = new THREE.InstancedMesh(bambooCulmGeo, bambooMat, bambooCount);
  const dummy = new THREE.Object3D();
  let bPlaced = 0;

  for (let i = 0; i < 360 && bPlaced < bambooCount; i++) {
    const zonePick = i % 3;
    const bx =
      zonePick === 0
        ? -32 + (pseudoRand(i + 10) - 0.5) * 18
        : zonePick === 1
          ? -28 + (pseudoRand(i + 14) - 0.5) * 24
          : -55 + (pseudoRand(i + 18) - 0.5) * 18;
    const bz =
      zonePick === 0
        ? 22 + (pseudoRand(i + 12) - 0.5) * 18
        : zonePick === 1
          ? -52 + (pseudoRand(i + 16) - 0.5) * 16
          : -24 + (pseudoRand(i + 20) - 0.5) * 18;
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

  // 4. Dense Tropical Forest Canopy Trees (InstancedMesh trunks, crowns, hanging vines & rocks)
  const canopyTrunkGeo = new THREE.CylinderGeometry(0.34, 0.62, 8.2, 7);
  canopyTrunkGeo.translate(0, 4.1, 0);
  const canopyCrownGeo = new THREE.IcosahedronGeometry(2.55, 1);
  const vineGeo = new THREE.CylinderGeometry(0.025, 0.035, 3.8, 5);
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  disposables.push(canopyTrunkGeo, canopyCrownGeo, vineGeo, rockGeo);

  const canopyPositions: Array<[number, number]> = [
    [-12.5, -56],
    [20.5, -58],
    [-10, -74],
    [18, -74],
    [-54, -62],
    [-74, -40],
    [76, -34],
    [74, -52],
    [66, 48],
    [62, 66],
  ];
  for (let i = 0; i < 66; i++) {
    const angle = (i / 66) * Math.PI * 2 + 0.15;
    const dist = 58 + pseudoRand(i + 71) * 52;
    canopyPositions.push([Math.cos(angle) * dist, Math.sin(angle) * dist]);
  }

  const validCanopies: Array<{ idx: number; x: number; z: number }> = [];
  for (let i = 0; i < canopyPositions.length; i++) {
    const [fx, fz] = canopyPositions[i];
    if (!nearLandmark(fx, fz)) {
      validCanopies.push({ idx: i, x: fx, z: fz });
    }
  }

  const canopyTrunks = new THREE.InstancedMesh(
    canopyTrunkGeo,
    materials.palmTrunk,
    Math.max(1, validCanopies.length),
  );
  const canopyCrowns = new THREE.InstancedMesh(
    canopyCrownGeo,
    materials.palmFrond,
    Math.max(1, validCanopies.length * 3),
  );
  const vineCountMax = validCanopies.filter((c) => c.idx % 3 === 0).length;
  const canopyVines = new THREE.InstancedMesh(
    vineGeo,
    materials.bamboo,
    Math.max(1, vineCountMax),
  );

  let cTrunkIdx = 0;
  let cCrownIdx = 0;
  let cVineIdx = 0;
  for (let k = 0; k < validCanopies.length; k++) {
    const { idx: origIdx, x: fx, z: fz } = validCanopies[k];
    const fy = getTerrainHeightAt(fx, fz);

    treeMatrixHelper.position.set(fx, fy, fz);
    treeMatrixHelper.rotation.set(0, pseudoRand(origIdx + 91) * Math.PI * 2, 0);
    treeMatrixHelper.scale.setScalar(0.92 + pseudoRand(origIdx + 97) * 0.36);
    treeMatrixHelper.updateMatrix();
    canopyTrunks.setMatrixAt(cTrunkIdx++, treeMatrixHelper.matrix);

    childMatrixHelper.position.set(0, 8.3, 0);
    childMatrixHelper.rotation.set(0, 0, 0);
    childMatrixHelper.scale.set(1.3, 0.84, 1.3);
    childMatrixHelper.updateMatrix();
    combinedMat.multiplyMatrices(treeMatrixHelper.matrix, childMatrixHelper.matrix);
    canopyCrowns.setMatrixAt(cCrownIdx++, combinedMat);

    childMatrixHelper.position.set(-1.45, 7.1, 0.9);
    childMatrixHelper.scale.set(0.9, 0.72, 0.9);
    childMatrixHelper.updateMatrix();
    combinedMat.multiplyMatrices(treeMatrixHelper.matrix, childMatrixHelper.matrix);
    canopyCrowns.setMatrixAt(cCrownIdx++, combinedMat);

    childMatrixHelper.position.set(1.35, 7.3, -0.8);
    childMatrixHelper.scale.set(0.95, 0.76, 0.95);
    childMatrixHelper.updateMatrix();
    combinedMat.multiplyMatrices(treeMatrixHelper.matrix, childMatrixHelper.matrix);
    canopyCrowns.setMatrixAt(cCrownIdx++, combinedMat);

    if (origIdx % 3 === 0) {
      childMatrixHelper.position.set(1.2, 4.9, 0.4);
      childMatrixHelper.scale.setScalar(1);
      childMatrixHelper.updateMatrix();
      combinedMat.multiplyMatrices(treeMatrixHelper.matrix, childMatrixHelper.matrix);
      canopyVines.setMatrixAt(cVineIdx++, combinedMat);
    }

    circleObstacles.push({ id: `forest_canopy_${origIdx}`, x: fx, z: fz, radius: 0.7 });
  }
  canopyTrunks.count = cTrunkIdx;
  canopyCrowns.count = cCrownIdx;
  canopyVines.count = cVineIdx;
  canopyTrunks.instanceMatrix.needsUpdate = true;
  canopyCrowns.instanceMatrix.needsUpdate = true;
  canopyVines.instanceMatrix.needsUpdate = true;
  canopyTrunks.computeBoundingSphere();
  canopyCrowns.computeBoundingSphere();
  canopyVines.computeBoundingSphere();
  group.add(canopyTrunks, canopyCrowns);
  if (cVineIdx > 0) group.add(canopyVines);

  const forestRocks = new THREE.InstancedMesh(rockGeo, materials.mossyStone, 28);
  let rockPlaced = 0;
  for (let r = 0; r < 28; r++) {
    const ang = pseudoRand(r + 801) * Math.PI * 2;
    const dist = 24 + pseudoRand(r + 802) * 80;
    const rx = Math.cos(ang) * dist;
    const rz = Math.sin(ang) * dist;
    if (nearLandmark(rx, rz)) continue;
    const ry = getTerrainHeightAt(rx, rz);
    dummy.position.set(rx, ry + 0.3, rz);
    dummy.rotation.set(r, r * 0.7, 0);
    dummy.scale.set(1.1, 0.68, 0.95);
    dummy.updateMatrix();
    forestRocks.setMatrixAt(rockPlaced++, dummy.matrix);
    circleObstacles.push({ id: `forest_rock_${r}`, x: rx, z: rz, radius: 0.95 });
  }
  forestRocks.count = rockPlaced;
  forestRocks.instanceMatrix.needsUpdate = true;
  forestRocks.computeBoundingSphere();
  if (rockPlaced > 0) group.add(forestRocks);

  // 5. Wind-Reactive Instanced Grass Clumps across the expanded countryside (GPU shader sway!)
  const clumpGeo = buildGrassClumpGeometry();
  const clumpMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  attachWindSwayShader(clumpMat, materials.windUniforms, 0.14, 2.55, 1.55);
  disposables.push(clumpGeo, clumpMat);

  const tuftCount = 1120;
  const tufts = new THREE.InstancedMesh(clumpGeo, clumpMat, tuftCount);
  const baseTint = new THREE.Color(0x283a1f);
  const tint = new THREE.Color();

  let placed = 0;
  for (let i = 0; i < 2800 && placed < tuftCount; i++) {
    const angle = pseudoRand(i * 3 + 1) * Math.PI * 2;
    const dist = 4.2 + pseudoRand(i * 5 + 2) * 102;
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
    const s = 0.8 + pseudoRand(i + 31) * 0.95;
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

  // 6. Ambient Fireflies hovering across village, rice paddies, and forest trails (fade in dusk/night)
  const fireflyCount = 84;
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflyBase: Array<{ x: number; y: number; z: number; phase: number }> = [];
  for (let i = 0; i < fireflyCount; i++) {
    const fx = (pseudoRand(i + 201) - 0.5) * 140;
    const fz = (pseudoRand(i + 307) - 0.5) * 140;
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
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  group.add(fireflies);

  scene.add(group);

  return {
    group,
    circleObstacles,
    update: (elapsed: number, daylightFactor = 0) => {
      const nightVis = Math.max(0.05, 1 - daylightFactor * 1.25);
      fireflies.visible = nightVis > 0.08;
      fireflyMat.opacity = 0.85 * nightVis;
      if (fireflies.visible) {
        for (let i = 0; i < fireflyCount; i++) {
          const b = fireflyBase[i];
          fireflyPositions[i * 3] = b.x + Math.sin(elapsed * 0.65 + b.phase) * 0.55;
          fireflyPositions[i * 3 + 1] = b.y + Math.sin(elapsed * 1.25 + b.phase * 1.7) * 0.28;
          fireflyPositions[i * 3 + 2] = b.z + Math.cos(elapsed * 0.58 + b.phase) * 0.55;
        }
        fireflyAttr.needsUpdate = true;
      }
    },
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
