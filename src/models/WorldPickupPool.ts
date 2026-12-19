import * as THREE from 'three';
import {
  getPickupWorldY,
  WORLD_PICKUPS,
  type PickupKind,
  type WorldPickupDef,
} from '../systems/QuestSystem';

interface PickupInstance {
  def: WorldPickupDef;
  mesh: THREE.Group;
  ring: THREE.Mesh;
  baseY: number;
  collected: boolean;
}

export class WorldPickupPool {
  private readonly root = new THREE.Group();
  private readonly items: PickupInstance[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(private readonly scene: THREE.Scene) {
    this.root.name = 'WorldPickupPool';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const batBodyGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.24, 10));
    const batCapGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8));
    const medBoxGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.14, 0.22));
    const medCrossHGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.02, 0.045));
    const medCrossVGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.02, 0.14));
    const keyRingGeo = trackGeo(new THREE.TorusGeometry(0.08, 0.022, 8, 14));
    const keyBladeGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.025, 0.04));
    const docGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.035, 0.3));
    const ringGeo = trackGeo(new THREE.RingGeometry(0.22, 0.3, 18));
    ringGeo.rotateX(-Math.PI / 2);

    const batMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8a842,
        emissive: 0x5c3c08,
        emissiveIntensity: 0.75,
        roughness: 0.35,
        metalness: 0.55,
      }),
    );
    const batCapMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.5, metalness: 0.7 }),
    );
    const medMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8e0d8,
        emissive: 0x1e4a2b,
        emissiveIntensity: 0.45,
        roughness: 0.5,
      }),
    );
    const medCrossMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc93a2b,
        emissive: 0x6e120a,
        emissiveIntensity: 0.6,
        roughness: 0.4,
      }),
    );
    const keyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0c965,
        emissive: 0x7a560e,
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.85,
      }),
    );
    const docMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe9dec4,
        emissive: 0x4a3b1f,
        emissiveIntensity: 0.55,
        roughness: 0.82,
      }),
    );

    const ringMats: Record<PickupKind, THREE.MeshBasicMaterial> = {
      battery: trackMat(
        new THREE.MeshBasicMaterial({ color: 0xf3ba4f, transparent: true, opacity: 0.45 }),
      ),
      medkit: trackMat(
        new THREE.MeshBasicMaterial({ color: 0x5cd17a, transparent: true, opacity: 0.45 }),
      ),
      key: trackMat(
        new THREE.MeshBasicMaterial({ color: 0xffe078, transparent: true, opacity: 0.62 }),
      ),
      document: trackMat(
        new THREE.MeshBasicMaterial({ color: 0xaed4ff, transparent: true, opacity: 0.45 }),
      ),
    };

    for (let i = 0; i < WORLD_PICKUPS.length; i++) {
      const def = WORLD_PICKUPS[i];
      const baseY = getPickupWorldY(def);

      const g = new THREE.Group();
      g.position.set(def.x, baseY + 0.22, def.z);

      if (def.kind === 'battery') {
        const body = new THREE.Mesh(batBodyGeo, batMat);
        const cap = new THREE.Mesh(batCapGeo, batCapMat);
        cap.position.y = 0.14;
        g.add(body, cap);
      } else if (def.kind === 'medkit') {
        const box = new THREE.Mesh(medBoxGeo, medMat);
        const ch = new THREE.Mesh(medCrossHGeo, medCrossMat);
        ch.position.y = 0.075;
        const cv = new THREE.Mesh(medCrossVGeo, medCrossMat);
        cv.position.y = 0.075;
        g.add(box, ch, cv);
      } else if (def.kind === 'key') {
        const kr = new THREE.Mesh(keyRingGeo, keyMat);
        kr.position.x = -0.1;
        const kb = new THREE.Mesh(keyBladeGeo, keyMat);
        kb.position.x = 0.08;
        g.add(kr, kb);
      } else {
        const doc = new THREE.Mesh(docGeo, docMat);
        g.add(doc);
      }

      const ring = new THREE.Mesh(ringGeo, ringMats[def.kind]);
      ring.position.set(def.x, baseY + 0.03, def.z);

      this.root.add(g, ring);
      this.items.push({ def, mesh: g, ring, baseY, collected: false });
    }

    scene.add(this.root);
  }

  public reset(collectedIds?: ReadonlySet<string>): void {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const isCollected = collectedIds ? collectedIds.has(item.def.id) : false;
      item.collected = isCollected;
      item.mesh.visible = !isCollected;
      item.ring.visible = !isCollected;
    }
  }

  public markCollected(id: string): WorldPickupDef | null {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.def.id === id && !item.collected) {
        item.collected = true;
        item.mesh.visible = false;
        item.ring.visible = false;
        return item.def;
      }
    }
    return null;
  }

  public findNearestUncollected(
    x: number,
    z: number,
    isUnderground: boolean,
    maxRadius = 2.4,
  ): WorldPickupDef | null {
    let best: WorldPickupDef | null = null;
    let bestDistSq = maxRadius * maxRadius;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.collected || item.def.underground !== isUnderground) continue;
      const dx = x - item.def.x;
      const dz = z - item.def.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        best = item.def;
      }
    }
    return best;
  }

  public update(elapsed: number, playerIsUnderground: boolean): void {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.collected) continue;
      const layerMatch = item.def.underground === playerIsUnderground;
      item.mesh.visible = layerMatch;
      item.ring.visible = layerMatch;
      if (!layerMatch) continue;
      item.mesh.position.y = item.baseY + 0.24 + Math.sin(elapsed * 2.5 + i) * 0.05;
      item.mesh.rotation.y = elapsed * 1.15 + i * 0.6;
    }
  }

  public dispose(): void {
    this.scene.remove(this.root);
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
