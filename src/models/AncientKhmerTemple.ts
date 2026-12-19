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
  update: (elapsed: number, lanternFactor?: number) => void;
  dispose: () => void;
}

export function createAncientKhmerTemple(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): AncientTempleHandle {
  const tx = 4;
  const tz = -60;
  const baseY = getTerrainHeightAt(tx, tz);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'AncientKhmerTemples';

  const group = new THREE.Group();
  group.name = 'NorthAncientTempleRuins';
  group.position.set(tx, baseY, tz);
  rootGroup.add(group);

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

  // South entry stone stairs + Naga stone balustrades
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.4, 0.26, 0.7)),
      materials.sandstone,
    );
    step.position.set(0, 0.14 + s * 0.25, 9.2 - s * 0.65);
    group.add(step);
  }
  const nagaBodyGeo = track(new THREE.BoxGeometry(0.32, 0.45, 3.0));
  const nagaHoodGeo = track(new THREE.CylinderGeometry(0.42, 0.22, 0.95, 7));
  for (const nx of [-1.95, 1.95]) {
    const body = new THREE.Mesh(nagaBodyGeo, materials.mossyStone);
    body.position.set(nx, 0.58, 8.2);
    group.add(body);
    const hood = new THREE.Mesh(nagaHoodGeo, materials.sandstone);
    hood.position.set(nx, 0.96, 9.6);
    hood.scale.set(1.1, 1, 0.45);
    group.add(hood);
    circleObstacles.push({ id: `temple_naga_${nx}`, x: tx + nx, z: tz + 9.4, radius: 0.48 });
  }

  // Outer South Gopura Gateway Pillars
  const gopuraPostGeo = track(new THREE.BoxGeometry(0.85, 3.6, 0.85));
  for (const gx of [-2.4, 2.4]) {
    const post = new THREE.Mesh(gopuraPostGeo, materials.sandstone);
    post.position.set(gx, 1.8, 11.4);
    post.castShadow = true;
    group.add(post);
    circleObstacles.push({ id: `temple_gopura_${gx}`, x: tx + gx, z: tz + 11.4, radius: 0.52 });
  }
  const gopuraArch = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.2, 0.7, 1.0)),
    materials.mossyStone,
  );
  gopuraArch.position.set(0, 3.85, 11.4);
  group.add(gopuraArch);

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

  // 2. Original Fictional Stepped Khmer Towers (Prang)
  const buildPrangTower = (
    targetGroup: THREE.Group,
    worldOriginX: number,
    worldOriginZ: number,
    lx: number,
    lz: number,
    scale: number,
    brokenTop: boolean,
    prefix: string,
  ) => {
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

    targetGroup.add(tower);
    aabbObstacles.push({
      id: `${prefix}_${lx}_${lz}`,
      minX: worldOriginX + lx - 1.75 * scale,
      maxX: worldOriginX + lx + 1.75 * scale,
      minZ: worldOriginZ + lz - 1.75 * scale,
      maxZ: worldOriginZ + lz + 1.75 * scale,
    });
  };

  buildPrangTower(group, tx, tz, -4.5, -1.8, 0.82, true, 'temple_prang');
  buildPrangTower(group, tx, tz, 4.5, -1.8, 0.82, false, 'temple_prang');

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

  const lintelGeo = track(new THREE.BoxGeometry(4.9, 0.55, 0.72));
  for (const cz of [4.2, -1.0]) {
    const lintel = new THREE.Mesh(lintelGeo, materials.mossyStone);
    lintel.position.set(0, 4.15, cz);
    lintel.rotation.z = cz > 0 ? 0.03 : -0.04;
    group.add(lintel);
  }

  const rootCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.5, 4.2, -1.8),
    new THREE.Vector3(-5.2, 2.4, -0.6),
    new THREE.Vector3(-5.6, 0.85, 0.8),
    new THREE.Vector3(-6.2, 0.2, 2.1),
  ]);
  group.add(
    new THREE.Mesh(
      track(new THREE.TubeGeometry(rootCurve, 12, 0.14, 6, false)),
      materials.palmTrunk,
    ),
  );

  // 4. Descending Stone Staircase into Underground Temple Chamber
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

  for (const [lx, ly, lz] of [
    [-1.95, 2.35, 4.2],
    [1.95, 2.35, -1.0],
    [0, 1.8, -5.8],
  ]) {
    const torch = new THREE.PointLight(0xff7f32, 4.6, 16, 1.55);
    torch.position.set(lx, ly, lz);
    group.add(torch);
    lights.push(torch);
  }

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

  // ---------------------------------------------------------------------------
  // 5. SECOND ANCIENT JUNGLE TEMPLE SANCTUARY (Prasat Prei) at (-62, -48)
  // ---------------------------------------------------------------------------
  {
    const jx = -62;
    const jz = -48;
    const jy = getTerrainHeightAt(jx, jz);
    const jungleTemple = new THREE.Group();
    jungleTemple.name = 'PrasatPreiJungleTemple';
    jungleTemple.position.set(jx, jy, jz);

    const jBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(13.0, 0.55, 13.0)),
      materials.mossyStone,
    );
    jBase.position.y = 0.27;
    jBase.receiveShadow = true;
    jungleTemple.add(jBase);

    // East entry steps facing Pagoda trail
    for (let s = 0; s < 3; s++) {
      const st = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.65, 0.2, 3.0)),
        materials.sandstone,
      );
      st.position.set(6.8 - s * 0.55, 0.1 + s * 0.18, 0);
      jungleTemple.add(st);
    }

    walkableZones.push({
      id: 'jungle_temple_floor',
      kind: 'interior',
      minX: jx - 6.0,
      maxX: jx + 6.9,
      minZ: jz - 6.0,
      maxZ: jz + 6.0,
      getElevation: (x) => {
        if (x > jx + 5.8) {
          const t = Math.max(0, Math.min(1, (jx + 6.9 - x) / 1.1));
          return THREE.MathUtils.lerp(jy, jy + 0.56, t);
        }
        return jy + 0.56;
      },
    });

    // Open-interior Prasat Sanctum Walls + Multi-tier Khmer Tower Roof
    const jWallH = 3.2;
    const addJWall = (id: string, x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, jWallH, d)),
        materials.sandstone,
      );
      m.position.set(x, 0.55 + jWallH * 0.5, z);
      m.castShadow = true;
      jungleTemple.add(m);
      aabbObstacles.push({
        id,
        minX: jx + x - w * 0.5,
        maxX: jx + x + w * 0.5,
        minZ: jz + z - d * 0.5,
        maxZ: jz + z + d * 0.5,
      });
    };

    addJWall('jtemple_w', -3.6, 0, 0.55, 7.6);
    addJWall('jtemple_n', 0, -3.6, 7.6, 0.55);
    addJWall('jtemple_s', 0, 3.6, 7.6, 0.55);
    // East entrance wall with wide 2.4m doorway
    addJWall('jtemple_e_n', 3.6, -2.4, 0.55, 2.6);
    addJWall('jtemple_e_s', 3.6, 2.4, 0.55, 2.6);

    // Tiered Khmer Prasat Spire over the sanctum roof
    for (let tier = 0; tier < 4; tier++) {
      const tw = 6.6 - tier * 1.35;
      const tierBox = new THREE.Mesh(
        track(new THREE.BoxGeometry(tw, 0.9, tw)),
        tier % 2 === 0 ? materials.mossyStone : materials.sandstone,
      );
      tierBox.position.set(0, 4.15 + tier * 0.85, 0);
      tierBox.castShadow = true;
      jungleTemple.add(tierBox);
    }
    const lotusCrown = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.72, 1.45, 8)),
      materials.sandstone,
    );
    lotusCrown.position.set(0, 7.75, 0);
    jungleTemple.add(lotusCrown);

    // Inner stone altar with glowing emerald relic shard
    const altar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.55, 0.72, 1.0, 8)),
      materials.mossyStone,
    );
    altar.position.set(-1.4, 1.05, 0);
    jungleTemple.add(altar);
    circleObstacles.push({ id: 'jungle_temple_altar', x: jx - 1.4, z: jz, radius: 0.75 });

    const shard = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.28, 0)),
      materials.crystalEmissive,
    );
    shard.position.set(-1.4, 1.85, 0);
    jungleTemple.add(shard);

    const jLight = new THREE.PointLight(0x52d1aa, 4.2, 16, 1.45);
    jLight.position.set(-1.2, 2.45, 0);
    jungleTemple.add(jLight);
    lights.push(jLight);

    rootGroup.add(jungleTemple);
  }

  scene.add(rootGroup);

  return {
    group: rootGroup,
    lights,
    circleObstacles,
    aabbObstacles,
    walkableZones,
    update: (elapsed: number, lanternFactor = 1) => {
      for (let i = 0; i < lights.length; i++) {
        lights[i].intensity = (4.4 + Math.sin(elapsed * 6.8 + i * 1.9) * 0.36) * (0.55 + 0.45 * lanternFactor);
      }
    },
    dispose: () => {
      scene.remove(rootGroup);
      geometries.forEach((g) => g.dispose());
    },
  };
}
