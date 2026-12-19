import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface KhmerHouseHandle {
  group: THREE.Group;
  lanternLight: THREE.PointLight;
  interiorGlow: THREE.PointLight;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  aabbObstacles: AabbObstacle[];
  walkableZones: WalkableZone[];
  triggerDoorSlam: () => void;
  triggerJarFall: () => void;
  resetProps: () => void;
  update: (elapsed: number, lightFlickerMult?: number, dt?: number) => void;
  dispose: () => void;
}

export function createKhmerStiltHouse(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
  originX = 1.6,
  originZ = -6.2,
): KhmerHouseHandle {
  const group = new THREE.Group();
  group.name = 'KhmerStiltHouse';
  const groundY = getTerrainHeightAt(originX, originZ);
  group.position.set(originX, groundY, originZ);

  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const circleObstacles: CircleObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];
  const walkableZones: WalkableZone[] = [];

  const houseW = 6.4;
  const houseD = 7.4;
  const stiltH = 1.65;
  const floorTopY = groundY + stiltH + 0.14;
  const wallH = 2.65;

  // 1. Stone footings + 9 heavy tropical teak stilts (Sasar)
  const footingGeo = track(new THREE.CylinderGeometry(0.22, 0.27, 0.16, 8));
  const stiltGeo = track(new THREE.CylinderGeometry(0.13, 0.15, stiltH + 0.1, 10));
  const shadowDiscGeo = track(new THREE.CircleGeometry(0.45, 16));

  const xs = [-2.75, 0, 2.75];
  const zs = [-2.9, 0.2, 3.2];

  for (const sx of xs) {
    for (const sz of zs) {
      const footing = new THREE.Mesh(footingGeo, materials.shrineRoofTile);
      footing.position.set(sx, 0.08, sz);
      footing.receiveShadow = true;
      group.add(footing);

      const stilt = new THREE.Mesh(stiltGeo, materials.darkStiltTimber);
      stilt.position.set(sx, stiltH * 0.5, sz);
      stilt.castShadow = true;
      stilt.receiveShadow = true;
      group.add(stilt);

      const contact = new THREE.Mesh(shadowDiscGeo, materials.contactShadow);
      contact.rotation.x = -Math.PI / 2;
      contact.position.set(sx, 0.02, sz);
      group.add(contact);

      circleObstacles.push({
        id: `house_stilt_${sx}_${sz}`,
        x: originX + sx,
        z: originZ + sz,
        radius: 0.26,
      });
    }
  }

  // 2. Elevated timber joists & main floor deck
  const joistGeo = track(new THREE.BoxGeometry(houseW + 0.4, 0.18, 0.18));
  for (const sz of zs) {
    const joist = new THREE.Mesh(joistGeo, materials.darkStiltTimber);
    joist.position.set(0, stiltH - 0.09, sz);
    joist.castShadow = true;
    group.add(joist);
  }

  const deckGeo = track(new THREE.BoxGeometry(houseW, 0.14, houseD));
  const deck = new THREE.Mesh(deckGeo, materials.teakPlanks);
  deck.position.set(0, stiltH + 0.07, 0.15);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Register walkable verandah + interior deck zone
  walkableZones.push({
    id: 'hero_house_deck',
    kind: 'interior',
    minX: originX - 2.6,
    maxX: originX + 2.6,
    minZ: originZ - 3.0,
    maxZ: originZ + 3.2,
    getElevation: () => floorTopY,
  });

  // 3. Enclosed upper cabin walls (accessible doorway opening)
  const cabinD = 4.6;
  const cabinCenterZ = -1.15;
  const wallY = stiltH + 0.14 + wallH * 0.5;

  const backWallGeo = track(new THREE.BoxGeometry(houseW - 0.2, wallH, 0.16));
  const backWall = new THREE.Mesh(backWallGeo, materials.teakPlanks);
  backWall.position.set(0, wallY, cabinCenterZ - cabinD * 0.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  const sideWallGeo = track(new THREE.BoxGeometry(0.16, wallH, cabinD));
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(sideWallGeo, materials.teakPlanks);
    sideWall.position.set(side * (houseW * 0.5 - 0.18), wallY, cabinCenterZ);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);

    const frameGeo = track(new THREE.BoxGeometry(0.12, 1.05, 1.1));
    const frame = new THREE.Mesh(frameGeo, materials.carvedGableWood);
    frame.position.set(side * (houseW * 0.5 - 0.08), wallY + 0.15, cabinCenterZ);
    group.add(frame);

    const shutterGeo = track(new THREE.BoxGeometry(0.06, 0.92, 0.45));
    const shutterLeft = new THREE.Mesh(shutterGeo, materials.shutterSlats);
    shutterLeft.position.set(side * (houseW * 0.5 + 0.05), wallY + 0.15, cabinCenterZ - 0.55);
    shutterLeft.rotation.y = side * 0.45;
    group.add(shutterLeft);
  }

  // Front cabin wall with open walk-through doorway
  const frontZ = cabinCenterZ + cabinD * 0.5;
  const frontSidePanelGeo = track(new THREE.BoxGeometry(2.25, wallH, 0.16));
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(frontSidePanelGeo, materials.teakPlanks);
    panel.position.set(side * 1.98, wallY, frontZ);
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);
  }
  const lintelGeo = track(new THREE.BoxGeometry(1.75, 0.68, 0.2));
  const lintel = new THREE.Mesh(lintelGeo, materials.carvedGableWood);
  lintel.position.set(0, stiltH + 0.14 + wallH - 0.34, frontZ);
  group.add(lintel);

  // Open ajar wooden door on hinge pivot for supernatural open/slam events
  const doorHinge = new THREE.Group();
  doorHinge.position.set(-0.78, stiltH + 1.13, frontZ);
  const doorGeo = track(new THREE.BoxGeometry(0.92, 1.98, 0.08));
  const door = new THREE.Mesh(doorGeo, materials.shutterSlats);
  door.position.set(0.46, 0, 0);
  doorHinge.rotation.y = 1.25;
  doorHinge.add(door);
  group.add(doorHinge);

  // Interior environmental storytelling props (woven mat, low wooden table, photo frame, torn letter)
  const matGeo = track(new THREE.BoxGeometry(2.4, 0.03, 1.9));
  const mat = new THREE.Mesh(matGeo, materials.thatchRoof);
  mat.position.set(0.6, stiltH + 0.16, cabinCenterZ - 0.4);
  group.add(mat);

  const tableGeo = track(new THREE.BoxGeometry(1.1, 0.42, 0.72));
  const table = new THREE.Mesh(tableGeo, materials.carvedGableWood);
  table.position.set(1.4, stiltH + 0.35, cabinCenterZ - 1.2);
  group.add(table);

  const letterGeo = track(new THREE.PlaneGeometry(0.32, 0.24));
  letterGeo.rotateX(-Math.PI / 2);
  const letter = new THREE.Mesh(letterGeo, materials.storyPaper);
  letter.position.set(1.3, stiltH + 0.57, cabinCenterZ - 1.18);
  letter.rotation.y = 0.28;
  group.add(letter);

  const photoFrameGeo = track(new THREE.BoxGeometry(0.42, 0.52, 0.04));
  const photoFrame = new THREE.Mesh(photoFrameGeo, materials.carvedGableWood);
  photoFrame.position.set(-1.3, stiltH + 1.65, cabinCenterZ - cabinD * 0.5 + 0.11);
  photoFrame.rotation.z = 0.08;
  group.add(photoFrame);

  // 4. Front Verandah (Roneang) posts & balustrade
  const porchZ = 3.2;
  const porchPostGeo = track(new THREE.CylinderGeometry(0.09, 0.1, wallH, 8));
  for (const px of [-2.85, -1.1, 1.1, 2.85]) {
    const post = new THREE.Mesh(porchPostGeo, materials.darkStiltTimber);
    post.position.set(px, wallY, porchZ);
    post.castShadow = true;
    group.add(post);
  }

  const railGeo = track(new THREE.BoxGeometry(2.15, 0.1, 0.1));
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, materials.carvedGableWood);
    rail.position.set(side * 1.95, stiltH + 0.95, porchZ);
    group.add(rail);
  }

  // 5. Walkable Wooden Entry Stairs leading from pathway to verandah
  const stairGroup = new THREE.Group();
  const stringerGeo = track(new THREE.BoxGeometry(0.12, 2.45, 0.2));
  for (const sx of [-0.62, 0.62]) {
    const stringer = new THREE.Mesh(stringerGeo, materials.darkStiltTimber);
    stringer.position.set(sx, stiltH * 0.52, porchZ + 0.85);
    stringer.rotation.x = -0.62;
    stringer.castShadow = true;
    stairGroup.add(stringer);
  }
  const treadGeo = track(new THREE.BoxGeometry(1.2, 0.08, 0.26));
  for (let s = 0; s < 6; s++) {
    const frac = (s + 0.5) / 6;
    const tread = new THREE.Mesh(treadGeo, materials.teakPlanks);
    tread.position.set(0, frac * stiltH + 0.08, porchZ + 1.55 - frac * 1.4);
    tread.castShadow = true;
    stairGroup.add(tread);
  }
  group.add(stairGroup);

  // Register walkable stair ramp connecting ground to floorTopY
  const stairZBottom = originZ + porchZ + 1.75;
  const stairZTop = originZ + porchZ - 0.1;
  walkableZones.push({
    id: 'hero_house_stairs',
    kind: 'stair',
    minX: originX - 0.85,
    maxX: originX + 0.85,
    minZ: stairZTop,
    maxZ: stairZBottom,
    getElevation: (_x, z) => {
      const t = Math.max(0, Math.min(1, (stairZBottom - z) / (stairZBottom - stairZTop)));
      return THREE.MathUtils.lerp(groundY, floorTopY, t);
    },
  });

  // 6. Pitched Thatch Roof & Khmer Gable Pediments (Choeung Phka)
  const roofBaseY = stiltH + 0.14 + wallH;
  const roofPeakH = 2.45;
  const roofHalfW = houseW * 0.5 + 0.72;
  const roofLen = houseD + 1.1;

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-houseW * 0.5, 0);
  gableShape.lineTo(houseW * 0.5, 0);
  gableShape.lineTo(0, roofPeakH);
  gableShape.closePath();

  const gableGeo = track(
    new THREE.ExtrudeGeometry(gableShape, { depth: 0.16, bevelEnabled: false }),
  );
  for (const gz of [cabinCenterZ - cabinD * 0.5 - 0.08, frontZ - 0.08]) {
    const gable = new THREE.Mesh(gableGeo, materials.carvedGableWood);
    gable.position.set(0, roofBaseY - 0.05, gz);
    gable.castShadow = true;
    group.add(gable);
  }

  const slopeLen = Math.hypot(roofHalfW, roofPeakH);
  const slopeAngle = Math.atan2(roofPeakH, roofHalfW);
  const roofSlopeGeo = track(new THREE.BoxGeometry(slopeLen, 0.16, roofLen));
  for (const side of [-1, 1]) {
    const roofPlane = new THREE.Mesh(roofSlopeGeo, materials.thatchRoof);
    roofPlane.position.set(
      side * (roofHalfW * 0.5),
      roofBaseY + roofPeakH * 0.5 - 0.05,
      0.15,
    );
    roofPlane.rotation.z = -side * slopeAngle;
    roofPlane.castShadow = true;
    roofPlane.receiveShadow = true;
    group.add(roofPlane);
  }

  const ridgeGeo = track(new THREE.CylinderGeometry(0.11, 0.11, roofLen + 0.3, 8));
  ridgeGeo.rotateX(Math.PI / 2);
  const ridge = new THREE.Mesh(ridgeGeo, materials.carvedGableWood);
  ridge.position.set(0, roofBaseY + roofPeakH - 0.02, 0.15);
  group.add(ridge);

  const chofaGeo = track(new THREE.ConeGeometry(0.11, 0.85, 6));
  for (const cz of [0.15 - roofLen * 0.5, 0.15 + roofLen * 0.5]) {
    const chofa = new THREE.Mesh(chofaGeo, materials.brassHardware);
    chofa.position.set(0, roofBaseY + roofPeakH + 0.36, cz);
    chofa.rotation.x = cz > 0 ? 0.35 : -0.35;
    group.add(chofa);
  }

  // 7. Hanging Porch Oil Lantern + Interior Flicker Light
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.95, stiltH + 2.22, porchZ - 0.08);
  const chain = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6)),
    materials.brassHardware,
  );
  chain.position.y = 0.22;
  lanternGroup.add(chain);
  const cap = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.16, 0.12, 8)),
    materials.brassHardware,
  );
  cap.position.y = 0.04;
  lanternGroup.add(cap);
  const bulb = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 8)),
    materials.lanternGlass,
  );
  bulb.position.y = -0.09;
  lanternGroup.add(bulb);
  group.add(lanternGroup);

  const lanternLight = new THREE.PointLight(WORLD_PALETTE.lanternWarmHex, 6.8, 21, 1.45);
  lanternLight.position.set(0.95, stiltH + 2.05, porchZ + 0.1);
  group.add(lanternLight);

  const interiorGlow = new THREE.PointLight(0xff7832, 3.4, 12, 1.5);
  interiorGlow.position.set(0.5, stiltH + 1.4, cabinCenterZ + 0.2);
  group.add(interiorGlow);

  // 8. Grounded Clay Water Jars (Peang)
  const jarProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.36, 0.34),
    new THREE.Vector2(0.32, 0.62),
    new THREE.Vector2(0.2, 0.78),
    new THREE.Vector2(0.24, 0.86),
    new THREE.Vector2(0.19, 0.86),
  ];
  const jarGeo = track(new THREE.LatheGeometry(jarProfile, 14));
  const jarOffsets: Array<[number, number, number]> = [
    [-1.45, porchZ + 0.65, 1.0],
    [-2.05, porchZ + 0.35, 0.82],
  ];
  const jars: THREE.Mesh[] = [];
  for (const [jx, jz, scale] of jarOffsets) {
    const jar = new THREE.Mesh(jarGeo, materials.clayJar);
    jar.position.set(jx, 0, jz);
    jar.scale.setScalar(scale);
    jar.castShadow = true;
    jar.receiveShadow = true;
    group.add(jar);
    jars.push(jar);

    circleObstacles.push({
      id: `clay_jar_${jx}`,
      x: originX + jx,
      z: originZ + jz,
      radius: 0.4 * scale,
    });
  }

  scene.add(group);

  let doorSlamTimer = 0;
  let jarFallTimer = 0;
  let jarToppled = false;

  return {
    group,
    lanternLight,
    interiorGlow,
    lights: [lanternLight, interiorGlow],
    circleObstacles,
    aabbObstacles,
    walkableZones,
    triggerDoorSlam: () => {
      doorSlamTimer = 2.6;
    },
    triggerJarFall: () => {
      jarFallTimer = 1.4;
      jarToppled = true;
    },
    resetProps: () => {
      doorSlamTimer = 0;
      jarFallTimer = 0;
      jarToppled = false;
      doorHinge.rotation.y = 1.25;
      if (jars[1]) {
        jars[1].rotation.set(0, 0, 0);
        jars[1].position.y = 0;
      }
    },
    update: (elapsed: number, lightFlickerMult = 1, dt = 0.016) => {
      const safeDt = Math.min(Math.max(0, dt), 0.05);
      lanternGroup.rotation.z = Math.sin(elapsed * 1.6) * 0.045;
      lanternLight.intensity =
        (6.5 + Math.sin(elapsed * 7.3) * 0.42 + Math.sin(elapsed * 13.7) * 0.22) *
        lightFlickerMult;
      interiorGlow.intensity =
        (3.2 + Math.sin(elapsed * 4.1 + 1.2) * 0.3) * lightFlickerMult;

      if (doorSlamTimer > 0) {
        doorSlamTimer = Math.max(0, doorSlamTimer - safeDt);
        const phase = 2.6 - doorSlamTimer;
        if (phase < 0.35) {
          doorHinge.rotation.y = THREE.MathUtils.lerp(1.25, 0.02, phase / 0.35);
        } else if (phase < 1.1) {
          doorHinge.rotation.y = 0.02 + Math.sin((phase - 0.35) * 18) * 0.05;
        } else {
          doorHinge.rotation.y = THREE.MathUtils.lerp(0.02, 1.38, (phase - 1.1) / 1.5);
        }
      }

      if (jars[1]) {
        if (jarFallTimer > 0) {
          jarFallTimer = Math.max(0, jarFallTimer - safeDt);
          const fallT = Math.min(1, (1.4 - jarFallTimer) / 0.45);
          jars[1].rotation.z = THREE.MathUtils.lerp(0, 1.32, fallT);
          jars[1].position.y = THREE.MathUtils.lerp(0, 0.26, fallT);
        } else if (!jarToppled) {
          jars[1].rotation.z = 0;
          jars[1].position.y = 0;
        }
      }
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
