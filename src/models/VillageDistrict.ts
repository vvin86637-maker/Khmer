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
  update: (elapsed: number) => void;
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

  // ---------------------------------------------------------------------------
  // 1. WEST ABANDONED STILT HOUSE (-15.5, 5.5) — Accessible interior
  // ---------------------------------------------------------------------------
  {
    const hx = -15.5;
    const hz = 5.5;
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
          id: `west_stilt_${sx}_${sz}`,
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

    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(sideWallGeo, materials.teakPlanks);
      sw.position.set(side * 2.55, 2.75, -0.7);
      house.add(sw);
      const fp = new THREE.Mesh(frontSideGeo, materials.teakPlanks);
      fp.position.set(side * 1.65, 2.75, 1.2);
      house.add(fp);
    }

    // Slanted damaged thatch roof
    for (const side of [-1, 1]) {
      const r = new THREE.Mesh(roofHalfGeo, materials.thatchRoof);
      r.position.set(side * 1.55, 4.75, -0.2);
      r.rotation.z = -side * 0.56;
      r.castShadow = true;
      house.add(r);
    }

    // Accessible stairs on +X side facing village center
    for (let s = 0; s < 5; s++) {
      const frac = (s + 0.5) / 5;
      const tread = new THREE.Mesh(treadGeo, materials.teakPlanks);
      tread.position.set(0, frac * 1.55 + 0.08, 3.6 - frac * 1.15);
      house.add(tread);
    }

    // Interior story details: overturned wooden stool & torn papers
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

    const glow = new THREE.PointLight(0xff8e42, 2.8, 11, 1.6);
    glow.position.set(0, 2.9, 0.4);
    house.add(glow);
    lights.push(glow);

    walkableZones.push(
      {
        id: 'west_house_deck',
        kind: 'interior',
        minX: hx - 2.3,
        maxX: hx + 2.3,
        minZ: hz - 2.4,
        maxZ: hz + 2.7,
        getElevation: () => floorTopY,
      },
      {
        id: 'west_house_stairs',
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
  }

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

    // X-boarded plank barricades locking the house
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

    // Rice Storage Granary (Chong-kroe) beside East house
    const granary = new THREE.Group();
    granary.position.set(-4.6, 0, -2.5);
    const gBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.4, 1.65, 2.4)),
      materials.teakPlanks,
    );
    gBox.position.y = 1.6;
    gBox.castShadow = true;
    granary.add(gBox);
    const gTrimGeo = track(new THREE.BoxGeometry(2.54, 0.14, 2.54));
    const gTrim = new THREE.Mesh(gTrimGeo, materials.darkStiltTimber);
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

    // Outdoor clay cooking stove (Chhang-kran) + stacked firewood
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

    // Abandoned Wooden Ox-Cart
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
  // 3. ABANDONED VILLAGE MARKETPLACE (11.5, 24.5)
  // ---------------------------------------------------------------------------
  {
    const mx = 11.5;
    const mz = 24.5;
    const my = getTerrainHeightAt(mx, mz);
    const market = new THREE.Group();
    market.position.set(mx, my, mz);

    const stallOffsets: Array<[number, number, number]> = [
      [-3.4, -1.8, 0.22],
      [2.8, -1.4, -0.25],
      [0.2, 3.4, 3.05],
    ];
    const counterGeo = track(new THREE.BoxGeometry(2.8, 0.82, 1.1));
    const poleGeo = track(new THREE.CylinderGeometry(0.05, 0.06, 2.35, 6));
    const canopyGeo = track(new THREE.BoxGeometry(3.2, 0.09, 1.8));
    const basketGeo = track(new THREE.CylinderGeometry(0.28, 0.18, 0.34, 10));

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
      const canopy = new THREE.Mesh(canopyGeo, materials.thatchRoof);
      canopy.position.set(0, 2.32, 0);
      canopy.rotation.x = 0.16;
      stall.add(canopy);

      const basket = new THREE.Mesh(basketGeo, materials.carvedGableWood);
      basket.position.set(0.65, 1.0, 0.1);
      stall.add(basket);

      market.add(stall);
      circleObstacles.push({
        id: `market_stall_${s}`,
        x: mx + sx,
        z: mz + sz,
        radius: 1.45,
      });
    }

    const marketLamp = new THREE.PointLight(0xff9c42, 4.4, 15, 1.55);
    marketLamp.position.set(0, 2.6, 0.5);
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
    update: (elapsed: number) => {
      for (let i = 0; i < lights.length; i++) {
        lights[i].intensity += Math.sin(elapsed * 5.2 + i) * 0.01;
      }
    },
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
    },
  };
}
