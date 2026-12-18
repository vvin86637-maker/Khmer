import * as THREE from 'three';

export class MainMenuTourScene {
  private readonly _pos = new THREE.Vector3();
  private readonly _look = new THREE.Vector3();

  /**
   * Computes a slow cinematic horror camera sweep framing the Cambodian stilt house
   * and spirit shrine in the right/center-right field, leaving calm nocturnal mist on
   * the left third for the Title Menu lockup.
   */
  public applyMenuCamera(camera: THREE.PerspectiveCamera, elapsed: number): void {
    const sway = Math.sin(elapsed * 0.14);
    const drift = Math.cos(elapsed * 0.09);

    this._pos.set(
      -5.8 + sway * 1.4,
      3.1 + drift * 0.28,
      14.5 + Math.sin(elapsed * 0.11) * 1.2,
    );
    this._look.set(0.9, 2.35, -3.5);

    camera.position.copy(this._pos);
    camera.lookAt(this._look);
  }
}
