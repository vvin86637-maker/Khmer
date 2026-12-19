import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface AbandonedHospitalHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  aabbObstacles: AabbObstacle[];
  walkableZones: WalkableZone[];
  update: (elapsed: number, lightFlickerMult?: number, lanternFactor?: number) => void;
  dispose: () => void;
}

/**
 * Abandoned Rural Cambodian Hospital / Infirmary (48, 54) south of the Lotus Lake.
 * Faces north (-Z) toward the road approach from the South River Bridge.
 * Features an accessible front entrance ramp, reception lobby, and two interior patient wards.
 */
export function createAbandonedHospital(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): AbandonedHospitalHandle {
  const hx = 48;
  const hz = 54;
  const baseY = getTerrainHeightAt(hx, hz);
  const floorY = baseY + 0.38;

  const group = new THREE.Group();
  group.name = 'AbandonedRuralHospital';
  group.position.set(hx, baseY, hz);

  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const lights: THREE.PointLight[] = [];
  const circleObstacles: CircleObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];
  const walkableZones: WalkableZone[] = [];

  // 1. Raised Hospital Plinth (13.6m wide X x 10.4m deep Z) + Tiled Interior Floor
  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(13.8, 0.36, 10.6)),
    materials.sandstone,
  );
  plinth.position.y = 0.18;
  plinth.receiveShadow = true;
  group.add(plinth);

  const tileFloor = new THREE.Mesh(
    track(new THREE.BoxGeometry(13.2, 0.04, 10.0)),
    materials.hospitalTile,
  );
  tileFloor.position.y = 0.37;
  tileFloor.receiveShadow = true;
  group.add(tileFloor);

  // North entrance steps / ramp at z = -6.7..-5.2
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(3.4, 0.14, 0.55)),
      materials.sandstone,
    );
    step.position.set(0, 0.07 + s * 0.12, -6.3 + s * 0.45);
    group.add(step);
  }

  walkableZones.push(
    {
      id: 'hospital_entrance_stairs',
      kind: 'stair',
      minX: hx - 1.7,
      maxX: hx + 1.7,
      minZ: hz - 6.6,
      maxZ: hz - 5.1,
      getElevation: (_x, z) => {
        const t = Math.max(0, Math.min(1, (z - (hz - 6.6)) / 1.5));
        return THREE.MathUtils.lerp(baseY, floorY, t);
      },
    },
    {
      id: 'hospital_interior_floor',
      kind: 'interior',
      minX: hx - 6.5,
      maxX: hx + 6.5,
      minZ: hz - 5.1,
      maxZ: hz + 4.9,
      getElevation: () => floorY,
    },
  );

  // 2. Front Veranda Columns & Portico Roof (-Z facade)
  const colGeo = track(new THREE.BoxGeometry(0.32, 3.3, 0.32));
  for (const cx of [-6.2, -2.1, 2.1, 6.2]) {
    const col = new THREE.Mesh(colGeo, materials.hospitalPlaster);
    col.position.set(cx, 2.02, -4.9);
    col.castShadow = true;
    group.add(col);
    circleObstacles.push({ id: `hosp_col_${cx}`, x: hx + cx, z: hz - 4.9, radius: 0.25 });
  }

  // Red Khmer clinic cross emblem mounted on front portico lintel
  const lintel = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.6, 0.65, 0.28)),
    materials.hospitalPlaster,
  );
  lintel.position.set(0, 3.45, -4.9);
  group.add(lintel);

  const crossH = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.55, 0.16, 0.06)),
    materials.pagodaTile,
  );
  crossH.position.set(0, 3.45, -5.06);
  const crossV = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.16, 0.55, 0.06)),
    materials.pagodaTile,
  );
  crossV.position.set(0, 3.45, -5.06);
  group.add(crossH, crossV);

  // 3. Exterior & Partition Walls with Wide Accessible Doorways
  const wallH = 3.25;
  const wallY = 0.38 + wallH * 0.5;

  const addWall = (id: string, x: number, z: number, w: number, d: number) => {
    const m = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, wallH, d)),
      materials.hospitalPlaster,
    );
    m.position.set(x, wallY, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    aabbObstacles.push({
      id,
      minX: hx + x - w * 0.5,
      maxX: hx + x + w * 0.5,
      minZ: hz + z - d * 0.5,
      maxZ: hz + z + d * 0.5,
    });
  };

  // Back wall (+Z), West & East outer walls
  addWall('hosp_back_wall', 0, 4.75, 13.0, 0.24);
  addWall('hosp_west_wall', -6.4, 0.65, 0.24, 8.2);
  addWall('hosp_east_wall', 6.4, 0.65, 0.24, 8.2);

  // Front wall (-Z = -3.4) leaving wide 2.6m central open doorway (-1.3..1.3)
  addWall('hosp_front_left', -3.9, -3.4, 5.2, 0.24);
  addWall('hosp_front_right', 3.9, -3.4, 5.2, 0.24);

  // Interior wing partitions dividing reception lobby (-2.2..2.2) from East & West wards, with 2.4m doorways
  addWall('hosp_part_w_n', -2.2, -1.8, 0.2, 3.0);
  addWall('hosp_part_w_s', -2.2, 3.3, 0.2, 2.7);
  addWall('hosp_part_e_n', 2.2, -1.8, 0.2, 3.0);
  addWall('hosp_part_e_s', 2.2, 3.3, 0.2, 2.7);

  // Pitched clay-tile hospital roof
  for (const side of [-1, 1]) {
    const roof = new THREE.Mesh(
      track(new THREE.BoxGeometry(14.6, 0.16, 6.2)),
      materials.shrineRoofTile,
    );
    roof.position.set(0, 4.65, side * 2.55);
    roof.rotation.x = side * 0.36;
    roof.castShadow = true;
    group.add(roof);
  }

  // 4. Interior Props: Reception Counter, Rusted Hospital Beds, IV Stands & Medicine Cabinets
  const desk = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 0.92, 0.72)),
    materials.teakPlanks,
  );
  desk.position.set(0, 0.84, 1.4);
  group.add(desk);
  aabbObstacles.push({
    id: 'hosp_reception_desk',
    minX: hx - 1.15,
    maxX: hx + 1.15,
    minZ: hz + 1.0,
    maxZ: hz + 1.8,
  });

  const bedFrameGeo = track(new THREE.BoxGeometry(1.15, 0.45, 2.1));
  const mattressGeo = track(new THREE.BoxGeometry(1.05, 0.16, 1.95));
  const ivPoleGeo = track(new THREE.CylinderGeometry(0.025, 0.03, 1.75, 6));

  const bedCoords: Array<[number, number, number]> = [
    [-4.8, -1.6, 0.04],
    [-4.8, 2.6, -0.05],
    [4.8, -1.6, -0.06],
    [4.8, 2.6, 0.08],
  ];
  for (let b = 0; b < bedCoords.length; b++) {
    const [bx, bz, rotY] = bedCoords[b];
    const bed = new THREE.Group();
    bed.position.set(bx, 0.38, bz);
    bed.rotation.y = rotY;
    const frame = new THREE.Mesh(bedFrameGeo, materials.rustedIron);
    frame.position.y = 0.25;
    bed.add(frame);
    const mattress = new THREE.Mesh(mattressGeo, materials.storyPaper);
    mattress.position.y = 0.54;
    bed.add(mattress);
    if (b % 2 === 0) {
      const iv = new THREE.Mesh(ivPoleGeo, materials.rustedIron);
      iv.position.set(bx < 0 ? 0.78 : -0.78, 0.88, -0.65);
      iv.rotation.z = 0.14;
      bed.add(iv);
    }
    group.add(bed);
    aabbObstacles.push({
      id: `hosp_bed_${b}`,
      minX: hx + bx - 0.65,
      maxX: hx + bx + 0.65,
      minZ: hz + bz - 1.1,
      maxZ: hz + bz + 1.1,
    });
  }

  // Overturned cabinet in West ward
  const cabinet = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.75, 1.65, 1.1)),
    materials.rustedIron,
  );
  cabinet.position.set(-5.7, 0.76, 0.4);
  cabinet.rotation.z = -1.25;
  group.add(cabinet);
  circleObstacles.push({ id: 'hosp_fallen_cabinet', x: hx - 5.2, z: hz + 0.4, radius: 0.7 });

  // 5. Eerie Cold Emergency Light + Front Portico Warm Lantern
  const wardLight = new THREE.PointLight(0x88cfc4, 4.2, 16, 1.55);
  wardLight.position.set(0, 3.05, 0.2);
  group.add(wardLight);
  lights.push(wardLight);

  const porchLight = new THREE.PointLight(0xff9c4a, 3.6, 14, 1.6);
  porchLight.position.set(0, 3.05, -4.4);
  group.add(porchLight);
  lights.push(porchLight);

  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    aabbObstacles,
    walkableZones,
    update: (elapsed: number, lightFlickerMult = 1, lanternFactor = 1) => {
      const buzz = Math.sin(elapsed * 29) > 0.72 ? 0.42 : 1.0;
      wardLight.intensity = 4.0 * buzz * lightFlickerMult * (0.45 + 0.55 * lanternFactor);
      porchLight.intensity = (3.4 + Math.sin(elapsed * 5.1) * 0.22) * lanternFactor;
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
