import type { AabbObstacle, CircleObstacle, WalkableZone } from '../systems/terrainMath';

export class CollisionWorld {
  public readonly circles: CircleObstacle[] = [];
  public readonly boxes: AabbObstacle[] = [];
  public readonly undergroundCircles: CircleObstacle[] = [];
  public readonly undergroundBoxes: AabbObstacle[] = [];
  public readonly walkableZones: WalkableZone[] = [];

  public addCircles(items: readonly CircleObstacle[]): void {
    this.circles.push(...items);
  }

  public addBoxes(items: readonly AabbObstacle[]): void {
    this.boxes.push(...items);
  }

  public addUndergroundCircles(items: readonly CircleObstacle[]): void {
    this.undergroundCircles.push(...items);
  }

  public addUndergroundBoxes(items: readonly AabbObstacle[]): void {
    this.undergroundBoxes.push(...items);
  }

  public addWalkableZones(items: readonly WalkableZone[]): void {
    this.walkableZones.push(...items);
  }
}
