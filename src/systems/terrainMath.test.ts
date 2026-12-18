import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNearestRoadDistance,
  getPathCenterX,
  getPathDistance,
  getRiverCenterX,
  getTerrainHeightAt,
  getWalkableSurfaceHeightAt,
  resolvePlayerMovement,
  type WalkableZone,
} from './terrainMath';

test('village pathway centerline and road network are finite and continuous', () => {
  const z0 = getPathCenterX(0);
  const z24 = getPathCenterX(24);
  assert.equal(Number.isFinite(z0), true);
  assert.equal(Number.isFinite(z24), true);
  assert.equal(getPathDistance(z24, 24), 0);
  assert.ok(getNearestRoadDistance(-40, 8) < 1.5, 'School west trail should connect to school');
  assert.ok(getNearestRoadDistance(-30, -29) < 2.0, 'Pagoda NW trail should connect to pagoda');
});

test('terrain height stays flat near landmarks and carves river and cave portals', () => {
  const spawnX = getPathCenterX(24);
  const hSpawn = getTerrainHeightAt(spawnX, 24);
  const hClearing = getTerrainHeightAt(1.5, -3.5);
  const hRiverBed = getTerrainHeightAt(getRiverCenterX(10), 10);
  const hCaveMouth = getTerrainHeightAt(-26, 34);
  const hFarHill = getTerrainHeightAt(82, 82);

  assert.ok(Math.abs(hSpawn) < 0.25, `Expected flat spawn, got ${hSpawn}`);
  assert.ok(Math.abs(hClearing) < 0.25, `Expected flat clearing, got ${hClearing}`);
  assert.ok(hRiverBed < -0.9, `Expected carved river channel below -0.9, got ${hRiverBed}`);
  assert.ok(hCaveMouth < -1.0, `Expected depressed cave entrance, got ${hCaveMouth}`);
  assert.ok(hFarHill > 1.5, `Expected elevated outer countryside rim, got ${hFarHill}`);
});

test('walkable zones support wooden bridges, elevated stilt house stairs/decks, and underground tunnels', () => {
  const heroGround = getTerrainHeightAt(1.6, -6.2);
  const heroFloorTop = heroGround + 1.79;
  const mouthY = getTerrainHeightAt(-26, 34);
  const templeGround = getTerrainHeightAt(4, -60);

  const zones: WalkableZone[] = [
    {
      id: 'bridge_north',
      kind: 'bridge',
      minX: 21,
      maxX: 33,
      minZ: -3.25,
      maxZ: -0.75,
      getElevation: (x) => 0.12 + Math.sin(((x - 21) / 12) * Math.PI) * 0.68,
    },
    {
      id: 'hero_house_stairs',
      kind: 'stair',
      minX: 0.75,
      maxX: 2.45,
      minZ: -3.1,
      maxZ: -1.25,
      getElevation: (_x, z) => {
        const t = Math.max(0, Math.min(1, (-1.25 - z) / 1.85));
        return heroGround + (heroFloorTop - heroGround) * t;
      },
    },
    {
      id: 'hero_house_deck',
      kind: 'interior',
      minX: -1.0,
      maxX: 4.2,
      minZ: -9.2,
      maxZ: -3.0,
      getElevation: () => heroFloorTop,
    },
    {
      id: 'cave_south_ramp',
      kind: 'underground',
      minX: -27.5,
      maxX: -24.5,
      minZ: 22.0,
      maxZ: 34.4,
      getElevation: (_x, z) => {
        const t = Math.max(0, Math.min(1, (34.4 - z) / 12.4));
        return mouthY + (-4.2 - mouthY) * t;
      },
    },
    {
      id: 'underground_puzzle_chamber',
      kind: 'underground',
      minX: -10.8,
      maxX: 6.2,
      minZ: -55.0,
      maxZ: -47.0,
      getElevation: () => -4.2,
    },
    {
      id: 'temple_underground_stairs',
      kind: 'underground',
      minX: 2.65,
      maxX: 5.35,
      minZ: -74.2,
      maxZ: -65.5,
      getElevation: (_x, z) => {
        const t = Math.max(0, Math.min(1, (-65.5 - z) / 8.7));
        return templeGround + 0.85 + (-4.2 - (templeGround + 0.85)) * t;
      },
    },
  ];

  // Crossing arched bridge stays cleanly above river bed
  const onBridge = getWalkableSurfaceHeightAt(27, -2, 0.05, zones);
  assert.equal(onBridge.zoneId, 'bridge_north');
  assert.equal(onBridge.isUnderground, false);
  assert.ok(onBridge.y > 0.75, `Expected bridge arch crest > 0.75, got ${onBridge.y}`);

  // Walking up hero stilt house stairs onto verandah deck
  const midStair = getWalkableSurfaceHeightAt(1.6, -2.2, heroGround, zones);
  assert.equal(midStair.zoneId, 'hero_house_stairs');
  const topStair = getWalkableSurfaceHeightAt(1.6, -3.05, midStair.y, zones);
  assert.equal(topStair.zoneId, 'hero_house_stairs');
  const onDeck = getWalkableSurfaceHeightAt(1.6, -4.5, topStair.y, zones);
  assert.equal(onDeck.zoneId, 'hero_house_deck');
  assert.ok(Math.abs(onDeck.y - heroFloorTop) < 0.01);

  // Entering South Cave Mouth and walking underground without snapping to surface
  const caveEntry = getWalkableSurfaceHeightAt(-26, 33.5, mouthY, zones);
  assert.equal(caveEntry.zoneId, 'cave_south_ramp');
  assert.equal(caveEntry.isUnderground, true);

  const deepPuzzle = getWalkableSurfaceHeightAt(-2.5, -51, -4.2, zones);
  assert.equal(deepPuzzle.zoneId, 'underground_puzzle_chamber');
  assert.equal(deepPuzzle.isUnderground, true);
  assert.equal(deepPuzzle.y, -4.2);

  // Ascending temple underground exit stairs back toward surface
  const exitTop = getWalkableSurfaceHeightAt(4, -65.6, -1.8, zones);
  assert.equal(exitTop.zoneId, 'temple_underground_stairs');
  assert.ok(exitTop.y > 0.2, `Expected climb back near temple terrace, got ${exitTop.y}`);
});

test('resolvePlayerMovement prevents penetrating circle and AABB obstacles', () => {
  const circles = [{ id: 'tree_1', x: 5, z: 5, radius: 0.6 }];
  const boxes = [{ id: 'house', minX: -2, maxX: 2, minZ: -8, maxZ: -4 }];

  const afterTree = resolvePlayerMovement(5.1, 5.1, 0.45, circles, boxes, 96);
  assert.ok(Math.hypot(afterTree.x - 5, afterTree.z - 5) >= 1.04);

  const afterHouse = resolvePlayerMovement(0, -4.1, 0.45, circles, boxes, 96);
  assert.ok(afterHouse.z >= -4 + 0.44);

  const afterWorldRim = resolvePlayerMovement(160, 0, 0.45, circles, boxes, 96);
  assert.ok(Math.hypot(afterWorldRim.x, afterWorldRim.z) <= 95.6);
});
