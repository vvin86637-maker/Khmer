import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { CircleObstacle } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface EnvironmentalStorytellingHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  update: (elapsed: number, lanternFactor?: number) => void;
  dispose: () => void;
}

/**
 * Adds interconnected environmental storytelling props and subtle guiding lantern posts
 * across the countryside:
 * - Small wooden animal shelter / pen near East House
 * - Abandoned wheelbarrow & farming tools near the garden
 * - Bamboo crossroads lantern posts at major trail forks
 * - Chalk warning slab outside the Old Cemetery & muddy marker outside the South Cave Mouth
 * - Eerie distant temple hilltop signal light
 */
export function createEnvironmentalStorytelling(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): EnvironmentalStorytellingHandle {
  const group = new THREE.Group();
  group.name = 'EnvironmentalStorytelling';
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const lights: THREE.PointLight[] = [];
  const circleObstacles: CircleObstacle[] = [];

  // 1. Small Animal Shelter / Chicken Pen near East House (21.5, 11.5)
  {
    const sx = 21.5;
    const sz = 11.5;
    const sy = getTerrainHeightAt(sx, sz);
    const shelter = new THREE.Group();
    shelter.position.set(sx, sy, sz);
    shelter.rotation.y = -0.35;

    const postGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 1.55, 6));
    for (const px of [-1.0, 1.0]) {
      for (const pz of [-0.75, 0.75]) {
        const post = new THREE.Mesh(postGeo, materials.bamboo);
        post.position.set(px, 0.78, pz);
        post.castShadow = true;
        shelter.add(post);
      }
    }

    const railGeo = track(new THREE.BoxGeometry(2.1, 0.07, 0.06));
    const sideRailGeo = track(new THREE.BoxGeometry(0.06, 0.07, 1.6));
    for (const ry of [0.32, 0.68]) {
      const f = new THREE.Mesh(railGeo, materials.bamboo);
      f.position.set(0, ry, 0.75);
      shelter.add(f);
      const b = new THREE.Mesh(railGeo, materials.bamboo);
      b.position.set(0, ry, -0.75);
      shelter.add(b);
      const l = new THREE.Mesh(sideRailGeo, materials.bamboo);
      l.position.set(-1.0, ry, 0);
      shelter.add(l);
      const r = new THREE.Mesh(sideRailGeo, materials.bamboo);
      r.position.set(1.0, ry, 0);
      shelter.add(r);
    }

    const thatchRoof = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.5, 0.12, 1.95)),
      materials.thatchRoof,
    );
    thatchRoof.position.set(0, 1.62, 0);
    thatchRoof.rotation.x = 0.2;
    thatchRoof.castShadow = true;
    shelter.add(thatchRoof);

    // Feed trough & clay water bowl
    const trough = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.95, 0.18, 0.34)),
      materials.teakPlanks,
    );
    trough.position.set(0, 0.1, 0);
    shelter.add(trough);

    group.add(shelter);
    circleObstacles.push({ id: 'animal_shelter', x: sx, z: sz, radius: 1.35 });
  }

  // 2. Abandoned Farming Wheelbarrow & Hoe near Village Garden (-6.2, 16.5)
  {
    const wx = -6.2;
    const wz = 16.5;
    const wy = getTerrainHeightAt(wx, wz);
    const farmTools = new THREE.Group();
    farmTools.position.set(wx, wy, wz);
    farmTools.rotation.y = 0.68;

    const tray = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.85, 0.34, 1.15)),
      materials.teakPlanks,
    );
    tray.position.set(0, 0.44, 0.05);
    tray.rotation.x = -0.1;
    farmTools.add(tray);

    const wheel = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.26, 0.045, 6, 12)),
      materials.rustedIron,
    );
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.26, 0.78);
    farmTools.add(wheel);

    // Front wheel struts + rear wooden support legs touching ground
    const legGeo = track(new THREE.CylinderGeometry(0.03, 0.035, 0.38, 6));
    for (const hx of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(legGeo, materials.darkStiltTimber);
      leg.position.set(hx, 0.18, -0.35);
      farmTools.add(leg);
    }

    const handleGeo = track(new THREE.CylinderGeometry(0.028, 0.032, 1.65, 6));
    handleGeo.rotateX(Math.PI / 2);
    for (const hx of [-0.32, 0.32]) {
      const h = new THREE.Mesh(handleGeo, materials.darkStiltTimber);
      h.position.set(hx, 0.34, 0.05);
      h.rotation.x = 0.09;
      farmTools.add(h);
    }

    // Overturned clay bucket & dropped bamboo hoe
    const bucket = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 10)),
      materials.clayJar,
    );
    bucket.position.set(1.15, 0.18, 0.3);
    bucket.rotation.z = 1.35;
    farmTools.add(bucket);

    const hoeHandle = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.025, 0.03, 1.6, 6)),
      materials.bamboo,
    );
    hoeHandle.position.set(-0.9, 0.06, -0.3);
    hoeHandle.rotation.z = Math.PI / 2;
    hoeHandle.rotation.y = 0.45;
    farmTools.add(hoeHandle);

    group.add(farmTools);
    circleObstacles.push({ id: 'abandoned_wheelbarrow', x: wx, z: wz, radius: 0.95 });
  }

  // 3. Crossroads Bamboo Lantern Posts guiding players along dark trails
  const postGeo = track(new THREE.CylinderGeometry(0.055, 0.075, 2.55, 6));
  const armGeo = track(new THREE.BoxGeometry(0.65, 0.08, 0.08));
  const lampGeo = track(new THREE.CylinderGeometry(0.09, 0.07, 0.22, 8));
  const lanternMeshes: THREE.Mesh[] = [];

  const lanternPosts: Array<{ x: number; z: number; yaw: number; color: number }> = [
    { x: -2.8, z: -13.2, yaw: 0.4, color: WORLD_PALETTE.lanternWarmHex }, // North hub -> Pagoda / Temple
    { x: 3.3, z: 18.4, yaw: -0.6, color: WORLD_PALETTE.lanternWarmHex }, // South hub -> Market / Well
    { x: -21.2, z: 38.6, yaw: 0.85, color: WORLD_PALETTE.shrineEmberHex }, // Well / Cave Mouth fork
    { x: -27.5, z: 8.2, yaw: -0.2, color: WORLD_PALETTE.lanternWarmHex }, // Trail to Abandoned School
  ];

  for (let i = 0; i < lanternPosts.length; i++) {
    const lp = lanternPosts[i];
    const ly = getTerrainHeightAt(lp.x, lp.z);
    const postGroup = new THREE.Group();
    postGroup.position.set(lp.x, ly, lp.z);
    postGroup.rotation.y = lp.yaw;

    const post = new THREE.Mesh(postGeo, materials.darkStiltTimber);
    post.position.y = 1.28;
    post.castShadow = true;
    postGroup.add(post);

    const arm = new THREE.Mesh(armGeo, materials.carvedGableWood);
    arm.position.set(0.28, 2.42, 0);
    postGroup.add(arm);

    const lamp = new THREE.Mesh(lampGeo, materials.lanternGlass);
    lamp.position.set(0.52, 2.24, 0);
    postGroup.add(lamp);
    lanternMeshes.push(lamp);

    const pt = new THREE.PointLight(lp.color, 3.6, 15, 1.55);
    pt.position.set(0.52, 2.15, 0);
    postGroup.add(pt);
    lights.push(pt);

    group.add(postGroup);
    circleObstacles.push({ id: `trail_lantern_${i}`, x: lp.x, z: lp.z, radius: 0.25 });
  }

  // 4. Warning Chalk Slab outside Cemetery (-27.8, 43.2) & Cave Stake (-24.0, 35.6)
  {
    const slabY = getTerrainHeightAt(-27.8, 43.2);
    const slab = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.68, 1.05, 0.16)),
      materials.graveStone,
    );
    slab.position.set(-27.8, slabY + 0.48, 43.2);
    slab.rotation.y = 0.65;
    slab.rotation.z = -0.08;
    group.add(slab);

    const chalkMark = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.42, 0.34)),
      materials.storyPaper,
    );
    chalkMark.position.set(-27.72, slabY + 0.62, 43.28);
    chalkMark.rotation.y = 0.65;
    group.add(chalkMark);
    circleObstacles.push({ id: 'cemetery_warning_slab', x: -27.8, z: 43.2, radius: 0.42 });

    const stakeY = getTerrainHeightAt(-24.0, 35.6);
    const stake = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.05, 0.06, 1.25, 6)),
      materials.darkStiltTimber,
    );
    stake.position.set(-24.0, stakeY + 0.58, 35.6);
    stake.rotation.z = 0.12;
    group.add(stake);
    const cloth = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.16, 0.05)),
      materials.shrineRoofTile,
    );
    cloth.position.set(-24.04, stakeY + 1.02, 35.6);
    cloth.rotation.y = -0.5;
    group.add(cloth);
    circleObstacles.push({ id: 'cave_warning_stake', x: -24.0, z: 35.6, radius: 0.25 });
  }

  // 5. Eerie Distant Beacon Brazier on North Temple Terrace Approach (4, -49)
  {
    const bx = 4;
    const bz = -49;
    const by = getTerrainHeightAt(bx, bz);
    const brazier = new THREE.Group();
    brazier.position.set(bx, by, bz);

    const plinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.38, 0.52, 0.95, 8)),
      materials.mossyStone,
    );
    plinth.position.y = 0.48;
    brazier.add(plinth);

    const crystalShard = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.24, 0)),
      materials.crystalEmissive,
    );
    crystalShard.position.y = 1.22;
    brazier.add(crystalShard);

    const eerieBeacon = new THREE.PointLight(WORLD_PALETTE.crystalGlowHex, 4.4, 22, 1.4);
    eerieBeacon.position.y = 1.35;
    brazier.add(eerieBeacon);
    lights.push(eerieBeacon);

    group.add(brazier);
    circleObstacles.push({ id: 'temple_approach_brazier', x: bx, z: bz, radius: 0.55 });
  }

  // 6. Secret Jungle Spirit Hollow (68, -42) north-east of the expanded Rice Fields
  {
    const hx = 68;
    const hz = -42;
    const hy = getTerrainHeightAt(hx, hz);
    const hollow = new THREE.Group();
    hollow.position.set(hx, hy, hz);

    const altarPlinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.85, 1.05, 0.72, 8)),
      materials.mossyStone,
    );
    altarPlinth.position.y = 0.36;
    altarPlinth.castShadow = true;
    hollow.add(altarPlinth);

    const spiritOrb = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.28, 0)),
      materials.crystalEmissive,
    );
    spiritOrb.position.y = 1.18;
    hollow.add(spiritOrb);

    const semaGeo = track(new THREE.BoxGeometry(0.45, 1.55, 0.22));
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const sx = Math.cos(ang) * 4.1;
      const sz = Math.sin(ang) * 4.1;
      const stoneY = getTerrainHeightAt(hx + sx, hz + sz) - hy;
      const sema = new THREE.Mesh(semaGeo, materials.sandstone);
      sema.position.set(sx, stoneY + 0.72, sz);
      sema.rotation.y = -ang + Math.PI / 2;
      sema.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      sema.castShadow = true;
      hollow.add(sema);
      circleObstacles.push({ id: `secret_hollow_sema_${i}`, x: hx + sx, z: hz + sz, radius: 0.4 });
    }

    const hollowGlow = new THREE.PointLight(WORLD_PALETTE.crystalGlowHex, 4.6, 18, 1.45);
    hollowGlow.position.y = 1.4;
    hollow.add(hollowGlow);
    lights.push(hollowGlow);

    group.add(hollow);
    circleObstacles.push({ id: 'secret_hollow_altar', x: hx, z: hz, radius: 1.05 });
  }

  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    update: (elapsed: number, lanternFactor = 1) => {
      for (let i = 0; i < lanternMeshes.length; i++) {
        lanternMeshes[i].rotation.z = Math.sin(elapsed * 1.8 + i * 1.3) * 0.05;
      }
      for (let i = 0; i < lights.length; i++) {
        const isBeaconOrHollow = i >= lights.length - 2;
        const base = isBeaconOrHollow ? 4.3 : 3.5 * lanternFactor;
        lights[i].intensity = base + Math.sin(elapsed * 6.1 + i * 2.1) * 0.3;
      }
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
