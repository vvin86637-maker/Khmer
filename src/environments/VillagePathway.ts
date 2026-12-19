import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { CircleObstacle } from '../systems/terrainMath';
import { getPathCenterX, getTerrainHeightAt } from '../systems/terrainMath';

export interface VillagePathwayHandle {
  group: THREE.Group;
  circleObstacles: CircleObstacle[];
  dispose: () => void;
}

function buildTrailRibbon(
  points: Array<[number, number]>,
  halfWidth: number,
  material: THREE.Material,
  yOffset = 0.035,
): { mesh: THREE.Mesh; geometry: THREE.BufferGeometry } {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < points.length; i++) {
    const [cx, cz] = points[i];
    const [nx, nz] = points[Math.min(points.length - 1, i + 1)];
    const [px, pz] = points[Math.max(0, i - 1)];
    let tx = nx - px;
    let tz = nz - pz;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const perpX = -tz;
    const perpZ = tx;

    const lx = cx + perpX * halfWidth;
    const lz = cz + perpZ * halfWidth;
    const rx = cx - perpX * halfWidth;
    const rz = cz - perpZ * halfWidth;

    positions.push(lx, getTerrainHeightAt(lx, lz) + yOffset, lz);
    positions.push(rx, getTerrainHeightAt(rx, rz) + yOffset, rz);

    const v = i * 0.65;
    uvs.push(0, v);
    uvs.push(1, v);

    if (i < points.length - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return { mesh, geometry };
}

function sampleLinearPath(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  steps: number,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([THREE.MathUtils.lerp(ax, bx, t), THREE.MathUtils.lerp(az, bz, t)]);
  }
  return pts;
}

export function createVillagePathway(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): VillagePathwayHandle {
  const group = new THREE.Group();
  group.name = 'ConnectedRoadsAndTrails';
  const disposables: THREE.BufferGeometry[] = [];
  const circleObstacles: CircleObstacle[] = [];

  // 1. Primary winding Village Laterite Road (south entrance -> hero house hub)
  const mainRoadPts: Array<[number, number]> = [];
  for (let i = 0; i <= 48; i++) {
    const z = THREE.MathUtils.lerp(37, -14, i / 48);
    mainRoadPts.push([getPathCenterX(z), z]);
  }
  const mainRoad = buildTrailRibbon(mainRoadPts, 1.72, materials.pathway);
  disposables.push(mainRoad.geometry);
  group.add(mainRoad.mesh);

  // 2. Interconnected country trails linking all original & expanded regions
  const trailDefinitions: Array<{
    pts: Array<[number, number]>;
    width: number;
    mat: THREE.Material;
  }> = [
    // Village hub NW -> Weaver's House -> Buddhist Pagoda
    { pts: sampleLinearPath(0, -14, -18.5, -18.5, 12), width: 1.4, mat: materials.pathway },
    { pts: sampleLinearPath(-18.5, -18.5, -34, -31, 12), width: 1.4, mat: materials.pathway },
    // Pagoda NW deep forest trail -> Ancient Jungle Temple (Prasat Prei)
    { pts: sampleLinearPath(-38, -34, -62, -48, 16), width: 1.25, mat: materials.sandstone },
    // Village hub NE -> Elder's House -> Upper River Bridge -> North Rice & Secret Hollow
    { pts: sampleLinearPath(0, -14, 14.5, -18.5, 10), width: 1.35, mat: materials.pathway },
    { pts: sampleLinearPath(14.5, -18.5, 18.8, -28, 8), width: 1.25, mat: materials.pathway },
    { pts: sampleLinearPath(31.2, -28, 48, -32, 12), width: 1.2, mat: materials.pathway },
    { pts: sampleLinearPath(48, -32, 68, -42, 14), width: 1.1, mat: materials.pathway },
    // Village hub North -> Ancient Khmer Temple Ruins
    { pts: sampleLinearPath(0, -14, 4, -54, 22), width: 1.5, mat: materials.sandstone },
    // Secret forest trail: Pagoda rear -> Ancient Temple
    { pts: sampleLinearPath(-30, -39, -2, -57, 16), width: 1.05, mat: materials.pathway },
    // Village West -> Abandoned House -> School -> Hidden Bamboo Cave
    { pts: sampleLinearPath(-1.5, 6, -46, 8, 22), width: 1.35, mat: materials.pathway },
    { pts: sampleLinearPath(-44, 6, -48, -14, 12), width: 1.1, mat: materials.pathway },
    // Village East -> North Bridge approach -> Rice Fields
    { pts: sampleLinearPath(2.5, -2, 21.5, -2, 10), width: 1.3, mat: materials.pathway },
    { pts: sampleLinearPath(32.5, -2, 46, -8, 10), width: 1.2, mat: materials.pathway },
    { pts: sampleLinearPath(46, -8, 66, -14, 12), width: 1.1, mat: materials.pathway },
    // Marketplace -> Fisherman's House & South Bridge -> Lake & Abandoned Hospital
    { pts: sampleLinearPath(1.5, 20, 25.5, 22, 14), width: 1.35, mat: materials.pathway },
    { pts: sampleLinearPath(12, 23, 18.5, 36, 10), width: 1.2, mat: materials.pathway },
    { pts: sampleLinearPath(36.5, 22, 44, 14, 8), width: 1.15, mat: materials.pathway },
    { pts: sampleLinearPath(37, 22, 36, 40, 12), width: 1.35, mat: materials.pathway },
    { pts: sampleLinearPath(36, 40, 46, 48, 10), width: 1.4, mat: materials.pathway },
    // South Entrance -> Mysterious Well -> Cave Mouth & Expanded Old Cemetery
    { pts: sampleLinearPath(-1, 28, -19, 41, 12), width: 1.25, mat: materials.pathway },
    { pts: sampleLinearPath(-19, 41, -35, 45, 10), width: 1.2, mat: materials.pathway },
    { pts: sampleLinearPath(-34, 45, -39, 54, 8), width: 1.15, mat: materials.pathway },
    { pts: sampleLinearPath(-19, 41, -25.5, 34.5, 8), width: 1.05, mat: materials.pathway },
  ];

  for (const t of trailDefinitions) {
    const built = buildTrailRibbon(t.pts, t.width, t.mat);
    disposables.push(built.geometry);
    group.add(built.mesh);
  }

  // 3. Stone kerb markers along the primary village approach
  const stoneGeo = new THREE.DodecahedronGeometry(0.22, 0);
  disposables.push(stoneGeo);
  const stoneCount = 44;
  const stones = new THREE.InstancedMesh(stoneGeo, materials.darkStiltTimber, stoneCount);
  stones.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < stoneCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 35 - Math.floor(i / 2) * 1.9;
    const cx = getPathCenterX(z);
    const x = cx + side * (1.76 + ((i * 17) % 5) * 0.06);
    const y = getTerrainHeightAt(x, z) + 0.04;
    dummy.position.set(x, y, z);
    dummy.rotation.set((i % 3) * 0.3, i * 0.8, 0.2);
    dummy.scale.set(1.2, 0.55, 0.9);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.computeBoundingSphere();
  group.add(stones);

  // 4. Wooden Cambodian crossroads signposts to orient exploration naturally
  const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.0, 6);
  const armGeo = new THREE.BoxGeometry(0.95, 0.16, 0.05);
  disposables.push(postGeo, armGeo);

  const signposts: Array<{ x: number; z: number; yawA: number; yawB: number }> = [
    { x: -1.8, z: -12.5, yawA: -0.65, yawB: 0.05 }, // Pagoda NW vs Temple N
    { x: 2.2, z: 18.8, yawA: 1.55, yawB: -0.9 }, // Marketplace/Bridge E vs Well SW
    { x: 37.8, z: 23.6, yawA: -0.7, yawB: 1.15 }, // Lake N vs Hospital S
    { x: -42.5, z: -32.2, yawA: -0.5, yawB: 0.8 }, // Jungle Temple NW vs Pagoda
  ];

  for (let s = 0; s < signposts.length; s++) {
    const sp = signposts[s];
    const sy = getTerrainHeightAt(sp.x, sp.z);
    const postGroup = new THREE.Group();
    postGroup.position.set(sp.x, sy, sp.z);

    const post = new THREE.Mesh(postGeo, materials.darkStiltTimber);
    post.position.y = 1.0;
    post.castShadow = true;
    postGroup.add(post);

    const arm1 = new THREE.Mesh(armGeo, materials.carvedGableWood);
    arm1.position.set(0, 1.72, 0);
    arm1.rotation.y = sp.yawA;
    postGroup.add(arm1);

    const arm2 = new THREE.Mesh(armGeo, materials.carvedGableWood);
    arm2.position.set(0, 1.44, 0);
    arm2.rotation.y = sp.yawB;
    postGroup.add(arm2);

    group.add(postGroup);
    circleObstacles.push({ id: `signpost_${s}`, x: sp.x, z: sp.z, radius: 0.25 });
  }

  scene.add(group);

  return {
    group,
    circleObstacles,
    dispose: () => {
      scene.remove(group);
      disposables.forEach((g) => g.dispose());
    },
  };
}
