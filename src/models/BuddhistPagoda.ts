import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface BuddhistPagodaHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  aabbObstacles: AabbObstacle[];
  walkableZones: WalkableZone[];
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createBuddhistPagoda(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): BuddhistPagodaHandle {
  const px = -38;
  const pz = -34;
  const baseY = getTerrainHeightAt(px, pz);

  const group = new THREE.Group();
  group.name = 'BuddhistPagodaComplex';
  group.position.set(px, baseY, pz);

  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const lights: THREE.PointLight[] = [];
  const circleObstacles: CircleObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];
  const walkableZones: WalkableZone[] = [];

  // 1. Stone Courtyard Paving & Perimeter Wall (Kampeng) with East Entrance Gate
  const courtGeo = track(new THREE.BoxGeometry(24, 0.1, 24));
  const court = new THREE.Mesh(courtGeo, materials.sandstone);
  court.position.y = 0.05;
  court.receiveShadow = true;
  group.add(court);

  const wallLongGeo = track(new THREE.BoxGeometry(24, 1.5, 0.45));
  const northWall = new THREE.Mesh(wallLongGeo, materials.pagodaPlaster);
  northWall.position.set(0, 0.75, -12);
  group.add(northWall);
  const southWall = new THREE.Mesh(wallLongGeo, materials.pagodaPlaster);
  southWall.position.set(0, 0.75, 12);
  group.add(southWall);
  const westWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.45, 1.5, 24)),
    materials.pagodaPlaster,
  );
  westWall.position.set(-12, 0.75, 0);
  group.add(westWall);

  // East wall with wide ceremonial entrance opening
  const eastSegGeo = track(new THREE.BoxGeometry(0.45, 1.5, 9.5));
  for (const ez of [-7.25, 7.25]) {
    const seg = new THREE.Mesh(eastSegGeo, materials.pagodaPlaster);
    seg.position.set(12, 0.75, ez);
    group.add(seg);
  }
  // Ornate Entrance Gate Pillars + Tiered Arch
  const gatePillarGeo = track(new THREE.BoxGeometry(0.75, 3.6, 0.75));
  for (const gz of [-2.4, 2.4]) {
    const gp = new THREE.Mesh(gatePillarGeo, materials.pagodaPlaster);
    gp.position.set(12, 1.8, gz);
    gp.castShadow = true;
    group.add(gp);
    circleObstacles.push({ id: `pagoda_gate_${gz}`, x: px + 12, z: pz + gz, radius: 0.5 });
  }
  const gateLintel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.75, 5.8)),
    materials.pagodaTile,
  );
  gateLintel.position.set(12, 3.7, 0);
  group.add(gateLintel);

  aabbObstacles.push(
    { id: 'pagoda_wall_n', minX: px - 12.2, maxX: px + 12.2, minZ: pz - 12.4, maxZ: pz - 11.6 },
    { id: 'pagoda_wall_s', minX: px - 12.2, maxX: px + 12.2, minZ: pz + 11.6, maxZ: pz + 12.4 },
    { id: 'pagoda_wall_w', minX: px - 12.4, maxX: px - 11.6, minZ: pz - 12.2, maxZ: pz + 12.2 },
  );

  // 2. Main Temple Sanctuary (Vihear) — respectful stepped plinth, colonnade, multi-tiered Khmer roof
  const vihearPlinthGeo = track(new THREE.BoxGeometry(8.8, 0.52, 11.4));
  const vihearPlinth = new THREE.Mesh(vihearPlinthGeo, materials.sandstone);
  vihearPlinth.position.set(-2.2, 0.28, -1.5);
  vihearPlinth.receiveShadow = true;
  group.add(vihearPlinth);

  const vihearColGeo = track(new THREE.CylinderGeometry(0.2, 0.24, 3.6, 10));
  for (const cx of [-6.0, 1.6]) {
    for (let cz = -6.4; cz <= 3.4; cz += 2.45) {
      const col = new THREE.Mesh(vihearColGeo, materials.pagodaPlaster);
      col.position.set(cx, 2.32, cz);
      col.castShadow = true;
      group.add(col);
      circleObstacles.push({
        id: `vihear_col_${cx}_${cz}`,
        x: px + cx,
        z: pz + cz,
        radius: 0.3,
      });
    }
  }

  // Sanctuary interior walls (open east/south entrance)
  const sanctBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 3.5, 0.24)),
    materials.pagodaPlaster,
  );
  sanctBack.position.set(-2.2, 2.28, -5.6);
  group.add(sanctBack);
  for (const sx of [-4.9, 0.5]) {
    const sanctSide = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 3.5, 6.8)),
      materials.pagodaPlaster,
    );
    sanctSide.position.set(sx, 2.28, -2.2);
    group.add(sanctSide);
  }

  // Multi-tiered Khmer Pagoda Roof
  for (const tier of [
    { w: 5.2, len: 12.2, y: 4.95, tilt: 0.52 },
    { w: 3.7, len: 10.6, y: 5.95, tilt: 0.65 },
  ]) {
    const roofHalf = track(new THREE.BoxGeometry(tier.w, 0.16, tier.len));
    for (const side of [-1, 1]) {
      const plane = new THREE.Mesh(roofHalf, materials.pagodaTile);
      plane.position.set(-2.2 + side * (tier.w * 0.43), tier.y, -1.5);
      plane.rotation.z = -side * tier.tilt;
      plane.castShadow = true;
      group.add(plane);
    }
  }

  const spireGeo = track(new THREE.ConeGeometry(0.14, 1.15, 6));
  for (const sz of [-6.9, 3.9]) {
    const spire = new THREE.Mesh(spireGeo, materials.brassHardware);
    spire.position.set(-2.2, 7.25, sz);
    group.add(spire);
  }

  // Respectful candlelit altar glow inside the sanctuary
  const sanctuaryGlow = new THREE.PointLight(WORLD_PALETTE.pagodaGoldHex, 5.2, 16, 1.45);
  sanctuaryGlow.position.set(-2.2, 2.4, -2.5);
  group.add(sanctuaryGlow);
  lights.push(sanctuaryGlow);

  // Walkable Vihear plinth & porch
  walkableZones.push({
    id: 'pagoda_vihear_floor',
    kind: 'interior',
    minX: px - 6.4,
    maxX: px + 2.0,
    minZ: pz - 5.2,
    maxZ: pz + 4.1,
    getElevation: () => baseY + 0.54,
  });

  // 3. Open-Sided Prayer Hall (Sala Chhan) + Hanging Bronze Bell
  const sala = new THREE.Group();
  sala.position.set(5.6, 0, -5.8);
  const salaPlinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.6, 0.42, 6.2)),
    materials.sandstone,
  );
  salaPlinth.position.y = 0.21;
  sala.add(salaPlinth);
  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-2.6, 2.6]) {
      const sp = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.12, 0.14, 2.8, 8)),
        materials.carvedGableWood,
      );
      sp.position.set(sx, 1.8, sz);
      sala.add(sp);
    }
  }
  const salaRoof = new THREE.Mesh(
    track(new THREE.ConeGeometry(4.6, 1.8, 4)),
    materials.pagodaTile,
  );
  salaRoof.rotation.y = Math.PI / 4;
  salaRoof.position.y = 4.05;
  sala.add(salaRoof);

  // Hanging old temple bell (Choung)
  const bellGeo = track(new THREE.CylinderGeometry(0.16, 0.28, 0.48, 12));
  const bell = new THREE.Mesh(bellGeo, materials.brassHardware);
  bell.position.set(-1.6, 2.35, 2.2);
  sala.add(bell);
  group.add(sala);

  walkableZones.push({
    id: 'pagoda_sala_floor',
    kind: 'interior',
    minX: px + 2.8,
    maxX: px + 8.4,
    minZ: pz - 8.9,
    maxZ: pz - 2.7,
    getElevation: () => baseY + 0.44,
  });

  // 4. Monastic Building (Kuti) + Stone Chedi Stupas
  const kuti = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.8, 2.8, 4.4)),
    materials.teakPlanks,
  );
  kuti.position.set(5.4, 1.4, 6.2);
  kuti.castShadow = true;
  group.add(kuti);
  const kutiRoof = new THREE.Mesh(
    track(new THREE.ConeGeometry(4.9, 1.5, 4)),
    materials.shrineRoofTile,
  );
  kutiRoof.rotation.y = Math.PI / 4;
  kutiRoof.position.set(5.4, 3.55, 6.2);
  group.add(kutiRoof);
  aabbObstacles.push({
    id: 'pagoda_kuti',
    minX: px + 1.9,
    maxX: px + 8.9,
    minZ: pz + 3.9,
    maxZ: pz + 8.5,
  });

  // Chedi Stupas
  const chediProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.0, 0),
    new THREE.Vector2(0.85, 0.7),
    new THREE.Vector2(0.55, 1.4),
    new THREE.Vector2(0.24, 2.5),
    new THREE.Vector2(0.05, 3.6),
  ];
  const chediGeo = track(new THREE.LatheGeometry(chediProfile, 14));
  for (const [cx, cz] of [
    [-7.6, 6.8],
    [-3.6, 7.6],
  ]) {
    const chedi = new THREE.Mesh(chediGeo, materials.pagodaPlaster);
    chedi.position.set(cx, 0.1, cz);
    chedi.castShadow = true;
    group.add(chedi);
    circleObstacles.push({ id: `chedi_${cx}`, x: px + cx, z: pz + cz, radius: 1.05 });
  }

  const gateLantern = new THREE.PointLight(WORLD_PALETTE.lanternWarmHex, 4.5, 15, 1.55);
  gateLantern.position.set(10.5, 2.8, 0);
  group.add(gateLantern);
  lights.push(gateLantern);

  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    aabbObstacles,
    walkableZones,
    update: (elapsed: number) => {
      bell.rotation.z = Math.sin(elapsed * 0.9) * 0.03;
      sanctuaryGlow.intensity = 5.0 + Math.sin(elapsed * 3.1) * 0.22;
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
