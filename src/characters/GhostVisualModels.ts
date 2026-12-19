import * as THREE from 'three';
import type { GhostAIState, GhostActorState, GhostTypeId } from '../systems/GhostAI';
import { smoothToward } from '../systems/playerState';
import { getTerrainHeightAt } from '../systems/terrainMath';

function createGhostShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(6, 10, 14, 0.65)');
    grad.addColorStop(0.6, 'rgba(6, 10, 14, 0.22)');
    grad.addColorStop(1, 'rgba(6, 10, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface GhostVisualRig {
  id: GhostTypeId;
  root: THREE.Group;
  updateVisual: (dt: number, actor: GhostActorState, elapsed: number) => void;
  dispose: (scene: THREE.Scene) => void;
}

function buildGhostRig(
  id: GhostTypeId,
  scene: THREE.Scene,
  shadowTex: THREE.CanvasTexture,
): GhostVisualRig {
  const root = new THREE.Group();
  root.name = `Ghost_${id}`;

  const bodyPivot = new THREE.Group();
  const torsoPivot = new THREE.Group();
  const headPivot = new THREE.Group();
  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const fadeableMaterials: THREE.MeshStandardMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = (mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    mat.transparent = true;
    materials.push(mat);
    fadeableMaterials.push(mat);
    return mat;
  };

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  materials.push(shadowMat);

  const shadowDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.55, 14)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  root.add(bodyPivot);
  bodyPivot.add(torsoPivot);

  let eyeMat: THREE.MeshStandardMaterial;
  let baseEyeIntensity = 2.0;

  if (id === 'village_ghost') {
    // 1. The Village Ghost — hunched ghostly villager in tattered dark sarong & ash skin
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6f7d84, roughness: 0.85, metalness: 0.04 }),
    );
    const clothMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x26262b, roughness: 0.94, metalness: 0.02 }),
    );
    const ragMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x423a35, roughness: 0.92, metalness: 0.02 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdff5ff,
        emissive: new THREE.Color(0x9bdcff),
        emissiveIntensity: 2.1,
        roughness: 0.2,
      }),
    );

    torsoPivot.position.set(0, 0.96, 0);
    const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.56, 0.22)), ragMat);
    chest.position.y = 0.28;
    torsoPivot.add(chest);

    const sampot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 0.52, 8)), clothMat);
    sampot.position.y = -0.18;
    torsoPivot.add(sampot);

    // Tattered trailing cloth strips
    for (const sx of [-0.14, 0.14]) {
      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.45, 0.03)), clothMat);
      strip.position.set(sx, -0.36, 0.14);
      strip.rotation.x = 0.18;
      torsoPivot.add(strip);
    }

    headPivot.position.set(0, 0.58, -0.06);
    torsoPivot.add(headPivot);
    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.21, 0.26, 0.22)), skinMat);
    head.position.y = 0.13;
    headPivot.add(head);

    for (const ex of [-0.052, 0.052]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 6, 6)), eyeMat);
      eye.position.set(ex, 0.15, -0.108);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.5, 0);
      torsoPivot.add(pivot);
      const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.03, 0.62, 7)), skinMat);
      arm.position.y = -0.31;
      pivot.add(arm);
      const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.04, 0.14, 5)), clothMat);
      claw.rotation.x = Math.PI;
      claw.position.y = -0.66;
      pivot.add(claw);
    };
    buildArm(leftArmPivot, -0.24);
    buildArm(rightArmPivot, 0.24);

    const buildLeg = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.82, 0);
      bodyPivot.add(pivot);
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.042, 0.8, 7)), clothMat);
      leg.position.y = -0.4;
      pivot.add(leg);
    };
    buildLeg(leftLegPivot, -0.1);
    buildLeg(rightLegPivot, 0.1);
  } else if (id === 'white_woman') {
    // 2. The White-Clothed Woman — tall gliding spectral white funeral dress, long black hair veil
    const robeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9dfe3,
        emissive: new THREE.Color(0x1f2d38),
        emissiveIntensity: 0.45,
        roughness: 0.72,
        metalness: 0.04,
      }),
    );
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xbac4ca, roughness: 0.65, metalness: 0.02 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.9, metalness: 0.02 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe6ffff,
        emissive: new THREE.Color(0x88f2ff),
        emissiveIntensity: 2.4,
        roughness: 0.15,
      }),
    );
    baseEyeIntensity = 2.4;

    torsoPivot.position.set(0, 1.05, 0);
    const bodice = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.56, 10)), robeMat);
    bodice.position.y = 0.28;
    torsoPivot.add(bodice);

    // Flowing funeral skirt & shoulder sbai drape
    const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.42, 1.02, 12)), robeMat);
    skirt.position.y = -0.46;
    torsoPivot.add(skirt);

    const sbai = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.68, 0.24)), robeMat);
    sbai.position.set(-0.08, 0.26, 0.04);
    sbai.rotation.z = 0.18;
    torsoPivot.add(sbai);

    headPivot.position.set(0, 0.58, 0);
    torsoPivot.add(headPivot);
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.115, 10, 10)), skinMat);
    head.position.y = 0.14;
    headPivot.add(head);

    // Cascading long dark hair veil behind & around face
    const hairVeil = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.125, 0.17, 0.72, 10, 1, false, -0.4, Math.PI * 1.4)),
      hairMat,
    );
    hairVeil.position.set(0, -0.05, 0.03);
    headPivot.add(hairVeil);

    for (const ex of [-0.042, 0.042]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), eyeMat);
      eye.position.set(ex, 0.15, -0.105);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.52, 0);
      torsoPivot.add(pivot);
      const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 0.58, 8)), robeMat);
      sleeve.position.y = -0.29;
      pivot.add(sleeve);
    };
    buildArm(leftArmPivot, -0.21);
    buildArm(rightArmPivot, 0.21);
  } else if (id === 'forest_shadow') {
    // 3. The Forest Shadow — tall gaunt dark jungle silhouette with branch horns & amber predator eyes
    const shadowBodyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111713, roughness: 0.94, metalness: 0.06 }),
    );
    const barkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x222c20, roughness: 0.9, metalness: 0.04 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd584,
        emissive: new THREE.Color(0xff9c3b),
        emissiveIntensity: 2.5,
        roughness: 0.15,
      }),
    );
    baseEyeIntensity = 2.5;

    torsoPivot.position.set(0, 1.08, 0);
    const spineTorso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.11, 0.72, 7)), shadowBodyMat);
    spineTorso.position.y = 0.36;
    torsoPivot.add(spineTorso);

    // Jagged shoulder spikes
    for (const sx of [-0.2, 0.2]) {
      const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.38, 5)), barkMat);
      spike.position.set(sx, 0.76, 0.03);
      spike.rotation.z = -sx * 1.4;
      torsoPivot.add(spike);
    }

    headPivot.position.set(0, 0.74, -0.04);
    torsoPivot.add(headPivot);
    const skull = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.13, 0)), shadowBodyMat);
    skull.position.y = 0.13;
    skull.scale.set(0.85, 1.25, 0.95);
    headPivot.add(skull);

    // Branch-like antler crown
    for (const hx of [-0.09, 0.09]) {
      const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.035, 0.44, 5)), barkMat);
      horn.position.set(hx, 0.38, 0.02);
      horn.rotation.z = -hx * 2.6;
      horn.rotation.x = -0.18;
      headPivot.add(horn);
    }

    for (const ex of [-0.045, 0.045]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 6, 6)), eyeMat);
      eye.position.set(ex, 0.15, -0.11);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.68, 0);
      torsoPivot.add(pivot);
      const limb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.024, 0.85, 6)), shadowBodyMat);
      limb.position.y = -0.42;
      pivot.add(limb);
    };
    buildArm(leftArmPivot, -0.22);
    buildArm(rightArmPivot, 0.22);

    const buildLeg = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 1.05, 0);
      bodyPivot.add(pivot);
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.028, 1.05, 6)), shadowBodyMat);
      leg.position.y = -0.52;
      pivot.add(leg);
    };
    buildLeg(leftLegPivot, -0.11);
    buildLeg(rightLegPivot, 0.11);
  } else if (id === 'temple_guardian') {
    // 4. The Temple Guardian — towering sandstone Khmer warrior spirit with mokot crown & spectral spear
    const stoneMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6b675a, roughness: 0.86, metalness: 0.12 }),
    );
    const bronzeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9b7a42, roughness: 0.35, metalness: 0.78 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7effdf,
        emissive: new THREE.Color(0x3ad9b2),
        emissiveIntensity: 2.3,
        roughness: 0.2,
      }),
    );
    baseEyeIntensity = 2.3;

    torsoPivot.position.set(0, 1.04, 0);
    const chestArmor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.66, 0.3)), stoneMat);
    chestArmor.position.y = 0.33;
    torsoPivot.add(chestArmor);

    const breastplate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.38, 0.33)), bronzeMat);
    breastplate.position.y = 0.42;
    torsoPivot.add(breastplate);

    const waistGuard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.32, 0.42, 6)), stoneMat);
    waistGuard.position.y = -0.12;
    torsoPivot.add(waistGuard);

    headPivot.position.set(0, 0.68, 0);
    torsoPivot.add(headPivot);
    const helm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.23, 0.27, 0.23)), stoneMat);
    helm.position.y = 0.14;
    headPivot.add(helm);

    // Tiered Khmer mokot temple spire crown
    const crown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.46, 4)), bronzeMat);
    crown.rotation.y = Math.PI / 4;
    crown.position.y = 0.48;
    headPivot.add(crown);

    for (const ex of [-0.055, 0.055]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.02, 0.02)), eyeMat);
      eye.position.set(ex, 0.16, -0.118);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number, hasSpear: boolean) => {
      pivot.position.set(sx, 0.6, 0);
      torsoPivot.add(pivot);
      const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.055, 0.64, 7)), stoneMat);
      arm.position.y = -0.32;
      pivot.add(arm);

      if (hasSpear) {
        const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 2.05, 7)), bronzeMat);
        shaft.rotation.x = Math.PI * 0.42;
        shaft.position.set(0, -0.58, -0.25);
        pivot.add(shaft);

        const blade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.34, 4)), eyeMat);
        blade.rotation.x = -Math.PI * 0.58;
        blade.position.set(0, -0.32, -1.25);
        pivot.add(blade);
      }
    };
    buildArm(leftArmPivot, -0.31, false);
    buildArm(rightArmPivot, 0.31, true);

    const buildLeg = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.96, 0);
      bodyPivot.add(pivot);
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.07, 0.96, 7)), stoneMat);
      leg.position.y = -0.48;
      pivot.add(leg);
    };
    buildLeg(leftLegPivot, -0.14);
    buildLeg(rightLegPivot, 0.14);
  } else if (id === 'female_ghost') {
    // Female Ghost (Preay Srey) — tattered crimson silk sampot, dark sbai shawl, parted black hair curtains
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9aa4ab, roughness: 0.7, metalness: 0.04 }),
    );
    const sampotMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x562227,
        emissive: new THREE.Color(0x160709),
        emissiveIntensity: 0.25,
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    const sbaiMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1d1b22, roughness: 0.9, metalness: 0.03 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0a0b0e, roughness: 0.92, metalness: 0.02 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xebfcff,
        emissive: new THREE.Color(0x9cecff),
        emissiveIntensity: 2.35,
        roughness: 0.16,
      }),
    );
    baseEyeIntensity = 2.35;

    torsoPivot.position.set(0, 1.0, 0);
    const bodice = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.16, 0.52, 10)), sbaiMat);
    bodice.position.y = 0.26;
    torsoPivot.add(bodice);

    const sampot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.34, 0.96, 10)), sampotMat);
    sampot.position.y = -0.44;
    torsoPivot.add(sampot);

    // Diagonal shoulder sbai drape
    const sbaiDrape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.66, 0.23)), sbaiMat);
    sbaiDrape.position.set(-0.07, 0.24, 0.03);
    sbaiDrape.rotation.z = 0.24;
    torsoPivot.add(sbaiDrape);

    // Tattered trailing hem strips
    for (const sx of [-0.16, 0, 0.16]) {
      const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.025)), sampotMat);
      strip.position.set(sx, -0.82, 0.15);
      strip.rotation.x = 0.18;
      torsoPivot.add(strip);
    }

    headPivot.position.set(0, 0.56, -0.02);
    torsoPivot.add(headPivot);
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), skinMat);
    head.position.y = 0.13;
    headPivot.add(head);

    // Parted front/back hair locks framing face
    const hairBack = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.68, 9, 1, false, -0.45, Math.PI * 1.45)),
      hairMat,
    );
    hairBack.position.set(0, -0.06, 0.03);
    headPivot.add(hairBack);

    for (const hx of [-0.095, 0.095]) {
      const lock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.42, 0.08)), hairMat);
      lock.position.set(hx, 0.02, -0.05);
      headPivot.add(lock);
    }

    for (const ex of [-0.04, 0.04]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), eyeMat);
      eye.position.set(ex, 0.145, -0.1);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.48, 0);
      torsoPivot.add(pivot);
      const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.025, 0.6, 7)), skinMat);
      arm.position.y = -0.3;
      pivot.add(arm);
      const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.14, 5)), sbaiMat);
      claw.rotation.x = Math.PI;
      claw.position.y = -0.64;
      pivot.add(claw);
    };
    buildArm(leftArmPivot, -0.19);
    buildArm(rightArmPivot, 0.19);
  } else if (id === 'shadow_monster') {
    // Shadow Monster — towering void-black stalker, jagged dorsal shards, long claws, 3 crimson eyes
    const voidMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.96, metalness: 0.04 }),
    );
    const smokeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: 0.9, metalness: 0.08 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff5438,
        emissive: new THREE.Color(0xff2818),
        emissiveIntensity: 2.9,
        roughness: 0.12,
      }),
    );
    baseEyeIntensity = 2.9;

    torsoPivot.position.set(0, 1.05, 0);
    const chest = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.78, 7)), voidMat);
    chest.position.y = 0.39;
    torsoPivot.add(chest);

    // Jagged obsidian spine shards
    for (let s = 0; s < 4; s++) {
      const shard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.34, 4)), smokeMat);
      shard.position.set(0, 0.18 + s * 0.18, 0.17);
      shard.rotation.x = 0.85;
      torsoPivot.add(shard);
    }

    headPivot.position.set(0, 0.8, -0.08);
    torsoPivot.add(headPivot);
    const skull = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.145, 0)), voidMat);
    skull.scale.set(0.84, 1.32, 0.96);
    skull.position.y = 0.14;
    headPivot.add(skull);

    // Triple burning crimson predator eyes
    for (const [ex, ey] of [
      [-0.05, 0.16],
      [0.05, 0.16],
      [0, 0.22],
    ]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.02)), eyeMat);
      eye.position.set(ex, ey, -0.12);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.72, -0.04);
      torsoPivot.add(pivot);
      const limb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.024, 0.98, 6)), voidMat);
      limb.position.y = -0.49;
      pivot.add(limb);
      for (const cx of [-0.025, 0.025]) {
        const talon = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.018, 0.22, 4)), smokeMat);
        talon.rotation.x = Math.PI;
        talon.position.set(cx, -1.04, -0.02);
        pivot.add(talon);
      }
    };
    buildArm(leftArmPivot, -0.26);
    buildArm(rightArmPivot, 0.26);

    const buildLeg = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 1.02, 0);
      bodyPivot.add(pivot);
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.028, 1.02, 6)), voidMat);
      leg.position.y = -0.51;
      pivot.add(leg);
    };
    buildLeg(leftLegPivot, -0.12);
    buildLeg(rightLegPivot, 0.12);
  } else if (id === 'forest_spirit') {
    // Forest Spirit (Neak Ta Prei) — mossy banyan wood body, red/saffron sacred krama wrap, wooden mask & antlers
    const barkMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c2419, roughness: 0.94, metalness: 0.03 }),
    );
    const mossMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e331c, roughness: 0.9, metalness: 0.02 }),
    );
    const sacredClothMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x73261d, roughness: 0.85, metalness: 0.04 }),
    );
    const maskMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x564632, roughness: 0.72, metalness: 0.08 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd27a,
        emissive: new THREE.Color(0xff9c29),
        emissiveIntensity: 2.55,
        roughness: 0.18,
      }),
    );
    baseEyeIntensity = 2.55;

    torsoPivot.position.set(0, 1.04, 0);
    const trunkTorso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.15, 0.72, 7)), barkMat);
    trunkTorso.position.y = 0.36;
    torsoPivot.add(trunkTorso);

    // Sacred spirit cloth sash (Khmer Neak Ta offering cloth)
    const sash = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.24, 8)), sacredClothMat);
    sash.position.y = 0.14;
    torsoPivot.add(sash);

    const shoulderMoss = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.26)), mossMat);
    shoulderMoss.position.y = 0.68;
    torsoPivot.add(shoulderMoss);

    headPivot.position.set(0, 0.74, -0.02);
    torsoPivot.add(headPivot);
    const maskHead = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.1, 0.28, 7)), maskMat);
    maskHead.position.y = 0.14;
    headPivot.add(maskHead);

    // Crooked banyan branch antlers
    for (const hx of [-0.1, 0.1]) {
      const antler = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.5, 5)), barkMat);
      antler.position.set(hx, 0.42, 0);
      antler.rotation.z = -hx * 2.5;
      antler.rotation.x = -0.15;
      headPivot.add(antler);
    }

    for (const ex of [-0.046, 0.046]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.021, 6, 6)), eyeMat);
      eye.position.set(ex, 0.16, -0.11);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.64, 0);
      torsoPivot.add(pivot);
      const vineArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.026, 0.84, 6)), barkMat);
      vineArm.position.y = -0.42;
      pivot.add(vineArm);
      const leafCuff = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.22, 5)), mossMat);
      leafCuff.position.y = -0.22;
      pivot.add(leafCuff);
    };
    buildArm(leftArmPivot, -0.24);
    buildArm(rightArmPivot, 0.24);

    const buildLeg = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 1.0, 0);
      bodyPivot.add(pivot);
      const rootLeg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.045, 1.0, 6)), barkMat);
      rootLeg.position.y = -0.5;
      pivot.add(rootLeg);
    };
    buildLeg(leftLegPivot, -0.12);
    buildLeg(rightLegPivot, 0.12);
  } else if (id === 'haunted_monk') {
    // Haunted Monk Spirit — weathered saffron civara robes, wooden prayer beads, bronze chime staff
    const robeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x734418,
        emissive: new THREE.Color(0x211104),
        emissiveIntensity: 0.35,
        roughness: 0.84,
        metalness: 0.04,
      }),
    );
    const darkRobeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b290d, roughness: 0.88, metalness: 0.04 }),
    );
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8e9598, roughness: 0.72, metalness: 0.02 }),
    );
    const bronzeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb18e44, roughness: 0.3, metalness: 0.8 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2ffe9,
        emissive: new THREE.Color(0x70f2cb),
        emissiveIntensity: 2.45,
        roughness: 0.15,
      }),
    );
    baseEyeIntensity = 2.45;

    torsoPivot.position.set(0, 1.06, 0);
    const robeUpper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 10)), robeMat);
    robeUpper.position.y = 0.3;
    torsoPivot.add(robeUpper);

    const robeLower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.38, 1.04, 12)), darkRobeMat);
    robeLower.position.y = -0.44;
    torsoPivot.add(robeLower);

    // Monastic shoulder sash (kasaya drape)
    const kasaya = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 0.27)), robeMat);
    kasaya.position.set(-0.08, 0.28, 0.02);
    kasaya.rotation.z = 0.32;
    torsoPivot.add(kasaya);

    // Prayer beads collar ring
    const beadsRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.145, 0.022, 6, 14)), bronzeMat);
    beadsRing.rotation.x = Math.PI * 0.44;
    beadsRing.position.set(0, 0.56, -0.02);
    torsoPivot.add(beadsRing);

    headPivot.position.set(0, 0.62, 0);
    torsoPivot.add(headPivot);
    const shavedHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.118, 10, 10)), skinMat);
    shavedHead.scale.set(0.95, 1.12, 0.98);
    shavedHead.position.y = 0.14;
    headPivot.add(shavedHead);

    for (const ex of [-0.044, 0.044]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.019, 6, 6)), eyeMat);
      eye.position.set(ex, 0.15, -0.105);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number, withStaff: boolean) => {
      pivot.position.set(sx, 0.54, 0);
      torsoPivot.add(pivot);
      const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.08, 0.56, 8)), robeMat);
      sleeve.position.y = -0.28;
      pivot.add(sleeve);

      if (withStaff) {
        const staff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.85, 7)), bronzeMat);
        staff.position.set(0, -0.35, -0.24);
        staff.rotation.x = 0.28;
        pivot.add(staff);

        const finial = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.08, 0.018, 6, 12)), eyeMat);
        finial.position.set(0, 0.54, -0.49);
        pivot.add(finial);
      }
    };
    buildArm(leftArmPivot, -0.23, false);
    buildArm(rightArmPivot, 0.23, true);
  } else if (id === 'cemetery_ghost') {
    // Cemetery Ghost — grave shroud linen, hemp ritual cord bindings, gaunt ribs, jade eye sockets
    const shroudMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb7b4a8, roughness: 0.88, metalness: 0.03 }),
    );
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x626b67, roughness: 0.86, metalness: 0.05 }),
    );
    const cordMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x352b20, roughness: 0.94, metalness: 0.02 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbaffcc,
        emissive: new THREE.Color(0x52ff8f),
        emissiveIntensity: 2.35,
        roughness: 0.16,
      }),
    );
    baseEyeIntensity = 2.35;

    torsoPivot.position.set(0, 0.98, 0);
    const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.35, 0.58, 0.22)), skinMat);
    torso.position.y = 0.29;
    torsoPivot.add(torso);

    const lowerShroud = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.29, 0.56, 8)), shroudMat);
    lowerShroud.position.y = -0.18;
    torsoPivot.add(lowerShroud);

    // Ritual hemp bindings & rib straps
    for (const ry of [0.14, 0.3, 0.46]) {
      const bind = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.045, 0.24)), cordMat);
      bind.position.y = ry;
      torsoPivot.add(bind);
    }

    headPivot.position.set(0, 0.6, -0.04);
    torsoPivot.add(headPivot);
    const skull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.26, 0.21)), shroudMat);
    skull.position.y = 0.13;
    headPivot.add(skull);

    // Cracked funerary crown spire ornament
    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.06, 0.22, 4)), cordMat);
    spire.position.set(0, 0.34, 0.02);
    spire.rotation.z = 0.14;
    headPivot.add(spire);

    for (const ex of [-0.05, 0.05]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 6, 6)), eyeMat);
      eye.position.set(ex, 0.15, -0.106);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.52, 0);
      torsoPivot.add(pivot);
      const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.03, 0.66, 7)), shroudMat);
      arm.position.y = -0.33;
      pivot.add(arm);
      const wristCord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 6)), cordMat);
      wristCord.position.y = -0.58;
      pivot.add(wristCord);
    };
    buildArm(leftArmPivot, -0.24);
    buildArm(rightArmPivot, 0.24);

    const buildLeg = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.84, 0);
      bodyPivot.add(pivot);
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.042, 0.84, 7)), shroudMat);
      leg.position.y = -0.42;
      pivot.add(leg);
    };
    buildLeg(leftLegPivot, -0.11);
    buildLeg(rightLegPivot, 0.11);
  } else {
    // 6. Underground Creature — low feral cave predator with jagged jaw, crystal dorsal spines & claw arms
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2f3a40, roughness: 0.54, metalness: 0.18 }),
    );
    const spineMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x182026, roughness: 0.72, metalness: 0.14 }),
    );
    eyeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb0ffef,
        emissive: new THREE.Color(0x52f2d2),
        emissiveIntensity: 2.7,
        roughness: 0.14,
      }),
    );
    baseEyeIntensity = 2.7;

    torsoPivot.position.set(0, 0.82, 0);
    const carapace = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.25, 9, 8)), skinMat);
    carapace.scale.set(1.05, 1.42, 0.92);
    carapace.position.y = 0.26;
    torsoPivot.add(carapace);

    // Jagged glowing cavern crystal & stone dorsal spines along back
    for (let s = 0; s < 4; s++) {
      const mat = s % 2 === 0 ? spineMat : eyeMat;
      const fin = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.052, 0.32, 5)), mat);
      fin.position.set(0, 0.1 + s * 0.17, 0.24);
      fin.rotation.x = 0.98;
      torsoPivot.add(fin);
    }

    headPivot.position.set(0, 0.56, -0.16);
    torsoPivot.add(headPivot);
    const head = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.145, 0)), skinMat);
    head.scale.set(0.92, 0.95, 1.25);
    head.position.y = 0.08;
    headPivot.add(head);

    // Lower jaw fangs
    for (const fx of [-0.04, 0, 0.04]) {
      const fang = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.015, 0.075, 4)), eyeMat);
      fang.rotation.x = Math.PI;
      fang.position.set(fx, -0.01, -0.13);
      headPivot.add(fang);
    }

    // Three eerie cavern eyes
    for (const [ex, ey] of [
      [-0.055, 0.1],
      [0.055, 0.1],
      [0, 0.16],
    ]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.021, 6, 6)), eyeMat);
      eye.position.set(ex, ey, -0.14);
      headPivot.add(eye);
    }

    const buildArm = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.48, -0.08);
      torsoPivot.add(pivot);
      const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.026, 0.9, 6)), skinMat);
      arm.position.y = -0.45;
      pivot.add(arm);
      const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.22, 4)), spineMat);
      claw.rotation.x = Math.PI;
      claw.position.y = -0.96;
      pivot.add(claw);
    };
    buildArm(leftArmPivot, -0.26);
    buildArm(rightArmPivot, 0.26);

    const buildLeg = (pivot: THREE.Group, sx: number) => {
      pivot.position.set(sx, 0.76, 0);
      bodyPivot.add(pivot);
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.036, 0.76, 6)), spineMat);
      leg.position.y = -0.38;
      pivot.add(leg);
    };
    buildLeg(leftLegPivot, -0.14);
    buildLeg(rightLegPivot, 0.14);
  }

  scene.add(root);

  let stridePhase = 0;

  return {
    id,
    root,
    updateVisual: (dt: number, actor: GhostActorState, elapsed: number) => {
      const safeDt = Math.min(Math.max(0, dt), 0.05);
      root.visible = actor.spawned && actor.active && actor.fadeAlpha > 0.04;
      root.position.set(actor.x, actor.y, actor.z);
      root.rotation.y = actor.yaw;

      if (!root.visible) return;

      // Apply ghostly alpha fade for vanish/appear/retreat states
      for (let i = 0; i < fadeableMaterials.length; i++) {
        fadeableMaterials[i].opacity = actor.fadeAlpha;
      }
      shadowMat.opacity = 0.45 * actor.fadeAlpha;

      const aiState: GhostAIState = actor.state;
      const isMoving = actor.speed > 0.15;
      if (isMoving) {
        stridePhase += actor.speed * 2.4 * safeDt;
      }
      const sinP = Math.sin(stridePhase);

      let hoverY = 0;
      let torsoPitch = 0;
      let bodyRollZ = 0;
      let leftArmX = 0;
      let rightArmX = 0;
      let leftLegX = 0;
      let rightLegX = 0;
      let headTiltZ = 0;
      let headPitchX = 0;
      let eyeBoost = baseEyeIntensity;

      if (id === 'white_woman' || id === 'haunted_monk') {
        hoverY = 0.16 + Math.sin(elapsed * 2.1) * 0.08;
      } else if (id === 'female_ghost') {
        hoverY = 0.05 + Math.sin(elapsed * 3.0) * 0.04;
      }

      switch (aiState) {
        case 'IDLE':
        case 'SUSPICIOUS':
        case 'COOLDOWN': {
          torsoPitch =
            id === 'shadow_monster'
              ? -0.32
              : id === 'underground_entity'
                ? -0.38
                : id === 'village_ghost'
                  ? -0.18
                  : -0.05;
          if (id === 'female_ghost') {
            // Sudden disturbing Khmer ghost neck twitch
            headTiltZ = Math.sin(elapsed * 7.2) * 0.28 + Math.cos(elapsed * 3.1) * 0.16;
            headPitchX = -0.15;
          } else if (id === 'forest_spirit') {
            // Subtle tree-trunk sway in ambush stillness
            bodyRollZ = Math.sin(elapsed * 1.1) * 0.05;
            headTiltZ = Math.sin(elapsed * 1.8) * 0.09;
          } else {
            headTiltZ = aiState === 'SUSPICIOUS' ? Math.sin(elapsed * 3.1) * 0.24 : Math.sin(elapsed * 1.4) * 0.06;
          }
          leftArmX = id === 'haunted_monk' ? 0.55 : 0.15 + Math.sin(elapsed * 1.6) * 0.06;
          rightArmX =
            id === 'temple_guardian' || id === 'haunted_monk'
              ? 0.42
              : 0.15 - Math.sin(elapsed * 1.6) * 0.06;
          break;
        }
        case 'PATROL':
        case 'RETURN':
        case 'INVESTIGATE':
        case 'SEARCH': {
          torsoPitch =
            id === 'underground_entity'
              ? -0.52
              : id === 'shadow_monster'
                ? -0.38
                : id === 'haunted_monk'
                  ? -0.04
                  : -0.11;
          if (id === 'cemetery_ghost') {
            bodyRollZ = Math.sin(stridePhase) * 0.09; // stiff rigor-mortis lurch
          } else if (id === 'female_ghost') {
            headTiltZ = Math.sin(elapsed * 5.8) * 0.19;
          }
          leftLegX = id === 'haunted_monk' ? 0 : sinP * 0.48;
          rightLegX = id === 'haunted_monk' ? 0 : -sinP * (id === 'cemetery_ghost' ? 0.3 : 0.48);
          leftArmX = id === 'haunted_monk' ? 0.45 : -sinP * 0.42 + 0.24;
          rightArmX =
            id === 'temple_guardian' || id === 'haunted_monk'
              ? 0.36 + sinP * 0.12
              : sinP * 0.42 + 0.24;
          hoverY += Math.abs(Math.cos(stridePhase)) * 0.03;
          break;
        }
        case 'CHASE': {
          torsoPitch =
            id === 'underground_entity'
              ? -0.56
              : id === 'shadow_monster'
                ? -0.44
                : id === 'haunted_monk'
                  ? -0.16
                  : -0.28;
          leftLegX = id === 'haunted_monk' ? 0 : sinP * 0.88;
          rightLegX = id === 'haunted_monk' ? 0 : -sinP * 0.88;
          leftArmX = id === 'shadow_monster' ? 1.25 - sinP * 0.32 : 1.05 - sinP * 0.22;
          rightArmX =
            id === 'temple_guardian' || id === 'haunted_monk'
              ? 0.78
              : 1.05 + sinP * (id === 'shadow_monster' ? 0.32 : 0.22);
          headTiltZ =
            id === 'female_ghost'
              ? Math.sin(elapsed * 12) * 0.24
              : Math.sin(elapsed * 9.5) * 0.09;
          eyeBoost = baseEyeIntensity * 1.5;
          break;
        }
        case 'ATTACK': {
          const t = Math.min(1, actor.stateTimer / Math.max(0.05, actor.profile.attackDurationSec));
          const strikeWave = Math.sin(t * Math.PI);
          torsoPitch = (id === 'underground_entity' ? -0.62 : -0.46) * strikeWave;
          leftArmX = 1.72 * strikeWave + 0.35;
          rightArmX =
            id === 'temple_guardian' || id === 'haunted_monk'
              ? 1.92 * strikeWave
              : 1.72 * strikeWave + 0.35;
          hoverY += strikeWave * 0.2;
          eyeBoost = baseEyeIntensity * 1.95;
          break;
        }
        case 'RETREAT': {
          torsoPitch = 0.16;
          leftLegX = id === 'haunted_monk' ? 0 : sinP * 0.7;
          rightLegX = id === 'haunted_monk' ? 0 : -sinP * 0.7;
          leftArmX = 1.3; // shielding eyes from lantern glare
          rightArmX = 1.2;
          break;
        }
      }

      bodyPivot.position.y = smoothToward(bodyPivot.position.y, hoverY, 14, safeDt);
      bodyPivot.rotation.z = smoothToward(bodyPivot.rotation.z, bodyRollZ, 12, safeDt);
      torsoPivot.rotation.x = smoothToward(torsoPivot.rotation.x, torsoPitch, 15, safeDt);
      headPivot.rotation.z = smoothToward(headPivot.rotation.z, headTiltZ, 14, safeDt);
      headPivot.rotation.x = smoothToward(headPivot.rotation.x, headPitchX, 14, safeDt);
      leftArmPivot.rotation.x = smoothToward(leftArmPivot.rotation.x, leftArmX, 16, safeDt);
      rightArmPivot.rotation.x = smoothToward(rightArmPivot.rotation.x, rightArmX, 16, safeDt);
      leftLegPivot.rotation.x = smoothToward(leftLegPivot.rotation.x, leftLegX, 16, safeDt);
      rightLegPivot.rotation.x = smoothToward(rightLegPivot.rotation.x, rightLegX, 16, safeDt);
      eyeMat.emissiveIntensity = eyeBoost;
    },
    dispose: (s: THREE.Scene) => {
      s.remove(root);
      for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
      for (let i = 0; i < materials.length; i++) materials[i].dispose();
    },
  };
}

export class GhostVisualPool {
  private readonly rigs = new Map<GhostTypeId, GhostVisualRig>();
  private readonly shadowTex: THREE.CanvasTexture;
  private readonly apparitionGroup: THREE.Group;
  private readonly apparitionMat: THREE.MeshStandardMaterial;
  private readonly apparitionGeo: THREE.BufferGeometry[];
  private apparitionTimer = 0;
  private apparitionDuration = 3.4;

  constructor(private readonly scene: THREE.Scene) {
    this.shadowTex = createGhostShadowTexture();

    const ids: GhostTypeId[] = [
      'village_ghost',
      'female_ghost',
      'shadow_monster',
      'forest_spirit',
      'haunted_monk',
      'cemetery_ghost',
      'white_woman',
      'forest_shadow',
      'temple_guardian',
      'underground_entity',
    ];
    for (let i = 0; i < ids.length; i++) {
      this.rigs.set(ids[i], buildGhostRig(ids[i], scene, this.shadowTex));
    }

    // Controlled distant scare silhouette rig
    this.apparitionGroup = new THREE.Group();
    this.apparitionGroup.visible = false;
    this.apparitionMat = new THREE.MeshStandardMaterial({
      color: 0xcfdbe6,
      emissive: new THREE.Color(0x3a5266),
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0,
      roughness: 0.8,
    });
    const cloakGeo = new THREE.CylinderGeometry(0.16, 0.36, 1.55, 8);
    const headGeo = new THREE.SphereGeometry(0.13, 8, 8);
    this.apparitionGeo = [cloakGeo, headGeo];
    const cloak = new THREE.Mesh(cloakGeo, this.apparitionMat);
    cloak.position.y = 0.78;
    const head = new THREE.Mesh(headGeo, this.apparitionMat);
    head.position.y = 1.66;
    this.apparitionGroup.add(cloak, head);
    scene.add(this.apparitionGroup);
  }

  public spawnDistantApparition(x: number, z: number, lookAtX: number, lookAtZ: number, durationSec: number): void {
    const y = getTerrainHeightAt(x, z);
    this.apparitionGroup.position.set(x, y, z);
    this.apparitionGroup.rotation.y = Math.atan2(-(lookAtX - x), -(lookAtZ - z));
    this.apparitionDuration = durationSec;
    this.apparitionTimer = durationSec;
    this.apparitionGroup.visible = true;
  }

  public setAllVisible(visible: boolean): void {
    for (const rig of this.rigs.values()) {
      rig.root.visible = visible;
    }
    if (!visible) {
      this.apparitionGroup.visible = false;
    }
  }

  public update(dt: number, ghosts: readonly GhostActorState[], elapsed: number): void {
    for (let i = 0; i < ghosts.length; i++) {
      const actor = ghosts[i];
      const rig = this.rigs.get(actor.profile.id);
      rig?.updateVisual(dt, actor, elapsed);
    }

    if (this.apparitionTimer > 0) {
      this.apparitionTimer = Math.max(0, this.apparitionTimer - dt);
      const t = 1 - this.apparitionTimer / Math.max(0.1, this.apparitionDuration);
      const alpha = Math.sin(t * Math.PI) * 0.52;
      this.apparitionMat.opacity = Math.max(0, alpha);
      this.apparitionGroup.position.x += Math.sin(elapsed * 1.8) * 0.35 * dt;
      if (this.apparitionTimer <= 0) {
        this.apparitionGroup.visible = false;
      }
    }
  }

  public dispose(): void {
    for (const rig of this.rigs.values()) {
      rig.dispose(this.scene);
    }
    this.rigs.clear();
    this.scene.remove(this.apparitionGroup);
    for (let i = 0; i < this.apparitionGeo.length; i++) this.apparitionGeo[i].dispose();
    this.apparitionMat.dispose();
    this.shadowTex.dispose();
  }
}
