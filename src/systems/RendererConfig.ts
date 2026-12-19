import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getAndroidViewportConfig, type GraphicsQuality } from '../android/androidConfig';

export interface RendererSetupResult {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  disposeEnvironment: () => void;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createConfiguredRenderer(
  container: HTMLElement,
  scene: THREE.Scene,
  quality: GraphicsQuality,
): RendererSetupResult {
  const isSoftwareGl = detectSoftwareWebGL();
  const androidCfg = getAndroidViewportConfig(quality);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && quality !== 'low',
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const pixelRatio = isSoftwareGl
    ? 1
    : Math.min(window.devicePixelRatio || 1, androidCfg.maxPixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight,
  );

  renderer.shadowMap.enabled = !isSoftwareGl && androidCfg.enableShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.28;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const maxAnisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1);

  return {
    renderer,
    isSoftwareGl,
    maxAnisotropy,
    disposeEnvironment: () => {
      scene.environment = null;
      envTarget.dispose();
    },
  };
}

export function applyRendererQuality(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  quality: GraphicsQuality,
  moonLight?: THREE.DirectionalLight,
): void {
  const androidCfg = getAndroidViewportConfig(quality);
  const pixelRatio = isSoftwareGl
    ? 1
    : Math.min(window.devicePixelRatio || 1, androidCfg.maxPixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.shadowMap.enabled = !isSoftwareGl && androidCfg.enableShadows;
  renderer.shadowMap.needsUpdate = true;

  if (moonLight && !isSoftwareGl) {
    moonLight.castShadow = androidCfg.enableShadows;
    const d = androidCfg.shadowDistance;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.camera.updateProjectionMatrix();

    if (
      moonLight.shadow.mapSize.x !== androidCfg.shadowMapSize ||
      moonLight.shadow.mapSize.y !== androidCfg.shadowMapSize
    ) {
      moonLight.shadow.mapSize.set(androidCfg.shadowMapSize, androidCfg.shadowMapSize);
      if (moonLight.shadow.map) {
        moonLight.shadow.map.dispose();
        moonLight.shadow.map = null;
      }
      moonLight.shadow.needsUpdate = true;
    }
  }
}
