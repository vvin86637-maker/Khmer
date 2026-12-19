import * as THREE from 'three';
import { WORLD_PALETTE } from '../resources/worldPalette';
import type { AtmosphereSnapshot } from '../systems/atmosphereMath';
import type { ProceduralTextureSet } from '../textures/ProceduralTextures';

export interface WindUniformSet {
  uTime: { value: number };
  uWindStrength: { value: number };
}

export function attachWindSwayShader(
  material: THREE.MeshStandardMaterial,
  windUniforms: WindUniformSet,
  amplitude: number,
  speed: number,
  heightFactor: number,
): void {
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uWindTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;

    shader.vertexShader =
      `uniform float uWindTime;\nuniform float uWindStrength;\n` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec2 windSampleXZ = position.xz;
      #ifdef USE_INSTANCING
        windSampleXZ += instanceMatrix[3].xz;
      #else
        windSampleXZ += vec2(modelMatrix[3].x, modelMatrix[3].z);
      #endif
      float swayMask = clamp(max(0.0, position.y) * ${heightFactor.toFixed(3)}, 0.0, 2.2);
      float gust = sin(uWindTime * ${speed.toFixed(2)} + windSampleXZ.x * 0.24 + windSampleXZ.y * 0.19);
      float flutter = cos(uWindTime * ${(speed * 1.85).toFixed(2)} + windSampleXZ.x * 0.55 - windSampleXZ.y * 0.42) * 0.45;
      float disp = (gust + flutter) * ${amplitude.toFixed(4)} * swayMask * uWindStrength;
      transformed.x += disp;
      transformed.z += disp * 0.58;
      `,
    );
  };
  material.customProgramCacheKey = () => `khmer_wind_${amplitude}_${speed}_${heightFactor}`;
}

export interface KhmerMaterialLibrary {
  windUniforms: WindUniformSet;
  terrain: THREE.MeshStandardMaterial;
  pathway: THREE.MeshStandardMaterial;
  teakPlanks: THREE.MeshStandardMaterial;
  darkStiltTimber: THREE.MeshStandardMaterial;
  carvedGableWood: THREE.MeshStandardMaterial;
  thatchRoof: THREE.MeshStandardMaterial;
  shrineRoofTile: THREE.MeshStandardMaterial;
  pagodaTile: THREE.MeshStandardMaterial;
  pagodaPlaster: THREE.MeshStandardMaterial;
  hospitalPlaster: THREE.MeshStandardMaterial;
  hospitalTile: THREE.MeshStandardMaterial;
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
  update: (elapsed: number, atmosphere?: AtmosphereSnapshot) => void;
  dispose: () => void;
}

export function createKhmerMaterialLibrary(
  textures: ProceduralTextureSet,
): KhmerMaterialLibrary {
  const windUniforms: WindUniformSet = {
    uTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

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

  const hospitalPlaster = new THREE.MeshStandardMaterial({
    color: 0xa2afa5,
    map: textures.plasterAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.03,
    roughness: 0.84,
    metalness: 0.03,
  });

  const hospitalTile = new THREE.MeshStandardMaterial({
    color: 0x6f7c78,
    map: textures.plasterAlbedo,
    roughness: 0.52,
    metalness: 0.08,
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
  attachWindSwayShader(palmFrond, windUniforms, 0.095, 1.85, 0.35);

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
  attachWindSwayShader(riceStalk, windUniforms, 0.075, 2.35, 1.35);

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

  // Reflective single-pass water shader with Fresnel sky reflection, sun/moon glint, and rain ripples
  const waterSurface = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(0x09161e) },
      uRippleColor: { value: new THREE.Color(0x3a5d7a) },
      uSkyTopColor: { value: new THREE.Color(WORLD_PALETTE.skyZenithHex) },
      uSkyHorizonColor: { value: new THREE.Color(WORLD_PALETTE.skyHorizonHex) },
      uSunMoonDir: { value: new THREE.Vector3(-0.32, 0.42, -0.85).normalize() },
      uSunMoonColor: { value: new THREE.Color(0x9cb9e8) },
      uRainStrength: { value: 0 },
      uLightningFlash: { value: 0 },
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
      uniform vec3 uSkyTopColor;
      uniform vec3 uSkyHorizonColor;
      uniform vec3 uSunMoonDir;
      uniform vec3 uSunMoonColor;
      uniform float uRainStrength;
      uniform float uLightningFlash;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;

      float rainRing(vec2 xz, float time, vec2 cellOffset) {
        vec2 p = xz * 1.45 + cellOffset;
        vec2 id = floor(p);
        vec2 gv = fract(p) - 0.5;
        float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
        float t = fract(time * 1.35 + h);
        float d = length(gv);
        float ring = smoothstep(0.06, 0.0, abs(d - t * 0.42)) * (1.0 - t);
        return ring;
      }

      void main() {
        float w1 = sin(vWorldPos.x * 1.35 + uTime * 1.15) * cos(vWorldPos.z * 1.1 - uTime * 0.85);
        float w2 = sin((vWorldPos.x + vWorldPos.z) * 2.15 - uTime * 1.65);

        float rain = 0.0;
        if (uRainStrength > 0.02) {
          rain = (rainRing(vWorldPos.xz, uTime, vec2(0.0, 0.0)) +
                  rainRing(vWorldPos.xz * 1.3, uTime * 1.1, vec2(3.7, 8.2))) * uRainStrength;
        }

        // Perturbed water normal for Fresnel sky & celestial reflections
        vec3 N = normalize(vec3(
          (w1 * 0.075 + w2 * 0.055 + rain * 0.14),
          1.0,
          (cos(vWorldPos.z * 1.3 + uTime) * 0.075 - w2 * 0.055 + rain * 0.14)
        ));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);
        float fresnel = clamp(0.14 + 0.86 * pow(1.0 - max(dot(N, V), 0.0), 3.0), 0.0, 1.0);

        vec3 skyRefl = mix(uSkyHorizonColor, uSkyTopColor, clamp(R.y * 0.85, 0.0, 1.0));
        float spec = pow(max(dot(R, normalize(uSunMoonDir)), 0.0), 42.0);
        float glint = smoothstep(0.42, 0.98, 0.5 + 0.28 * w1 + 0.22 * w2);

        vec3 waterBase = mix(uDeepColor, uRippleColor, glint * 0.45 + rain * 0.35);
        vec3 col = mix(waterBase, skyRefl, fresnel * 0.65);
        col += uSunMoonColor * spec * 0.82;
        col += vec3(0.75, 0.85, 1.0) * uLightningFlash * (0.28 + fresnel * 0.45);

        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(col, 0.90);
      }
    `,
  });

  const paddyWater = new THREE.MeshStandardMaterial({
    color: WORLD_PALETTE.waterPaddyHex,
    roughness: 0.12,
    metalness: 0.34,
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
    hospitalPlaster,
    hospitalTile,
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
    windUniforms,
    terrain,
    pathway,
    teakPlanks,
    darkStiltTimber,
    carvedGableWood,
    thatchRoof,
    shrineRoofTile,
    pagodaTile,
    pagodaPlaster,
    hospitalPlaster,
    hospitalTile,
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
    update: (elapsed: number, atmosphere?: AtmosphereSnapshot) => {
      windUniforms.uTime.value = elapsed;
      waterSurface.uniforms.uTime.value = elapsed;
      if (atmosphere) {
        windUniforms.uWindStrength.value = atmosphere.windStrength;
        waterSurface.uniforms.uSkyTopColor.value.setRGB(
          atmosphere.skyTopRgb[0],
          atmosphere.skyTopRgb[1],
          atmosphere.skyTopRgb[2],
        );
        waterSurface.uniforms.uSkyHorizonColor.value.setRGB(
          atmosphere.skyHorizonRgb[0],
          atmosphere.skyHorizonRgb[1],
          atmosphere.skyHorizonRgb[2],
        );
        waterSurface.uniforms.uSunMoonDir.value.set(
          atmosphere.lightDir[0],
          atmosphere.lightDir[1],
          atmosphere.lightDir[2],
        );
        waterSurface.uniforms.uSunMoonColor.value.setRGB(
          atmosphere.keyLightRgb[0],
          atmosphere.keyLightRgb[1],
          atmosphere.keyLightRgb[2],
        );
        waterSurface.uniforms.uRainStrength.value = atmosphere.rainIntensity;
        waterSurface.uniforms.uLightningFlash.value = atmosphere.lightningFlash;
        waterSurface.uniforms.uFogColor.value.setRGB(
          atmosphere.fogRgb[0],
          atmosphere.fogRgb[1],
          atmosphere.fogRgb[2],
        );
        waterSurface.uniforms.uDeepColor.value.setRGB(
          0.03 + atmosphere.daylightFactor * 0.06,
          0.08 + atmosphere.daylightFactor * 0.14,
          0.11 + atmosphere.daylightFactor * 0.18,
        );
        lanternGlass.emissiveIntensity = 0.75 + atmosphere.lanternFactor * 1.45;
        const d = atmosphere.daylightFactor;
        terrain.color.setRGB(0.55 + d * 0.82, 0.56 + d * 0.84, 0.58 + d * 0.74);
      }
    },
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
