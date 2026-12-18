import * as THREE from 'three';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { ProceduralTextureSet } from '../textures/ProceduralTextures';

export interface KhmerMaterialLibrary {
  terrain: THREE.MeshStandardMaterial;
  pathway: THREE.MeshStandardMaterial;
  teakPlanks: THREE.MeshStandardMaterial;
  darkStiltTimber: THREE.MeshStandardMaterial;
  carvedGableWood: THREE.MeshStandardMaterial;
  thatchRoof: THREE.MeshStandardMaterial;
  shrineRoofTile: THREE.MeshStandardMaterial;
  pagodaTile: THREE.MeshStandardMaterial;
  pagodaPlaster: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  mossyStone: THREE.MeshStandardMaterial;
  caveRock: THREE.MeshStandardMaterial;
  schoolPlaster: THREE.MeshStandardMaterial;
  chalkboard: THREE.MeshStandardMaterial;
  rustedIron: THREE.MeshStandardMaterial;
  graveStone: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  riceStalk: THREE.MeshStandardMaterial;
  lotusPad: THREE.MeshStandardMaterial;
  clayJar: THREE.MeshStandardMaterial;
  brassHardware: THREE.MeshStandardMaterial;
  lanternGlass: THREE.MeshStandardMaterial;
  crystalEmissive: THREE.MeshStandardMaterial;
  shutterSlats: THREE.MeshStandardMaterial;
  storyPaper: THREE.MeshStandardMaterial;
  waterSurface: THREE.ShaderMaterial;
  paddyWater: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createKhmerMaterialLibrary(
  textures: ProceduralTextureSet,
): KhmerMaterialLibrary {
  const terrain = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.soilAlbedo,
    bumpMap: textures.soilBump,
    bumpScale: 0.08,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });

  const pathway = new THREE.MeshStandardMaterial({
    color: 0xd6b097,
    map: textures.soilAlbedo,
    bumpMap: textures.soilBump,
    bumpScale: 0.06,
    roughness: 0.9,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const teakPlanks = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.05,
  });

  const darkStiltTimber = new THREE.MeshStandardMaterial({
    color: 0xb79d88,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.04,
  });

  const carvedGableWood = new THREE.MeshStandardMaterial({
    color: 0xd4ad82,
    map: textures.woodAlbedo,
    roughness: 0.62,
    metalness: 0.08,
  });

  const thatchRoof = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.thatchAlbedo,
    bumpMap: textures.thatchBump,
    bumpScale: 0.09,
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const shrineRoofTile = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.clayTileHex,
    roughness: 0.56,
    metalness: 0.08,
  });

  const pagodaTile = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.pagodaTileHex,
    roughness: 0.36,
    metalness: 0.14,
  });

  const pagodaPlaster = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.pagodaPlasterHex,
    map: textures.plasterAlbedo,
    roughness: 0.78,
    metalness: 0.03,
  });

  const sandstone = new THREE.MeshStandardMaterial({
    color: 0xc2b8a3,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.09,
    roughness: 0.9,
    metalness: 0.04,
  });

  const mossyStone = new THREE.MeshStandardMaterial({
    color: 0x7e9170,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.1,
    roughness: 0.93,
    metalness: 0.02,
  });

  const caveRock = new THREE.MeshStandardMaterial({
    color: 0x5d5b63,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.12,
    roughness: 0.92,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const schoolPlaster = new THREE.MeshStandardMaterial({
    color: 0xb6b0a2,
    map: textures.plasterAlbedo,
    roughness: 0.85,
    metalness: 0.02,
  });

  const chalkboard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.chalkboardAlbedo,
    roughness: 0.72,
    metalness: 0.04,
  });

  const rustedIron = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.rustedIronHex,
    roughness: 0.76,
    metalness: 0.45,
  });

  const graveStone = new THREE.MeshStandardMaterial({
    color: 0x999891,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.07,
    roughness: 0.88,
    metalness: 0.04,
  });

  const palmTrunk = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.barkAlbedo,
    roughness: 0.92,
    metalness: 0.02,
  });

  const palmFrond = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.palmFrondHex,
    roughness: 0.76,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const bamboo = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.bambooHex,
    roughness: 0.52,
    metalness: 0.05,
  });

  const riceStalk = new THREE.MeshStandardMaterial({
    color: 0x627337,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const lotusPad = new THREE.MeshStandardMaterial({
    color: 0x264222,
    roughness: 0.55,
    metalness: 0.05,
  });

  const clayJar = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.clayJarHex,
    roughness: 0.44,
    metalness: 0.08,
  });

  const brassHardware = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.brassAccentHex,
    roughness: 0.28,
    metalness: 0.82,
  });

  const lanternGlass = new THREE.MeshStandardMaterial({
    color: 0xffd199,
    emissive: new THREE.Color(WORLD_PALETTE.lanternWarmHex),
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.1,
  });

  const crystalEmissive = new THREE.MeshStandardMaterial({
    color: 0x77d6be,
    emissive: new THREE.Color(WORLD_PALETTE.crystalGlowHex),
    emissiveIntensity: 1.8,
    roughness: 0.22,
    metalness: 0.15,
  });

  const shutterSlats = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.weatheredWoodHex,
    roughness: 0.82,
    metalness: 0.04,
  });

  const storyPaper = new THREE.MeshStandardMaterial({
    color: 0xd9ceb8,
    roughness: 0.86,
    metalness: 0.0,
  });

  // Optimized single-pass animated nocturnal water shader (moonlit ripples + fog support)
  const waterSurface = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x09161e) },
      uRippleColor: { value: new THREE.Color(0x3a5d7a) },
      uFogColor: { value: new THREE.Color(WORLD_PALETTE.fogHex) },
      uFogDensity: { value: 0.022 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uRippleColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;

      void main() {
        float w1 = sin(vWorldPos.x * 1.4 + uTime * 1.1) * cos(vWorldPos.z * 1.1 - uTime * 0.85);
        float w2 = sin((vWorldPos.x + vWorldPos.z) * 2.2 - uTime * 1.6);
        float glint = smoothstep(0.45, 0.98, 0.5 + 0.3 * w1 + 0.2 * w2);

        vec3 col = mix(uDeepColor, uRippleColor, glint * 0.55);
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });

  const paddyWater = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.waterPaddyHex,
    roughness: 0.14,
    metalness: 0.28,
    transparent: true,
    opacity: 0.82,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const allMaterials: THREE.Material[] = [
    terrain,
    pathway,
    teakPlanks,
    darkStiltTimber,
    carvedGableWood,
    thatchRoof,
    shrineRoofTile,
    pagodaTile,
    pagodaPlaster,
    sandstone,
    mossyStone,
    caveRock,
    schoolPlaster,
    chalkboard,
    rustedIron,
    graveStone,
    palmTrunk,
    palmFrond,
    bamboo,
    riceStalk,
    lotusPad,
    clayJar,
    brassHardware,
    lanternGlass,
    crystalEmissive,
    shutterSlats,
    storyPaper,
    waterSurface,
    paddyWater,
    contactShadow,
  ];

  return {
    terrain,
    pathway,
    teakPlanks,
    darkStiltTimber,
    carvedGableWood,
    thatchRoof,
    shrineRoofTile,
    pagodaTile,
    pagodaPlaster,
    sandstone,
    mossyStone,
    caveRock,
    schoolPlaster,
    chalkboard,
    rustedIron,
    graveStone,
    palmTrunk,
    palmFrond,
    bamboo,
    riceStalk,
    lotusPad,
    clayJar,
    brassHardware,
    lanternGlass,
    crystalEmissive,
    shutterSlats,
    storyPaper,
    waterSurface,
    paddyWater,
    contactShadow,
    update: (elapsed: number) => {
      waterSurface.uniforms.uTime.value = elapsed;
    },
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
