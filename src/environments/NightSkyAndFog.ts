import * as THREE from 'three';
import { getAndroidViewportConfig, type GraphicsQuality } from '../android/androidConfig';
import { WORLD_PALETTE } from '../resources/worldPalette';

export interface NightEnvironmentRig {
  skyMesh: THREE.Mesh;
  moonLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fog: THREE.FogExp2;
  update: (elapsed: number) => void;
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
  const surfaceBgColor = new THREE.Color(WORLD_PALETTE.skyHorizonHex);
  const surfaceFogColor = new THREE.Color(WORLD_PALETTE.fogHex);
  const undergroundColor = new THREE.Color(WORLD_PALETTE.undergroundFogHex);

  const bgColor = surfaceBgColor.clone();
  scene.background = bgColor;
  const fog = new THREE.FogExp2(WORLD_PALETTE.fogHex, initialFogDensity);
  scene.fog = fog;

  // Procedural nocturnal sky dome with jittered starfield, horizon mist, and pale moon
  const skyGeo = new THREE.SphereGeometry(180, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(WORLD_PALETTE.skyZenithHex) },
      uHorizonColor: { value: new THREE.Color(WORLD_PALETTE.skyHorizonHex) },
      uMoonDir: { value: new THREE.Vector3(-0.32, 0.42, -0.85).normalize() },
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
      uniform vec3 uMoonDir;
      uniform float uTime;

      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));

        // Subtle jittered spherical stars above tree line (no grid stripes)
        if (dir.y > 0.14) {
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
            col += vec3(0.45, 0.54, 0.68) * star * twinkle * smoothstep(0.14, 0.42, dir.y);
          }
        }

        // Pale shrouded moon disc & atmospheric halo
        float moonCos = dot(dir, uMoonDir);
        float halo = pow(max(0.0, moonCos), 36.0) * 0.26;
        float disc = smoothstep(0.9992, 0.9997, moonCos) * 0.92;
        col += vec3(0.55, 0.68, 0.88) * halo + vec3(0.88, 0.92, 0.99) * disc;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // Cool sky/ground hemisphere fill
  const hemiLight = new THREE.HemisphereLight(
    WORLD_PALETTE.hemiSkyHex,
    WORLD_PALETTE.hemiGroundHex,
    1.18,
  );
  scene.add(hemiLight);

  // Primary moonlight directional caster scaled to quality preset
  const androidCfg = getAndroidViewportConfig(initialQuality);
  const moonLight = new THREE.DirectionalLight(WORLD_PALETTE.moonLightHex, 1.95);
  moonLight.position.set(-22, 34, -36);
  moonLight.target.position.set(0, 0, 0);
  scene.add(moonLight.target);

  moonLight.castShadow = !isSoftwareGl && androidCfg.enableShadows;
  moonLight.shadow.mapSize.set(androidCfg.shadowMapSize, androidCfg.shadowMapSize);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 135;
  const d = androidCfg.shadowDistance;
  moonLight.shadow.camera.left = -d;
  moonLight.shadow.camera.right = d;
  moonLight.shadow.camera.top = d;
  moonLight.shadow.camera.bottom = -d;
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.normalBias = 0.02;
  scene.add(moonLight);

  return {
    skyMesh,
    moonLight,
    hemiLight,
    fog,
    update: (elapsed: number) => {
      skyMat.uniforms.uTime.value = elapsed;
    },
    setFogDensity: (density: number) => {
      fog.density = density;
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
        bgColor.copy(surfaceBgColor);
        fog.color.copy(surfaceFogColor);
        fog.density = surfaceFogDensity;
        hemiLight.intensity = 1.18;
        moonLight.intensity = 1.95;
      }
    },
    setQuality: (quality: GraphicsQuality) => {
      const cfg = getAndroidViewportConfig(quality);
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
