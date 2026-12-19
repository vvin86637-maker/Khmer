import * as THREE from 'three';
import type { GraphicsQuality } from '../android/androidConfig';

export interface RainWeatherHandle {
  update: (
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    rainIntensity: number,
    windStrength: number,
    isUnderground: boolean,
  ) => void;
  setQuality: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

const MAX_DROPS = 620;
const BOX_HALF_SPAN = 20;
const BOX_HEIGHT = 16;

function qualityToDropCount(quality: GraphicsQuality): number {
  if (quality === 'low') return 220;
  if (quality === 'medium') return 420;
  return MAX_DROPS;
}

export function createRainWeatherEffect(
  scene: THREE.Scene,
  initialQuality: GraphicsQuality = 'medium',
): RainWeatherHandle {
  const positions = new Float32Array(MAX_DROPS * 2 * 3);
  const offsetsX = new Float32Array(MAX_DROPS);
  const offsetsY = new Float32Array(MAX_DROPS);
  const offsetsZ = new Float32Array(MAX_DROPS);
  const speeds = new Float32Array(MAX_DROPS);

  for (let i = 0; i < MAX_DROPS; i++) {
    const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const ry = ((Math.sin(i * 78.233) * 19341.123) % 1 + 1) % 1;
    const rz = ((Math.sin(i * 45.164) * 28491.771) % 1 + 1) % 1;
    offsetsX[i] = (rx - 0.5) * BOX_HALF_SPAN * 2;
    offsetsY[i] = ry * BOX_HEIGHT;
    offsetsZ[i] = (rz - 0.5) * BOX_HALF_SPAN * 2;
    speeds[i] = 15.5 + (i % 7) * 1.4;
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setDrawRange(0, qualityToDropCount(initialQuality) * 2);

  const material = new THREE.LineBasicMaterial({
    color: 0xb7cbe2,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'TropicalMonsoonRain';
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);

  let activeDropLimit = qualityToDropCount(initialQuality);

  return {
    update: (dt, playerX, playerY, playerZ, rainIntensity, windStrength, isUnderground) => {
      if (isUnderground || rainIntensity < 0.03) {
        lines.visible = false;
        return;
      }

      lines.visible = true;
      material.opacity = Math.min(0.55, 0.14 + rainIntensity * 0.42);
      const count = Math.max(40, Math.floor(activeDropLimit * Math.min(1, rainIntensity * 1.15)));
      geometry.setDrawRange(0, count * 2);

      const windTiltX = windStrength * 0.22;
      const windTiltZ = windStrength * 0.11;
      const streakLen = 0.48 + rainIntensity * 0.36;

      for (let i = 0; i < count; i++) {
        let y = offsetsY[i] - speeds[i] * dt;
        let x = offsetsX[i] + windTiltX * speeds[i] * dt * 0.18;
        let z = offsetsZ[i] + windTiltZ * speeds[i] * dt * 0.18;

        if (y < -1.5) y += BOX_HEIGHT;
        if (x > BOX_HALF_SPAN) x -= BOX_HALF_SPAN * 2;
        if (x < -BOX_HALF_SPAN) x += BOX_HALF_SPAN * 2;
        if (z > BOX_HALF_SPAN) z -= BOX_HALF_SPAN * 2;
        if (z < -BOX_HALF_SPAN) z += BOX_HALF_SPAN * 2;

        offsetsX[i] = x;
        offsetsY[i] = y;
        offsetsZ[i] = z;

        const wx = playerX + x;
        const wy = playerY + y;
        const wz = playerZ + z;

        const base = i * 6;
        positions[base] = wx;
        positions[base + 1] = wy;
        positions[base + 2] = wz;
        positions[base + 3] = wx - windTiltX * streakLen;
        positions[base + 4] = wy - streakLen;
        positions[base + 5] = wz - windTiltZ * streakLen;
      }
      posAttr.needsUpdate = true;
    },
    setQuality: (quality: GraphicsQuality) => {
      activeDropLimit = qualityToDropCount(quality);
    },
    dispose: () => {
      scene.remove(lines);
      geometry.dispose();
      material.dispose();
    },
  };
}
