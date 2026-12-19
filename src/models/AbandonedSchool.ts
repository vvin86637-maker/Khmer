import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface AbandonedSchoolHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  aabbObstacles: AabbObstacle[];
  walkableZones: WalkableZone[];
  setStorageDoorUnlocked: (unlocked: boolean) => void;
  update: (elapsed: number, lightFlickerMult?: number, lanternFactor?: number, dt?: number) => void;
  dispose: () => void;
}

export function createAbandonedSchool(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): AbandonedSchoolHandle {
  const sx = -48;
  const sz = 8;
  const baseY = getTerrainHeightAt(sx, sz);

  const group = new THREE.Group();
  group.name = 'AbandonedRuralSchool';
  group.position.set(sx, baseY, sz);

  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const lights: THREE.PointLight[] = [];
  const circleObstacles: CircleObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];
  const walkableZones: WalkableZone[] = [];

  // 1. Raised Rural School Foundation & Covered East-Facing Veranda (16m Z x 6.8m X)
  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(7.2, 0.36, 16.4)),
    materials.sandstone,
  );
  plinth.position.y = 0.18;
  plinth.receiveShadow = true;
  group.add(plinth);

  walkableZones.push({
    id: 'school_interior_floor',
    kind: 'interior',
    minX: sx - 3.3,
    maxX: sx + 3.6,
    minZ: sz - 7.8,
    maxZ: sz + 7.8,
    getElevation: () => baseY + 0.38,
  });

  // Back wall (-X) & partition walls
  const backWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.22, 3.1, 16.0)),
    materials.schoolPlaster,
  );
  backWall.position.set(-3.3, 1.9, 0);
  backWall.castShadow = true;
  group.add(backWall);

  for (const pz of [-7.9, 0.0, 4.4, 7.9]) {
    const part = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.2, 3.1, 0.2)),
      materials.schoolPlaster,
    );
    part.position.set(-0.7, 1.9, pz);
    group.add(part);
  }

  // Front wall (+X) with two open classroom doorways & a locked storage room door at south end
  const frontSegGeo = track(new THREE.BoxGeometry(0.2, 3.1, 2.2));
  for (const fz of [-6.8, -1.2]) {
    const seg = new THREE.Mesh(frontSegGeo, materials.schoolPlaster);
    seg.position.set(1.85, 1.9, fz);
    group.add(seg);
  }
  const southCornerSeg = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.2, 3.1, 1.8)),
    materials.schoolPlaster,
  );
  southCornerSeg.position.set(1.85, 1.9, 7.0);
  group.add(southCornerSeg);

  // Unlockable storage room door on hinge (z = 4.5..5.9)
  const storageDoorHinge = new THREE.Group();
  storageDoorHinge.position.set(1.85, 1.48, 4.55);
  const lockedDoor = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 2.2, 1.35)),
    materials.shutterSlats,
  );
  lockedDoor.position.set(0, 0, 0.68);
  storageDoorHinge.add(lockedDoor);
  group.add(storageDoorHinge);

  // Veranda colonnade pillars along +X walkway
  const colGeo = track(new THREE.BoxGeometry(0.28, 3.1, 0.28));
  for (let cz = -7.6; cz <= 7.6; cz += 3.8) {
    const col = new THREE.Mesh(colGeo, materials.schoolPlaster);
    col.position.set(3.35, 1.9, cz);
    col.castShadow = true;
    group.add(col);
    circleObstacles.push({ id: `school_col_${cz}`, x: sx + 3.35, z: sz + cz, radius: 0.24 });
  }

  // Pitched clay-tile school roof & traditional bell-cupola belfry on center ridge
  for (const side of [-1, 1]) {
    const r = new THREE.Mesh(
      track(new THREE.BoxGeometry(4.8, 0.14, 17.2)),
      materials.shrineRoofTile,
    );
    r.position.set(side * 1.9, 4.35, 0);
    r.rotation.z = -side * 0.42;
    r.castShadow = true;
    group.add(r);
  }
  const belfryBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 0.9, 1.15)),
    materials.schoolPlaster,
  );
  belfryBase.position.set(0, 5.45, 0);
  group.add(belfryBase);
  const belfryRoof = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.95, 1.05, 4)),
    materials.shrineRoofTile,
  );
  belfryRoof.position.set(0, 6.4, 0);
  belfryRoof.rotation.y = Math.PI / 4;
  group.add(belfryRoof);

  // 2. Classroom Interiors: Chalkboards, Wooden Desks, Teacher Lectern & School Books
  const boardGeo = track(new THREE.BoxGeometry(0.08, 1.2, 2.8));
  for (const bz of [-4.0, 2.2]) {
    const board = new THREE.Mesh(boardGeo, materials.chalkboard);
    board.position.set(-3.14, 2.0, bz);
    group.add(board);
  }

  const lectern = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.75, 0.92, 1.0)),
    materials.teakPlanks,
  );
  lectern.position.set(-2.25, 0.84, 2.2);
  group.add(lectern);
  circleObstacles.push({ id: 'school_lectern', x: sx - 2.25, z: sz + 2.2, radius: 0.52 });

  const deskGeo = track(new THREE.BoxGeometry(0.85, 0.68, 1.2));
  const bookGeo = track(new THREE.BoxGeometry(0.26, 0.05, 0.19));
  for (const dz of [-5.2, -3.2, 1.4, 3.1]) {
    for (const dx of [-1.4, 0.2]) {
      const desk = new THREE.Mesh(deskGeo, materials.teakPlanks);
      desk.position.set(dx, 0.72, dz);
      desk.rotation.y = dx < 0 && dz === -3.2 ? 0.35 : 0; // Slightly askew abandoned desk
      group.add(desk);
      circleObstacles.push({
        id: `school_desk_${dx}_${dz}`,
        x: sx + dx,
        z: sz + dz,
        radius: 0.52,
      });
    }
  }
  const scatteredBook = new THREE.Mesh(bookGeo, materials.storyPaper);
  scatteredBook.position.set(-1.2, 1.09, -5.1);
  scatteredBook.rotation.y = 0.4;
  group.add(scatteredBook);

  // Exterior & storage partition collision (door AABB clears when unlocked)
  const storageDoorBox: AabbObstacle = {
    id: 'school_storage_door_lock',
    minX: sx + 1.65,
    maxX: sx + 2.08,
    minZ: sz + 4.4,
    maxZ: sz + 6.1,
  };
  aabbObstacles.push(
    { id: 'school_back_wall', minX: sx - 3.5, maxX: sx - 3.1, minZ: sz - 8.1, maxZ: sz + 8.1 },
    { id: 'school_storage_north_wall', minX: sx - 3.2, maxX: sx + 2.0, minZ: sz + 4.25, maxZ: sz + 4.55 },
    { id: 'school_storage_south_wall', minX: sx - 3.2, maxX: sx + 2.0, minZ: sz + 7.7, maxZ: sz + 8.05 },
    { id: 'school_storage_corner_wall', minX: sx + 1.65, maxX: sx + 2.08, minZ: sz + 6.1, maxZ: sz + 7.9 },
    storageDoorBox,
  );

  // 3. Abandoned Playground, Notice Board & Flagpole Pedestal (+X courtyard)
  const swingGroup = new THREE.Group();
  swingGroup.position.set(9.5, 0, -4.5);
  const poleGeo = track(new THREE.CylinderGeometry(0.05, 0.06, 2.7, 6));
  for (const px of [-1.4, 1.4]) {
    const p1 = new THREE.Mesh(poleGeo, materials.rustedIron);
    p1.position.set(px, 1.25, -0.55);
    p1.rotation.x = 0.22;
    swingGroup.add(p1);
    const p2 = new THREE.Mesh(poleGeo, materials.rustedIron);
    p2.position.set(px, 1.25, 0.55);
    p2.rotation.x = -0.22;
    swingGroup.add(p2);
  }
  const crossbar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6)),
    materials.rustedIron,
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 2.5;
  swingGroup.add(crossbar);
  group.add(swingGroup);
  circleObstacles.push({ id: 'playground_swings', x: sx + 9.5, z: sz - 4.5, radius: 1.5 });

  // Courtyard stone flagpole pedestal
  const flagPedestal = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.1, 0.45, 1.1)),
    materials.sandstone,
  );
  flagPedestal.position.set(6.8, 0.22, -0.5);
  group.add(flagPedestal);
  const flagPole = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.04, 0.055, 5.2, 8)),
    materials.rustedIron,
  );
  flagPole.position.set(6.8, 2.95, -0.5);
  group.add(flagPole);
  circleObstacles.push({ id: 'school_flagpole', x: sx + 6.8, z: sz - 0.5, radius: 0.65 });

  // Old Wooden Notice Board
  const noticePost = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, 1.8, 0.14)),
    materials.darkStiltTimber,
  );
  noticePost.position.set(6.4, 0.9, 4.8);
  group.add(noticePost);
  const noticeBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 1.05, 1.6)),
    materials.teakPlanks,
  );
  noticeBoard.position.set(6.4, 1.65, 4.8);
  group.add(noticeBoard);
  circleObstacles.push({ id: 'school_notice_board', x: sx + 6.4, z: sz + 4.8, radius: 0.75 });

  const classroomLight = new THREE.PointLight(0xff9e4a, 3.8, 15, 1.6);
  classroomLight.position.set(2.4, 2.6, -2.5);
  group.add(classroomLight);
  lights.push(classroomLight);

  scene.add(group);

  let targetDoorAngle = 0;

  return {
    group,
    lights,
    circleObstacles,
    aabbObstacles,
    walkableZones,
    setStorageDoorUnlocked: (unlocked: boolean) => {
      targetDoorAngle = unlocked ? -1.45 : 0;
      if (unlocked) {
        storageDoorBox.minX = -999;
        storageDoorBox.maxX = -999;
      } else {
        storageDoorBox.minX = sx + 1.65;
        storageDoorBox.maxX = sx + 2.08;
      }
    },
    update: (elapsed: number, lightFlickerMult = 1, lanternFactor = 1, dt = 0.016) => {
      const safeDt = Math.min(Math.max(0, dt), 0.05);
      classroomLight.intensity =
        (3.6 + Math.sin(elapsed * 8.2) * 0.35) * lightFlickerMult * lanternFactor;
      const alpha = 1 - Math.exp(-9 * safeDt);
      storageDoorHinge.rotation.y += (targetDoorAngle - storageDoorHinge.rotation.y) * alpha;
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
