import * as THREE from 'three';
import type { KhmerMaterialLibrary } from '../materials/KhmerMaterialLibrary';
import { PROJECT_MANIFEST } from '../resources/projectManifest';
import {
  getNearestRoadDistance,
  getRiverCenterX,
  getTerrainHeightAt,
  smoothstep,
} from '../systems/terrainMath';

export interface CountrysideTerrainHandle {
  mesh: THREE.Mesh;
  dispose: () => void;
}

export function createKhmerCountrysideTerrain(
  scene: THREE.Scene,
  materials: KhmerMaterialLibrary,
): CountrysideTerrainHandle {
  const size = PROJECT_MANIFEST.worldTerrainSize;
  const segments = 148;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.attributes.position;
  const vertexCount = posAttr.count;
  const colors = new Float32Array(vertexCount * 3);

  const grassColor = new THREE.Color(0x283521);
  const forestMossColor = new THREE.Color(0x1f2b1b);
  const soilColor = new THREE.Color(0x4a3527);
  const lateriteColor = new THREE.Color(0x6e442c);
  const mudBankColor = new THREE.Color(0x362a20);
  const stoneApproachColor = new THREE.Color(0x5b584f);
  const tempColor = new THREE.Color();

  for (let i = 0; i < vertexCount; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeightAt(x, z);
    posAttr.setY(i, y);

    const roadDist = getNearestRoadDistance(x, z);
    const roadBlend = 1 - smoothstep(1.1, 3.2, roadDist);

    const riverDist = Math.abs(x - getRiverCenterX(z));
    const lakeDist = Math.hypot((x - 44) * 0.85, z - 26);
    const bankBlend = Math.max(
      1 - smoothstep(2.5, 6.0, riverDist),
      1 - smoothstep(8.0, 15.0, lakeDist),
    );

    const pagodaBlend = 1 - smoothstep(8, 17, Math.hypot(x + 38, z + 34));
    const templeBlend = 1 - smoothstep(8, 16, Math.hypot(x - 4, z + 60));
    const forestMask = smoothstep(42, 74, Math.hypot(x, z));

    tempColor.copy(grassColor);
    tempColor.lerp(forestMossColor, forestMask * 0.8);
    tempColor.lerp(mudBankColor, bankBlend * 0.85);
    tempColor.lerp(soilColor, (1 - smoothstep(6, 15, Math.hypot(x - 1.6, z + 4.5))) * 0.55);
    tempColor.lerp(stoneApproachColor, Math.max(pagodaBlend, templeBlend) * 0.72);
    tempColor.lerp(lateriteColor, roadBlend * 0.85);

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, materials.terrain);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  scene.add(mesh);

  return {
    mesh,
    dispose: () => {
      scene.remove(mesh);
      geometry.dispose();
    },
  };
}
