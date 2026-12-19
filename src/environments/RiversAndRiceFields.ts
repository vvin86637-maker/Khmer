import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getRiverCenterX, getTerrainHeightAt } from '../systems/terrainMath';

export interface RiversAndRiceFieldsHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  walkableZones: WalkableZone[];
  update: (elapsed: number, lanternFactor?: number) => void;
  dispose: () => void;
}

function createWoodenBridge(
  xStart: number,
  xEnd: number,
  zCenter: number,
  materials: KhmerMaterialLibrary,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const bridge = new THREE.Group();
  const length = xEnd - xStart;
  const cx = (xStart + xEnd) * 0.5;
  bridge.position.set(cx, 0, zCenter);

  const plankCount = 24;
  const plankGeo = new THREE.BoxGeometry(length / plankCount - 0.04, 0.1, 2.45);
  const beamGeo = new THREE.BoxGeometry(length + 0.6, 0.16, 0.18);
  const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.35, 6);
  const railGeo = new THREE.CylinderGeometry(0.04, 0.04, length, 6);
  railGeo.rotateZ(Math.PI / 2);
  disposables.push(plankGeo, beamGeo, postGeo, railGeo);

  const bridgeElevationAt = (localX: number) => {
    const t = (localX + length * 0.5) / length;
    return 0.12 + Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 0.68;
  };

  for (let i = 0; i < plankCount; i++) {
    const lx = -length * 0.5 + ((i + 0.5) / plankCount) * length;
    const py = bridgeElevationAt(lx);
    const plank = new THREE.Mesh(plankGeo, materials.teakPlanks);
    plank.position.set(lx, py, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridge.add(plank);
  }

  for (const sideZ of [-1.08, 1.08]) {
    const beam = new THREE.Mesh(beamGeo, materials.darkStiltTimber);
    beam.position.set(0, 0.36, sideZ);
    bridge.add(beam);

    const rail = new THREE.Mesh(railGeo, materials.bamboo);
    rail.position.set(0, 1.25, sideZ);
    bridge.add(rail);

    for (let p = 0; p < 5; p++) {
      const px = -length * 0.48 + (p / 4) * (length * 0.96);
      const py = bridgeElevationAt(px);
      const post = new THREE.Mesh(postGeo, materials.darkStiltTimber);
      post.position.set(px, py + 0.35, sideZ);
      post.castShadow = true;
      bridge.add(post);
    }
  }

  return bridge;
}

export function createRiversAndRiceFields(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): RiversAndRiceFieldsHandle {
  const group = new THREE.Group();
  group.name = 'RiversAndRiceFields';
  const disposables: THREE.BufferGeometry[] = [];
  const circleObstacles: CircleObstacle[] = [];
  const walkableZones: WalkableZone[] = [];
  const lights: THREE.PointLight[] = [];

  // 1. Extended River Ribbon Water Mesh (y = -0.75, z: -95..95) following getRiverCenterX(z)
  const riverSegs = 68;
  const zMin = -95;
  const zMax = 95;
  const riverPos: number[] = [];
  const riverIdx: number[] = [];
  const riverHalfW = 4.7;

  for (let i = 0; i <= riverSegs; i++) {
    const z = THREE.MathUtils.lerp(zMin, zMax, i / riverSegs);
    const rx = getRiverCenterX(z);
    riverPos.push(rx - riverHalfW, -0.75, z);
    riverPos.push(rx + riverHalfW, -0.75, z);
    if (i < riverSegs) {
      const b = i * 2;
      riverIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(riverPos, 3));
  riverGeo.setIndex(riverIdx);
  disposables.push(riverGeo);
  const riverMesh = new THREE.Mesh(riverGeo, materials.waterSurface);
  group.add(riverMesh);

  // 2. Moonlit Lotus Lake Basin (SE at x=44, z=26)
  const lakeGeo = new THREE.CircleGeometry(13.5, 28);
  lakeGeo.rotateX(-Math.PI / 2);
  disposables.push(lakeGeo);
  const lakeMesh = new THREE.Mesh(lakeGeo, materials.waterSurface);
  lakeMesh.position.set(44, -0.74, 26);
  group.add(lakeMesh);

  const padGeo = new THREE.CircleGeometry(0.42, 10);
  padGeo.rotateX(-Math.PI / 2);
  disposables.push(padGeo);
  const pads = new THREE.InstancedMesh(padGeo, materials.lotusPad, 28);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const rad = 4.2 + (i % 4) * 1.9;
    dummy.position.set(44 + Math.cos(ang) * rad, -0.72, 26 + Math.sin(ang) * rad);
    dummy.scale.setScalar(0.75 + (i % 3) * 0.25);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
  }
  pads.instanceMatrix.needsUpdate = true;
  pads.computeBoundingSphere();
  group.add(pads);

  // Small wooden boat moored along lake shore
  const boat = new THREE.Group();
  boat.position.set(36.2, -0.68, 28.5);
  boat.rotation.y = 0.55;
  const hullGeo = new THREE.BoxGeometry(1.15, 0.34, 3.8);
  const seatGeo = new THREE.BoxGeometry(0.95, 0.08, 0.32);
  const oarGeo = new THREE.CylinderGeometry(0.03, 0.04, 2.2, 6);
  oarGeo.rotateX(Math.PI / 2);
  disposables.push(hullGeo, seatGeo, oarGeo);
  boat.add(new THREE.Mesh(hullGeo, materials.darkStiltTimber));
  for (const sz of [-0.9, 0.7]) {
    const seat = new THREE.Mesh(seatGeo, materials.teakPlanks);
    seat.position.set(0, 0.19, sz);
    boat.add(seat);
  }
  const oar = new THREE.Mesh(oarGeo, materials.carvedGableWood);
  oar.position.set(0.32, 0.24, 0.1);
  oar.rotation.y = 0.18;
  boat.add(oar);
  group.add(boat);

  // Traditional bamboo waterwheel turning slowly on the north river bend (x = 29.8, z = -14)
  const wheelGroup = new THREE.Group();
  const rwX = getRiverCenterX(-14) + 2.8;
  wheelGroup.position.set(rwX, 0.1, -14);
  const rimGeo = new THREE.TorusGeometry(1.35, 0.08, 6, 16);
  rimGeo.rotateY(Math.PI / 2);
  const spokeGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.7, 5);
  disposables.push(rimGeo, spokeGeo);
  const wheelSpinner = new THREE.Group();
  wheelSpinner.add(new THREE.Mesh(rimGeo, materials.bamboo));
  for (let s = 0; s < 4; s++) {
    const sp = new THREE.Mesh(spokeGeo, materials.darkStiltTimber);
    sp.rotation.x = (s / 4) * Math.PI;
    wheelSpinner.add(sp);
  }
  wheelGroup.add(wheelSpinner);
  const wheelStandGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.1, 6);
  disposables.push(wheelStandGeo);
  const stand = new THREE.Mesh(wheelStandGeo, materials.darkStiltTimber);
  stand.position.set(0.7, -0.4, 0);
  wheelGroup.add(stand);
  group.add(wheelGroup);
  circleObstacles.push({ id: 'river_waterwheel', x: rwX + 0.7, z: -14, radius: 1.1 });

  // 3. Three Walkable Wooden Bridges over the river (North, South, and Upper North)
  const northBridge = createWoodenBridge(21.0, 33.0, -2.0, materials, disposables);
  const southBridge = createWoodenBridge(25.0, 37.0, 22.0, materials, disposables);
  const upperBridge = createWoodenBridge(18.5, 31.5, -28.0, materials, disposables);
  group.add(northBridge, southBridge, upperBridge);

  walkableZones.push(
    {
      id: 'bridge_north',
      kind: 'bridge',
      minX: 21.0,
      maxX: 33.0,
      minZ: -3.25,
      maxZ: -0.75,
      getElevation: (x) => {
        const t = Math.max(0, Math.min(1, (x - 21.0) / 12.0));
        return 0.12 + Math.sin(t * Math.PI) * 0.68;
      },
    },
    {
      id: 'bridge_south',
      kind: 'bridge',
      minX: 25.0,
      maxX: 37.0,
      minZ: 20.75,
      maxZ: 23.25,
      getElevation: (x) => {
        const t = Math.max(0, Math.min(1, (x - 25.0) / 12.0));
        return 0.12 + Math.sin(t * Math.PI) * 0.68;
      },
    },
    {
      id: 'bridge_upper',
      kind: 'bridge',
      minX: 18.5,
      maxX: 31.5,
      minZ: -29.25,
      maxZ: -26.75,
      getElevation: (x) => {
        const t = Math.max(0, Math.min(1, (x - 18.5) / 13.0));
        return 0.12 + Math.sin(t * Math.PI) * 0.68;
      },
    },
  );

  // 4. Expanded Irrigated Rice Field Paddies + Wind-Reactive Rice Stalks (NE quadrant x: 36..80, z: -36..12)
  const paddyWaterGeo = new THREE.PlaneGeometry(46, 48, 1, 1);
  paddyWaterGeo.rotateX(-Math.PI / 2);
  disposables.push(paddyWaterGeo);
  const paddyWater = new THREE.Mesh(paddyWaterGeo, materials.paddyWater);
  paddyWater.position.set(58, -0.34, -12);
  group.add(paddyWater);

  const stalkGeo = new THREE.ConeGeometry(0.11, 0.78, 4);
  stalkGeo.translate(0, 0.39, 0);
  disposables.push(stalkGeo);
  const maxStalks = 760;
  const stalks = new THREE.InstancedMesh(stalkGeo, materials.riceStalk, maxStalks);
  let placed = 0;
  for (let gx = 37; gx <= 79 && placed < maxStalks; gx += 2.05) {
    for (let gz = -35; gz <= 10 && placed < maxStalks; gz += 2.05) {
      if (Math.abs((gx % 10 + 10) % 10) < 1.1) continue;
      if (Math.abs((gz % 10 + 10) % 10) < 1.1) continue;
      if (Math.hypot(gx - 47, gz + 8) < 4.5) continue;
      if (Math.hypot(gx - 68, gz + 42) < 8.0) continue;
      dummy.position.set(gx, -0.38, gz);
      dummy.rotation.set(0, ((gx * 7 + gz * 13) % 6) * 0.5, 0);
      dummy.scale.set(1.0, 0.8 + ((placed * 7) % 5) * 0.1, 1.0);
      dummy.updateMatrix();
      stalks.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
  }
  stalks.count = placed;
  stalks.instanceMatrix.needsUpdate = true;
  stalks.computeBoundingSphere();
  group.add(stalks);

  // 5. Traditional Rice Watchman Hut (Khtom Srae) at (47, -8)
  const hutX = 47;
  const hutZ = -8;
  const hutY = getTerrainHeightAt(hutX, hutZ);
  const hut = new THREE.Group();
  hut.position.set(hutX, hutY, hutZ);

  const stiltGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6);
  const deckGeo = new THREE.BoxGeometry(3.2, 0.12, 3.2);
  const roofGeo = new THREE.ConeGeometry(2.65, 1.45, 4);
  roofGeo.rotateY(Math.PI / 4);
  const postGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.75, 6);
  disposables.push(stiltGeo, deckGeo, roofGeo, postGeo);

  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-1.25, 1.25]) {
      const stilt = new THREE.Mesh(stiltGeo, materials.darkStiltTimber);
      stilt.position.set(sx, 0.55, sz);
      hut.add(stilt);
      const post = new THREE.Mesh(postGeo, materials.bamboo);
      post.position.set(sx, 1.95, sz);
      hut.add(post);
      circleObstacles.push({
        id: `rice_hut_stilt_${sx}_${sz}`,
        x: hutX + sx,
        z: hutZ + sz,
        radius: 0.25,
      });
    }
  }
  const deck = new THREE.Mesh(deckGeo, materials.teakPlanks);
  deck.position.y = 1.12;
  deck.castShadow = true;
  hut.add(deck);
  const roof = new THREE.Mesh(roofGeo, materials.thatchRoof);
  roof.position.y = 3.2;
  roof.castShadow = true;
  hut.add(roof);

  const hutLamp = new THREE.PointLight(0xffa44a, 4.2, 14, 1.6);
  hutLamp.position.set(0, 2.2, 0.8);
  hut.add(hutLamp);
  lights.push(hutLamp);
  group.add(hut);

  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    walkableZones,
    update: (elapsed: number, lanternFactor = 1) => {
      boat.position.y = -0.68 + Math.sin(elapsed * 1.4) * 0.03;
      boat.rotation.z = Math.sin(elapsed * 1.1) * 0.035;
      wheelSpinner.rotation.x = elapsed * 0.55;
      hutLamp.intensity = (4.0 + Math.sin(elapsed * 6.4) * 0.28) * lanternFactor;
    },
    dispose: () => {
      scene.remove(group);
      disposables.forEach((g) => g.dispose());
    },
  };
}
