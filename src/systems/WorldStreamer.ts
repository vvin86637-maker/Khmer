import * as THREE from 'three';
import { getAndroidViewportConfig, type GraphicsQuality } from '../android/androidConfig';

export interface StreamedZoneEntry {
  id: string;
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  baseRadius: number;
  lights: THREE.PointLight[];
  layer: 'surface' | 'underground' | 'always';
}

export class WorldStreamer {
  private readonly zones: StreamedZoneEntry[] = [];
  private drawMultiplier = 1.0;

  constructor(quality: GraphicsQuality) {
    this.setQuality(quality);
  }

  public registerZone(entry: StreamedZoneEntry): void {
    this.zones.push(entry);
  }

  public setQuality(quality: GraphicsQuality): void {
    const cfg = getAndroidViewportConfig(quality);
    this.drawMultiplier = cfg.drawDistanceMultiplier;
  }

  public update(playerX: number, playerZ: number, isUnderground: boolean): void {
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (z.layer === 'always') {
        z.group.visible = true;
        continue;
      }

      if (z.layer === 'underground') {
        const nearSouthPortal = Math.hypot(playerX + 26, playerZ - 34) < 18;
        const nearWestPortal = Math.hypot(playerX + 48, playerZ + 15) < 18;
        const nearNorthPortal = Math.hypot(playerX - 4, playerZ + 69) < 18;
        const visible = isUnderground || nearSouthPortal || nearWestPortal || nearNorthPortal;
        z.group.visible = visible;
        for (let l = 0; l < z.lights.length; l++) {
          z.lights[l].visible = visible;
        }
        continue;
      }

      // Surface regions: hide distant surface regions when deep underground, or cull beyond draw budget
      if (isUnderground) {
        const nearPortal =
          Math.hypot(playerX + 26, playerZ - 34) < 16 ||
          Math.hypot(playerX + 48, playerZ + 15) < 16 ||
          Math.hypot(playerX - 4, playerZ + 69) < 16;
        z.group.visible = nearPortal;
        for (let l = 0; l < z.lights.length; l++) {
          z.lights[l].visible = nearPortal;
        }
        continue;
      }

      const dist = Math.hypot(playerX - z.centerX, playerZ - z.centerZ);
      const maxRange = z.baseRadius * this.drawMultiplier;
      const groupThreshold = z.group.visible ? maxRange * 1.08 : maxRange;
      z.group.visible = dist <= groupThreshold;

      // Keep lights active only within mobile GPU budget, with spatial hysteresis to prevent shader-recompilation flicker
      const lightRange = maxRange * 0.78;
      for (let l = 0; l < z.lights.length; l++) {
        const light = z.lights[l];
        const lightThreshold = light.visible ? lightRange * 1.12 : lightRange;
        light.visible = dist <= lightThreshold;
      }
    }
  }
}
