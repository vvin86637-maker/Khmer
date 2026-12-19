import * as THREE from 'three';
import { getAndroidViewportConfig, type GraphicsQuality } from '../android/androidConfig';
import { WORLD_PALETTE } from '../resources/worldPalette';
import {
  computeAtmosphereSnapshot,
  type AtmosphereSnapshot,
  type TimeCycleMode,
  type WeatherMode,
} from '../systems/atmosphereMath';

export interface NightEnvironmentRig {
  skyMesh: THREE.Mesh;
  moonLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fog: THREE.FogExp2;
  update: (
    elapsed: number,
    timeMode: TimeCycleMode,
    weatherMode: WeatherMode,
    surfaceFogDensity: number,
    isUnderground: boolean,
    focusX?: number,
    focusZ?: number,
  ) => AtmosphereSnapshot;
  setFogDensity: (density: number) => void;
  setUndergroundAtmosphere: (isUnderground: boolean, surfaceFogDensity: number) => void;
  setQuality: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

export function createNightSkyAndFog(
  scene: THREE.Scene,
  initialFogDensity: number,
  isSoftwareGl: boolean,
  initialQuality: GraphicsQuality = 'medium',
): NightEnvironmentRig {
  const undergroundColor = new THREE.Color(WORLD_PALETTE.undergroundFogHex);
  const bgColor = new THREE.Color(WORLD_PALETTE.skyHorizonHex);
  scene.background = bgColor;
  const fog = new THREE.FogExp2(WORLD_PALETTE.fogHex, initialFogDensity);
  scene.fog = fog;

  // Procedural dynamic day/night sky dome with stars, sun/moon orb, twilight band & storm overcast
  const skyGeo = new THREE.SphereGeometry(205, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(WORLD_PALETTE.skyZenithHex) },
      uHorizonColor: { value: new THREE.Color(WORLD_PALETTE.skyHorizonHex) },
      uCelestialDir: { value: new THREE.Vector3(-0.32, 0.42, -0.85).normalize() },
      uCelestialColor: { value: new THREE.Color(0x9cb9e8) },
      uStarVis: { value: 1.0 },
      uOvercast: { value: 0.0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uCelestialDir;
      uniform vec3 uCelestialColor;
      uniform float uStarVis;
      uniform float uOvercast;
      uniform float uTime;

      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));

        // Night starfield above tree line (fades smoothly during dawn/day/storm overcast)
        float starStrength = uStarVis * (1.0 - uOvercast * 0.9);
        if (dir.y > 0.14 && starStrength > 0.02) {
          float theta = atan(dir.z, dir.x);
          float phi = asin(clamp(dir.y, -1.0, 1.0));
          vec2 grid = vec2(theta * 22.0, phi * 22.0);
          vec2 id = floor(grid);
          vec2 gv = fract(grid) - 0.5;
          vec2 rnd = hash2(id);
          if (rnd.x > 0.88) {
            vec2 offset = (rnd - 0.5) * 0.65;
            float d = length(gv - offset);
            float star = smoothstep(0.08, 0.0, d);
            float twinkle = 0.55 + 0.45 * sin(uTime * 1.4 + rnd.y * 62.0);
            col += vec3(0.55, 0.66, 0.85) * star * twinkle * smoothstep(0.14, 0.42, dir.y) * starStrength;
          }
        }

        // Orbital sun or moon disc & atmospheric halo
        float bodyCos = dot(dir, normalize(uCelestialDir));
        float halo = pow(max(0.0, bodyCos), 28.0) * 0.34 * (1.0 - uOvercast * 0.55);
        float disc = smoothstep(0.9990, 0.9996, bodyCos) * 0.94 * (1.0 - uOvercast * 0.72);
        col += uCelestialColor * halo + mix(uCelestialColor, vec3(1.0), 0.55) * disc;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  const hemiLight = new THREE.HemisphereLight(
    WORLD_PALETTE.hemiSkyHex,
    WORLD_PALETTE.hemiGroundHex,
    1.18,
  );
  scene.add(hemiLight);

  const androidCfg = getAndroidViewportConfig(initialQuality);
  const moonLight = new THREE.DirectionalLight(WORLD_PALETTE.moonLightHex, 1.95);
  moonLight.position.set(-22, 34, -36);
  moonLight.target.position.set(0, 0, 0);
  scene.add(moonLight.target);

  moonLight.castShadow = !isSoftwareGl && androidCfg.enableShadows;
  moonLight.shadow.mapSize.set(androidCfg.shadowMapSize, androidCfg.shadowMapSize);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 145;
  const d = androidCfg.shadowDistance;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.normalBias = 0.02;
  scene.add(moonLight);

  let currentShadowDistance = androidCfg.shadowDistance;
  let currentShadowMapSize = androidCfg.shadowMapSize;
  let latestSnapshot = computeAtmosphereSnapshot(0, 'auto', 'auto');

  return {
    skyMesh,
    moonLight,
    hemiLight,
    fog,
    update: (
      elapsed,
      timeMode,
      weatherMode,
      surfaceFogDensity,
      isUnderground,
      focusX = 0,
      focusZ = 0,
    ) => {
      latestSnapshot = computeAtmosphereSnapshot(elapsed, timeMode, weatherMode);
      skyMat.uniforms.uTime.value = elapsed;
      skyMat.uniforms.uTopColor.value.setRGB(
        latestSnapshot.skyTopRgb[0],
        latestSnapshot.skyTopRgb[1],
        latestSnapshot.skyTopRgb[2],
      );
      skyMat.uniforms.uHorizonColor.value.setRGB(
        latestSnapshot.skyHorizonRgb[0],
        latestSnapshot.skyHorizonRgb[1],
        latestSnapshot.skyHorizonRgb[2],
      );
      skyMat.uniforms.uCelestialDir.value.set(
        latestSnapshot.lightDir[0],
        latestSnapshot.lightDir[1],
        latestSnapshot.lightDir[2],
      );
      skyMat.uniforms.uCelestialColor.value.setRGB(
        latestSnapshot.keyLightRgb[0],
        latestSnapshot.keyLightRgb[1],
        latestSnapshot.keyLightRgb[2],
      );
      skyMat.uniforms.uStarVis.value = latestSnapshot.starVisibility;
      skyMat.uniforms.uOvercast.value = latestSnapshot.rainIntensity;

      // Texel-quantize directional shadow anchor around player to eliminate shadow-edge shimmer across the 300m world
      const texelWorld = (currentShadowDistance * 2) / Math.max(1, currentShadowMapSize);
      const snappedX = Math.round(focusX / texelWorld) * texelWorld;
      const snappedZ = Math.round(focusZ / texelWorld) * texelWorld;
      moonLight.target.position.set(snappedX, 0, snappedZ);
      moonLight.target.updateMatrixWorld();
      moonLight.position.set(
        snappedX + latestSnapshot.lightDir[0] * 56,
        latestSnapshot.lightDir[1] * 56,
        snappedZ + latestSnapshot.lightDir[2] * 56,
      );

      if (isUnderground) {
        skyMesh.visible = false;
        bgColor.copy(undergroundColor);
        fog.color.copy(undergroundColor);
        fog.density = Math.max(surfaceFogDensity, 0.044);
        hemiLight.intensity = 0.2;
        moonLight.intensity = 0.0;
      } else {
        skyMesh.visible = true;
        bgColor.setRGB(
          latestSnapshot.skyHorizonRgb[0],
          latestSnapshot.skyHorizonRgb[1],
          latestSnapshot.skyHorizonRgb[2],
        );
        fog.color.setRGB(
          latestSnapshot.fogRgb[0],
          latestSnapshot.fogRgb[1],
          latestSnapshot.fogRgb[2],
        );
        fog.density = Math.min(0.055, surfaceFogDensity * latestSnapshot.fogDensityMultiplier);
        hemiLight.color.setRGB(
          latestSnapshot.hemiSkyRgb[0],
          latestSnapshot.hemiSkyRgb[1],
          latestSnapshot.hemiSkyRgb[2],
        );
        hemiLight.groundColor.setRGB(
          latestSnapshot.hemiGroundRgb[0],
          latestSnapshot.hemiGroundRgb[1],
          latestSnapshot.hemiGroundRgb[2],
        );
        hemiLight.intensity = latestSnapshot.hemiIntensity;
        moonLight.color.setRGB(
          latestSnapshot.keyLightRgb[0],
          latestSnapshot.keyLightRgb[1],
          latestSnapshot.keyLightRgb[2],
        );
        moonLight.intensity = latestSnapshot.keyLightIntensity;
      }

      return latestSnapshot;
    },
    setFogDensity: (density: number) => {
      fog.density = density * latestSnapshot.fogDensityMultiplier;
    },
    setUndergroundAtmosphere: (isUnderground: boolean, surfaceFogDensity: number) => {
      if (isUnderground) {
        skyMesh.visible = false;
        bgColor.copy(undergroundColor);
        fog.color.copy(undergroundColor);
        fog.density = Math.max(surfaceFogDensity, 0.044);
        hemiLight.intensity = 0.2;
        moonLight.intensity = 0.0;
      } else {
        skyMesh.visible = true;
        bgColor.setRGB(
          latestSnapshot.skyHorizonRgb[0],
          latestSnapshot.skyHorizonRgb[1],
          latestSnapshot.skyHorizonRgb[2],
        );
        fog.color.setRGB(
          latestSnapshot.fogRgb[0],
          latestSnapshot.fogRgb[1],
          latestSnapshot.fogRgb[2],
        );
        fog.density = Math.min(0.055, surfaceFogDensity * latestSnapshot.fogDensityMultiplier);
        hemiLight.intensity = latestSnapshot.hemiIntensity;
        moonLight.intensity = latestSnapshot.keyLightIntensity;
      }
    },
    setQuality: (quality: GraphicsQuality) => {
      const cfg = getAndroidViewportConfig(quality);
      currentShadowDistance = cfg.shadowDistance;
      currentShadowMapSize = cfg.shadowMapSize;
      if (!isSoftwareGl) {
        moonLight.castShadow = cfg.enableShadows;
        const dist = cfg.shadowDistance;
        moonLight.shadow.camera.left = -dist;
        moonLight.shadow.camera.right = dist;
        moonLight.shadow.camera.top = dist;
        moonLight.shadow.camera.bottom = -dist;
        moonLight.shadow.camera.updateProjectionMatrix();
      }
    },
    dispose: () => {
      scene.remove(skyMesh, hemiLight, moonLight, moonLight.target);
      skyGeo.dispose();
      skyMat.dispose();
    },
  };
}
