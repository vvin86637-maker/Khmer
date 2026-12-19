import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';
import { getTerrainHeightAt } from '../systems/terrainMath';

export interface VillageDistrictHandle {
  group: THREE.Group;
  lights: THREE.PointLight[];
  circleObstacles: CircleObstacle[];
  aabbObstacles: AabbObstacle[];
  walkableZones: WalkableZone[];
  update: (elapsed: number, lanternFactor?: number) => void;
  dispose: () => void;
}

export function createVillageDistrict(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): VillageDistrictHandle {
  const group = new THREE.Group();
  group.name = 'CambodianVillageDistrict';
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const lights: THREE.PointLight[] = [];
  const circleObstacles: CircleObstacle[] = [];
  const aabbObstacles: AabbObstacle[] = [];
  const walkableZones: WalkableZone[] = [];

  // Shared house primitives
  const stiltGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 8));
  const deckGeo = track(new THREE.BoxGeometry(5.4, 0.14, 5.8));
  const roofHalfGeo = track(new THREE.BoxGeometry(3.7, 0.14, 6.4));
  const backWallGeo = track(new THREE.BoxGeometry(5.2, 2.35, 0.14));
  const sideWallGeo = track(new THREE.BoxGeometry(0.14, 2.35, 3.8));
  const frontSideGeo = track(new THREE.BoxGeometry(1.85, 2.35, 0.14));
  const treadGeo = track(new THREE.BoxGeometry(1.1, 0.08, 0.24));
  const finialGeo = track(new THREE.ConeGeometry(0.11, 0.58, 4));

  /**
   * Reusable helper constructing an accessible raised Khmer wooden stilt house with
   * open interior, stairs facing +Z, wall collisions, and optional interior prop.
   */
  const buildAccessibleKhmerHouse = (
    idPrefix: string,
    hx: number,
    hz: number,
    roofMat: THREE.Material,
    lampColor: number,
    propKind: 'stool' | 'loom' | 'table' | 'fish_trap',
  ) => {
    const hy = getTerrainHeightAt(hx, hz);
    const floorTopY = hy + 1.62;
    const house = new THREE.Group();
    house.position.set(hx, hy, hz);

    for (const sx of [-2.3, 0, 2.3]) {
      for (const sz of [-2.4, 0, 2.4]) {
        const stilt = new THREE.Mesh(stiltGeo, materials.darkStiltTimber);
        stilt.position.set(sx, 0.78, sz);
        stilt.castShadow = true;
        house.add(stilt);
        circleObstacles.push({
          id: `${idPrefix}_stilt_${sx}_${sz}`,
          x: hx + sx,
          z: hz + sz,
          radius: 0.24,
        });
      }
    }

    const deck = new THREE.Mesh(deckGeo, materials.teakPlanks);
    deck.position.set(0, 1.55, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    house.add(deck);

    const bw = new THREE.Mesh(backWallGeo, materials.teakPlanks);
    bw.position.set(0, 2.75, -2.6);
    house.add(bw);
    aabbObstacles.push({
      id: `${idPrefix}_back_wall`,
      minX: hx - 2.6,
      maxX: hx + 2.6,
      minZ: hz - 2.72,
      maxZ: hz - 2.48,
    });

    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(sideWallGeo, materials.teakPlanks);
      sw.position.set(side * 2.55, 2.75, -0.7);
      house.add(sw);
      aabbObstacles.push({
        id: `${idPrefix}_side_wall_${side}`,
        minX: hx + side * 2.55 - 0.1,
        maxX: hx + side * 2.55 + 0.1,
        minZ: hz - 2.6,
        maxZ: hz + 1.2,
      });

      const fp = new THREE.Mesh(frontSideGeo, materials.teakPlanks);
      fp.position.set(side * 1.65, 2.75, 1.2);
      house.add(fp);
      aabbObstacles.push({
        id: `${idPrefix}_front_panel_${side}`,
        minX: hx + side * 1.65 - 0.92,
        maxX: hx + side * 1.65 + 0.92,
        minZ: hz + 1.1,
        maxZ: hz + 1.32,
      });
    }

    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(roofHalfGeo, roofMat);
      r.position.set(side * 1.55, 4.75, -0.2);
      r.rotation.z = -side * 0.56;
      r.castShadow = true;
      house.add(r);
    }

    // Carved Khmer Chofa roof ridge finials
    for (const fz of [-3.35, 2.95]) {
      const finial = new THREE.Mesh(finialGeo, materials.carvedGableWood);
      finial.position.set(0, 5.85, fz);
      finial.rotation.x = fz < 0 ? -0.24 : 0.24;
      house.add(finial);
    }

    // Accessible stairs on +Z face
    for (let s = 0; s < 5; s++) {
      const frac = (s + 0.5) / 5;
      const tread = new THREE.Mesh(treadGeo, materials.teakPlanks);
      tread.position.set(0, frac * 1.55 + 0.08, 3.6 - frac * 1.15);
      house.add(tread);
    }

    // Interior storytelling furniture
    if (propKind === 'stool') {
      const stool = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.45, 0.4, 0.45)),
        materials.carvedGableWood,
      );
      stool.position.set(-0.8, 1.82, -1.2);
      stool.rotation.z = 1.15;
      house.add(stool);

      const paper = new THREE.Mesh(
        track(new THREE.PlaneGeometry(0.38, 0.28)),
        materials.storyPaper,
      );
      paper.rotation.x = -Math.PI / 2;
      paper.position.set(0.5, 1.64, -0.6);
      house.add(paper);
    } else if (propKind === 'loom') {
      const loomFrame = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.5, 1.25, 0.9)),
        materials.carvedGableWood,
      );
      loomFrame.position.set(-1.1, 2.24, -1.2);
      house.add(loomFrame);
      const silkCloth = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.25, 0.05, 0.72)),
        materials.pagodaTile,
      );
      silkCloth.position.set(-1.1, 2.38, -1.2);
      house.add(silkCloth);
    } else if (propKind === 'table') {
      const table = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.25, 0.45, 0.85)),
        materials.carvedGableWood,
      );
      table.position.set(0.95, 1.85, -1.1);
      house.add(table);
      const pot = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.14, 0.18, 0.26, 8)),
        materials.clayJar,
      );
      pot.position.set(0.95, 2.2, -1.1);
      house.add(pot);
    } else {
      const trap = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.28, 0.42, 0.95, 8)),
        materials.bamboo,
      );
      trap.position.set(1.2, 2.05, -1.2);
      trap.rotation.z = 1.42;
      house.add(trap);
    }

    const glow = new THREE.PointLight(lampColor, 2.9, 12, 1.6);
    glow.position.set(0, 2.9, 0.4);
    house.add(glow);
    lights.push(glow);

    walkableZones.push(
      {
        id: `${idPrefix}_deck`,
        kind: 'interior',
        minX: hx - 2.3,
        maxX: hx + 2.3,
        minZ: hz - 2.4,
        maxZ: hz + 2.7,
        getElevation: () => floorTopY,
      },
      {
        id: `${idPrefix}_stairs`,
        kind: 'stair',
        minX: hx - 0.75,
        maxX: hx + 0.75,
        minZ: hz + 2.3,
        maxZ: hz + 3.85,
        getElevation: (_x, z) => {
          const t = Math.max(0, Math.min(1, (hz + 3.85 - z) / 1.55));
          return THREE.MathUtils.lerp(hy, floorTopY, t);
        },
      },
    );

    group.add(house);
  };

  // 1. WEST ABANDONED STILT HOUSE (-15.5, 5.5) + 3 NEW KHMER STILT HOUSES
  buildAccessibleKhmerHouse('west_house', -15.5, 5.5, materials.thatchRoof, 0xff8e42, 'stool');
  buildAccessibleKhmerHouse('weaver_house', -18.5, -18.5, materials.shrineRoofTile, 0xffa652, 'loom');
  buildAccessibleKhmerHouse('elder_house', 14.5, -18.5, materials.shrineRoofTile, 0xff9840, 'table');
  buildAccessibleKhmerHouse('fisherman_house', 18.5, 36.0, materials.thatchRoof, 0xffa85c, 'fish_trap');

  // ---------------------------------------------------------------------------
  // 2. EAST LOCKED HOUSE (15.5, 6.5) + RICE GRANARY + OUTDOOR COOKING + OX-CART
  // ---------------------------------------------------------------------------
  {
    const ex = 15.5;
    const ez = 6.5;
    const ey = getTerrainHeightAt(ex, ez);
    const eastGroup = new THREE.Group();
    eastGroup.position.set(ex, ey, ez);

    for (const sx of [-2.3, 2.3]) {
      for (const sz of [-2.4, 2.4]) {
        const stilt = new THREE.Mesh(stiltGeo, materials.darkStiltTimber);
        stilt.position.set(sx, 0.78, sz);
        eastGroup.add(stilt);
      }
    }
    const deck = new THREE.Mesh(deckGeo, materials.teakPlanks);
    deck.position.set(0, 1.55, 0);
    eastGroup.add(deck);

    const cabin = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.1, 2.3, 4.8)),
      materials.teakPlanks,
    );
    cabin.position.set(0, 2.75, -0.3);
    cabin.castShadow = true;
    eastGroup.add(cabin);

    const plankGeo = track(new THREE.BoxGeometry(1.75, 0.16, 0.08));
    for (const rotZ of [0.45, -0.45]) {
      const board = new THREE.Mesh(plankGeo, materials.carvedGableWood);
      board.position.set(0, 2.65, 2.16);
      board.rotation.z = rotZ;
      eastGroup.add(board);
    }

    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(roofHalfGeo, materials.thatchRoof);
      r.position.set(side * 1.55, 4.75, -0.2);
      r.rotation.z = -side * 0.56;
      r.castShadow = true;
      eastGroup.add(r);
    }

    aabbObstacles.push({
      id: 'east_locked_house',
      minX: ex - 2.8,
      maxX: ex + 2.8,
      minZ: ez - 3.0,
      maxZ: ez + 3.0,
    });

    const granary = new THREE.Group();
    granary.position.set(-4.6, 0, -2.5);
    const gBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.4, 1.65, 2.4)),
      materials.teakPlanks,
    );
    gBox.position.y = 1.6;
    gBox.castShadow = true;
    granary.add(gBox);
    const gTrim = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.54, 0.14, 2.54)),
      materials.darkStiltTimber,
    );
    gTrim.position.y = 0.85;
    granary.add(gTrim);
    const gRoof = new THREE.Mesh(
      track(new THREE.ConeGeometry(2.15, 1.32, 4)),
      materials.thatchRoof,
    );
    gRoof.rotation.y = Math.PI / 4;
    gRoof.position.y = 3.05;
    gRoof.castShadow = true;
    granary.add(gRoof);
    for (const gx of [-0.95, 0.95]) {
      for (const gz of [-0.95, 0.95]) {
        const gs = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.08, 0.1, 0.95, 6)),
          materials.darkStiltTimber,
        );
        gs.position.set(gx, 0.48, gz);
        granary.add(gs);
      }
    }
    eastGroup.add(granary);
    aabbObstacles.push({
      id: 'rice_granary',
      minX: ex - 5.9,
      maxX: ex - 3.3,
      minZ: ez - 3.8,
      maxZ: ez - 1.2,
    });

    const stove = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.42, 0.48, 0.55, 10)),
      materials.clayJar,
    );
    stove.position.set(-3.2, 0.28, 3.2);
    eastGroup.add(stove);

    const emberLight = new THREE.PointLight(0xff5e1f, 2.2, 8, 1.8);
    emberLight.position.set(-3.2, 0.72, 3.2);
    eastGroup.add(emberLight);
    lights.push(emberLight);

    const cart = new THREE.Group();
    cart.position.set(4.1, 0.68, 3.6);
    cart.rotation.y = -0.45;
    const bed = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.5, 0.14, 2.6)),
      materials.teakPlanks,
    );
    cart.add(bed);
    const wheelGeo = track(new THREE.TorusGeometry(0.62, 0.07, 6, 14));
    wheelGeo.rotateY(Math.PI / 2);
    for (const wx of [-0.88, 0.88]) {
      const wheel = new THREE.Mesh(wheelGeo, materials.darkStiltTimber);
      wheel.position.set(wx, -0.05, 0);
      cart.add(wheel);
    }
    eastGroup.add(cart);
    circleObstacles.push({ id: 'ox_cart', x: ex + 4.1, z: ez + 3.6, radius: 1.4 });

    group.add(eastGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. EXPANDED ABANDONED VILLAGE MARKETPLACE (11.5, 24.5) — 6 Stalls & Pergola
  // ---------------------------------------------------------------------------
  {
    const mx = 11.5;
    const mz = 24.5;
    const my = getTerrainHeightAt(mx, mz);
    const market = new THREE.Group();
    market.position.set(mx, my, mz);

    const stallOffsets: Array<[number, number, number]> = [
      [-3.6, -2.0, 0.22],
      [2.8, -1.8, -0.25],
      [-3.2, 3.4, 2.95],
      [3.1, 3.4, -2.9],
      [6.4, 0.8, -1.52],
      [-6.5, 0.9, 1.56],
    ];
    const counterGeo = track(new THREE.BoxGeometry(2.8, 0.82, 1.1));
    const poleGeo = track(new THREE.CylinderGeometry(0.05, 0.06, 2.35, 6));
    const canopyGeo = track(new THREE.BoxGeometry(3.2, 0.09, 1.8));
    const basketGeo = track(new THREE.CylinderGeometry(0.28, 0.18, 0.34, 10));
    const jarGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 10));

    for (let s = 0; s < stallOffsets.length; s++) {
      const [sx, sz, rotY] = stallOffsets[s];
      const stall = new THREE.Group();
      stall.position.set(sx, 0, sz);
      stall.rotation.y = rotY;

      const counter = new THREE.Mesh(counterGeo, materials.teakPlanks);
      counter.position.y = 0.42;
      counter.castShadow = true;
      stall.add(counter);

      for (const px of [-1.25, 1.25]) {
        for (const pz of [-0.45, 0.45]) {
          const pole = new THREE.Mesh(poleGeo, materials.bamboo);
          pole.position.set(px, 1.18, pz);
          stall.add(pole);
        }
      }
      const canopy = new THREE.Mesh(
        canopyGeo,
        s % 2 === 0 ? materials.thatchRoof : materials.shrineRoofTile,
      );
      canopy.position.set(0, 2.32, 0);
      canopy.rotation.x = 0.16;
      stall.add(canopy);

      const basket = new THREE.Mesh(basketGeo, materials.carvedGableWood);
      basket.position.set(0.65, 1.0, 0.1);
      stall.add(basket);

      const jar = new THREE.Mesh(jarGeo, materials.clayJar);
      jar.position.set(-0.58, 1.03, -0.08);
      stall.add(jar);

      market.add(stall);
      circleObstacles.push({
        id: `market_stall_${s}`,
        x: mx + sx,
        z: mz + sz,
        radius: 1.45,
      });
    }

    // Wooden market benches along center walkway
    const benchGeo = track(new THREE.BoxGeometry(1.75, 0.42, 0.48));
    for (const bz of [-4.6, 5.8]) {
      const bench = new THREE.Mesh(benchGeo, materials.darkStiltTimber);
      bench.position.set(0, 0.21, bz);
      market.add(bench);
      circleObstacles.push({ id: `market_bench_${bz}`, x: mx, z: mz + bz, radius: 0.78 });
    }

    const marketLamp = new THREE.PointLight(0xff9c42, 4.6, 17, 1.5);
    marketLamp.position.set(0, 2.7, 0.5);
    market.add(marketLamp);
    lights.push(marketLamp);

    group.add(market);
  }

  scene.add(group);

  return {
    group,
    lights,
    circleObstacles,
    aabbObstacles,
    walkableZones,
    update: (elapsed: number, lanternFactor = 1) => {
      for (let i = 0; i < lights.length; i++) {
        const base = i === lights.length - 1 ? 4.4 : 2.9;
        lights[i].intensity = (base + Math.sin(elapsed * 5.2 + i) * 0.24) * lanternFactor;
      }
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
