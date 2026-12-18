import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { CircleObstacle } from '../systems/terrainMath';
import { getPathCenterX, getTerrainHeightAt } from '../systems/terrainMath';

export interface VillagePropsHandle {
  group: THREE.Group;
  shrineLight: THREE.PointLight;
  circleObstacles: CircleObstacle[];
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createVillageProps(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): VillagePropsHandle {
  const group = new THREE.Group();
  group.name = 'VillageProps';
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const circleObstacles: CircleObstacle[] = [];

  // 1. Traditional Khmer Spirit House (Khtom Neak Ta) along the pathway midpoint
  const shrineZ = 11.5;
  const shrineX = getPathCenterX(shrineZ) + 2.85;
  const shrineY = getTerrainHeightAt(shrineX, shrineZ);

  const shrine = new THREE.Group();
  shrine.position.set(shrineX, shrineY, shrineZ);
  shrine.rotation.y = -0.42;

  const postGeo = track(new THREE.CylinderGeometry(0.11, 0.14, 1.35, 8));
  const post = new THREE.Mesh(postGeo, materials.darkStiltTimber);
  post.position.y = 0.675;
  post.castShadow = true;
  shrine.add(post);

  const plinthGeo = track(new THREE.BoxGeometry(0.92, 0.1, 0.92));
  const plinth = new THREE.Mesh(plinthGeo, materials.carvedGableWood);
  plinth.position.y = 1.38;
  shrine.add(plinth);

  const shrineBodyGeo = track(new THREE.BoxGeometry(0.62, 0.56, 0.62));
  const shrineBody = new THREE.Mesh(shrineBodyGeo, materials.teakPlanks);
  shrineBody.position.y = 1.71;
  shrine.add(shrineBody);

  const shrineRoofGeo = track(new THREE.ConeGeometry(0.68, 0.55, 4));
  shrineRoofGeo.rotateY(Math.PI / 4);
  const shrineRoof = new THREE.Mesh(shrineRoofGeo, materials.shrineRoofTile);
  shrineRoof.position.y = 2.24;
  shrineRoof.castShadow = true;
  shrine.add(shrineRoof);

  // Brass offering bowl + ember incense glow
  const bowlGeo = track(new THREE.CylinderGeometry(0.12, 0.07, 0.09, 10));
  const bowl = new THREE.Mesh(bowlGeo, materials.brassHardware);
  bowl.position.set(0, 1.47, 0.34);
  shrine.add(bowl);

  const emberGeo = track(new THREE.SphereGeometry(0.038, 8, 8));
  const ember = new THREE.Mesh(emberGeo, materials.lanternGlass);
  ember.position.set(0, 1.54, 0.34);
  shrine.add(ember);

  const shrineLight = new THREE.PointLight(WORLD_PALETTE.shrineEmberHex, 2.4, 9, 1.8);
  shrineLight.position.set(0, 1.65, 0.45);
  shrine.add(shrineLight);

  const shrineShadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.55, 14)),
    materials.contactShadow,
  );
  shrineShadow.rotation.x = -Math.PI / 2;
  shrineShadow.position.y = 0.02;
  shrine.add(shrineShadow);

  group.add(shrine);
  circleObstacles.push({
    id: 'spirit_shrine',
    x: shrineX,
    z: shrineZ,
    radius: 0.65,
  });

  // 2. Bamboo garden fence sections lining the western edge of the pathway
  const fencePostGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 1.15, 6));
  const fenceRailGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 2.35, 6));
  fenceRailGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < 6; i++) {
    const fz = 19 - i * 2.3;
    const fx = getPathCenterX(fz) - 3.35;
    const fy = getTerrainHeightAt(fx, fz);

    const fPost = new THREE.Mesh(fencePostGeo, materials.bamboo);
    fPost.position.set(fx, fy + 0.55, fz);
    fPost.rotation.z = Math.sin(i * 1.9) * 0.05;
    fPost.castShadow = true;
    group.add(fPost);

    circleObstacles.push({
      id: `bamboo_post_${i}`,
      x: fx,
      z: fz,
      radius: 0.24,
    });

    if (i < 5) {
      const nextZ = 19 - (i + 1) * 2.3;
      const nextX = getPathCenterX(nextZ) - 3.35;
      const midX = (fx + nextX) * 0.5;
      const midZ = (fz + nextZ) * 0.5;
      const midY = getTerrainHeightAt(midX, midZ);
      const yaw = Math.atan2(nextZ - fz, nextX - fx);

      for (const ry of [0.38, 0.78]) {
        const rail = new THREE.Mesh(fenceRailGeo, materials.bamboo);
        rail.position.set(midX, midY + ry, midZ);
        rail.rotation.y = -yaw;
        group.add(rail);
      }
    }
  }

  scene.add(group);

  return {
    group,
    shrineLight,
    circleObstacles,
    update: (elapsed: number) => {
      shrineLight.intensity = 2.1 + Math.sin(elapsed * 5.7) * 0.25 + Math.cos(elapsed * 11.2) * 0.12;
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
