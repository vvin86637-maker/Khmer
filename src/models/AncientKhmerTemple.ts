import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface AncientTempleHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  aabbObstacles: AabbObstacle[];
  walkableZones: WalkableZone[];
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createAncientKhmerTemple(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): AncientTempleHandle {
  const tx = 4;
  const tz = -60;
  const baseY = getTerrainHeightAt(tx, tz);

  const group = new THREE.Group();
  group.name = 'AncientKhmerTempleRuins';
  group.position.set(tx, baseY, tz);

  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const lights: THREE.PointLight[] = [];
  const circleObstacles: CircleObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];
  const walkableZones: WalkableZone[] = [];

  // 1. Stepped Laterite & Sandstone Terrace (walkable plinth)
  const terrace1 = new THREE.Mesh(
    track(new THREE.BoxGeometry(18, 0.45, 18)),
    materials.mossyStone,
  );
  terrace1.position.y = 0.22;
  terrace1.receiveShadow = true;
  group.add(terrace1);

  const terrace2 = new THREE.Mesh(
    track(new THREE.BoxGeometry(13.5, 0.4, 13.5)),
    materials.sandstone,
  );
  terrace2.position.y = 0.65;
  terrace2.receiveShadow = true;
  group.add(terrace2);

  // South entry stone stairs leading up onto terrace
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.4, 0.26, 0.7)),
      materials.sandstone,
    );
    step.position.set(0, 0.14 + s * 0.25, 9.2 - s * 0.65);
    group.add(step);
  }

  walkableZones.push({
    id: 'temple_terrace_floor',
    kind: 'interior',
    minX: tx - 6.6,
    maxX: tx + 6.6,
    minZ: tz - 6.2,
    maxZ: tz + 8.8,
    getElevation: (_x, z) => {
      if (z > tz + 6.5) {
        const t = Math.max(0, Math.min(1, (tz + 8.8 - z) / 2.3));
        return THREE.MathUtils.lerp(baseY, baseY + 0.85, t);
      }
      return baseY + 0.85;
    },
  });

  // 2. Original Fictional Stepped Khmer Towers (Prang) — 1 central + 2 flanking ruined towers
  const buildPrangTower = (lx: number, lz: number, scale: number, brokenTop: boolean) => {
    const tower = new THREE.Group();
    tower.position.set(lx, 0.85, lz);
    tower.scale.setScalar(scale);

    const tiers = brokenTop ? 3 : 5;
    for (let t = 0; t < tiers; t++) {
      const w = 3.6 - t * 0.52;
      const h = 1.25 - t * 0.1;
      const tierMesh = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, h, w)),
        t % 2 === 0 ? materials.sandstone : materials.mossyStone,
      );
      tierMesh.position.y = t * 1.05 + h * 0.5;
      tierMesh.castShadow = true;
      tower.add(tierMesh);
    }

    if (!brokenTop) {
      const crown = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.62, 1.35, 8)),
        materials.sandstone,
      );
      crown.position.y = 5.65;
      tower.add(crown);
    }

    group.add(tower);
    aabbObstacles.push({
      id: `temple_prang_${lx}_${lz}`,
      minX: tx + lx - 1.75 * scale,
      maxX: tx + lx + 1.75 * scale,
      minZ: tz + lz - 1.75 * scale,
      maxZ: tz + lz + 1.75 * scale,
    });
  };

  buildPrangTower(-4.5, -1.8, 0.82, true);
  buildPrangTower(4.5, -1.8, 0.82, false);

  // 3. Open Stone Colonnade Corridor leading north toward the Underground Descent
  const pillarGeo = track(new THREE.BoxGeometry(0.55, 3.2, 0.55));
  for (const cx of [-2.1, 2.1]) {
    for (const cz of [4.2, 1.6, -1.0, -3.6]) {
      const pillar = new THREE.Mesh(pillarGeo, materials.sandstone);
      pillar.position.set(cx, 2.45, cz);
      pillar.castShadow = true;
      group.add(pillar);
      circleObstacles.push({
        id: `temple_pillar_${cx}_${cz}`,
        x: tx + cx,
        z: tz + cz,
        radius: 0.4,
      });
    }
  }

  // Carved stone lintel & moss-draped broken archways
  const lintelGeo = track(new THREE.BoxGeometry(4.9, 0.55, 0.72));
  for (const cz of [4.2, -1.0]) {
    const lintel = new THREE.Mesh(lintelGeo, materials.mossyStone);
    lintel.position.set(0, 4.15, cz);
    lintel.rotation.z = cz > 0 ? 0.03 : -0.04;
    group.add(lintel);
  }

  // Overgrown strangler-fig roots gripping the broken west wall
  const rootCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.5, 4.2, -1.8),
    new THREE.Vector3(-5.2, 2.4, -0.6),
    new THREE.Vector3(-5.6, 0.85, 0.8),
    new THREE.Vector3(-6.2, 0.2, 2.1),
  ]);
  const rootMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(rootCurve, 12, 0.14, 6, false)),
    materials.palmTrunk,
  );
  group.add(rootMesh);

  // 4. Descending Stone Staircase into Underground Temple Chamber (local z: -5.5..-14.5)
  const stairFrame = new THREE.Group();
  const wallGeo = track(new THREE.BoxGeometry(0.45, 2.4, 8.8));
  for (const sx of [-1.6, 1.6]) {
    const sw = new THREE.Mesh(wallGeo, materials.mossyStone);
    sw.position.set(sx, 0.1, -9.8);
    stairFrame.add(sw);
  }
  const stepGeo = track(new THREE.BoxGeometry(2.75, 0.24, 0.75));
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const step = new THREE.Mesh(stepGeo, materials.sandstone);
    step.position.set(0, THREE.MathUtils.lerp(0.75, -4.1, t), THREE.MathUtils.lerp(-5.8, -13.8, t));
    stairFrame.add(step);
  }
  group.add(stairFrame);

  // Flickering ancient torch sconces illuminating the temple corridor & stair entrance
  const torchPositions: Array<[number, number, number]> = [
    [-1.95, 2.35, 4.2],
    [1.95, 2.35, -1.0],
    [0, 1.8, -5.8],
  ];
  for (const [lx, ly, lz] of torchPositions) {
    const torch = new THREE.PointLight(0xff7f32, 4.6, 16, 1.55);
    torch.position.set(lx, ly, lz);
    group.add(torch);
    lights.push(torch);
  }

  // Note: the descending stair walkable zone connects baseY + 0.85 down to underground -4.2m
  walkableZones.push({
    id: 'temple_underground_stairs',
    kind: 'underground',
    minX: tx - 1.35,
    maxX: tx + 1.35,
    minZ: tz - 14.2,
    maxZ: tz - 5.5,
    getElevation: (_x, z) => {
      const t = Math.max(0, Math.min(1, (tz - 5.5 - z) / 8.7));
      return THREE.MathUtils.lerp(baseY + 0.85, -4.2, t);
    },
  });

  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    aabbObstacles,
    walkableZones,
    update: (elapsed: number) => {
      for (let i = 0; i < lights.length; i++) {
        lights[i].intensity = 4.4 + Math.sin(elapsed * 6.8 + i * 1.9) * 0.36;
      }
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
