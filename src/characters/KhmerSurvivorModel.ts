import * as THREE from 'three';
import {
  type PlayerMovementMode,
  smoothToward,
  wrapAngleDelta,
} from '../systems/playerState';

export interface SurvivorAnimationInput {
  mode: PlayerMovementMode;
  horizontalSpeed: number;
  maxRunSpeed: number;
  cameraPitch: number;
  yawDelta: number;
  isGrounded: boolean;
  crouchBlend: number; // 0..1
  interactTimer: number; // >0 during interaction inspect reach
  landingSquash: number; // 0..1
  groundClearance: number; // player y - floorY
  flashlightOn: boolean;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Modular, Android-friendly 3D Cambodian male rural survivor character.
 * Local forward is -Z so root.rotation.y = yaw aligns with (-sin(yaw), 0, -cos(yaw)).
 */
export class KhmerSurvivorModel {
  public readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly pelvisPivot = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly neckPivot = new THREE.Group();

  private readonly leftHipPivot = new THREE.Group();
  private readonly leftKneePivot = new THREE.Group();
  private readonly rightHipPivot = new THREE.Group();
  private readonly rightKneePivot = new THREE.Group();

  private readonly leftShoulderPivot = new THREE.Group();
  private readonly leftElbowPivot = new THREE.Group();
  private readonly rightShoulderPivot = new THREE.Group();
  private readonly rightElbowPivot = new THREE.Group();

  private readonly flashlightSocket = new THREE.Object3D();
  private readonly flashlightAimProbe = new THREE.Object3D();
  private readonly beamCone: THREE.Mesh;
  private readonly shadowDisc: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly shadowTex: THREE.CanvasTexture;
  private readonly lensMat: THREE.MeshStandardMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;

  // Animation accumulators
  private walkPhase = 0;
  private idleTime = 0;
  private turnTwist = 0;

  constructor(scene: THREE.Scene) {
    this.root.name = 'KhmerSurvivorCharacter';
    this.shadowTex = createContactShadowTexture();

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xa47453, roughness: 0.72, metalness: 0.03 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x171411, roughness: 0.88, metalness: 0.02 }),
    );
    const shirtMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x696d57, roughness: 0.86, metalness: 0.03 }),
    );
    const sleeveSkinMat = skinMat;
    const pantsMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x262931, roughness: 0.88, metalness: 0.04 }),
    );
    const kramaMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7d2c25, roughness: 0.84, metalness: 0.03 }),
    );
    const backpackMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b3f30, roughness: 0.86, metalness: 0.05 }),
    );
    const bootMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x191512, roughness: 0.76, metalness: 0.08 }),
    );
    const torchBodyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x25282e, roughness: 0.42, metalness: 0.72 }),
    );
    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc29f5f, roughness: 0.32, metalness: 0.82 }),
    );
    this.lensMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff3d4,
        emissive: new THREE.Color(0xffdfa6),
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
    );
    this.beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe4b8,
        transparent: true,
        opacity: 0.065,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );

    // Grounded contact shadow disc
    this.shadowDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.46, 16)), shadowMat);
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.03;
    this.root.add(this.shadowDisc);

    this.root.add(this.bodyGroup);

    // Pelvis at hip height (y = 0.90)
    this.pelvisPivot.position.set(0, 0.9, 0);
    this.bodyGroup.add(this.pelvisPivot);

    const pelvisMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.16, 0.21)), pantsMat);
    pelvisMesh.castShadow = true;
    this.pelvisPivot.add(pelvisMesh);

    // Krama waist sash
    const beltMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.335, 0.06, 0.225)), kramaMat);
    beltMesh.position.y = 0.06;
    this.pelvisPivot.add(beltMesh);

    // Legs (built cleanly top-down from pelvisPivot)
    const buildLeg = (
      hipPivot: THREE.Group,
      kneePivot: THREE.Group,
      sideX: number,
    ): void => {
      hipPivot.position.set(sideX, -0.04, 0);
      this.pelvisPivot.add(hipPivot);

      const thigh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.072, 0.06, 0.41, 8)),
        pantsMat,
      );
      thigh.position.y = -0.205;
      thigh.castShadow = true;
      hipPivot.add(thigh);

      kneePivot.position.set(0, -0.41, 0);
      hipPivot.add(kneePivot);

      const calf = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.058, 0.046, 0.36, 8)),
        pantsMat,
      );
      calf.position.y = -0.18;
      calf.castShadow = true;
      kneePivot.add(calf);

      // Rugged ankle boot facing -Z
      const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.105, 0.095, 0.22)), bootMat);
      boot.position.set(0, -0.405, -0.035);
      boot.castShadow = true;
      kneePivot.add(boot);
    };

    buildLeg(this.leftHipPivot, this.leftKneePivot, -0.1);
    buildLeg(this.rightHipPivot, this.rightKneePivot, 0.1);

    // Torso
    this.torsoPivot.position.set(0, 0.08, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.47, 0.22)), shirtMat);
    chest.position.y = 0.235;
    chest.castShadow = true;
    this.torsoPivot.add(chest);

    // Draped Khmer krama scarf across shoulders/neck
    const collarScarf = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.115, 0.13, 0.09, 10)),
      kramaMat,
    );
    collarScarf.position.set(0, 0.455, 0);
    this.torsoPivot.add(collarScarf);

    const scarfTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.04)), kramaMat);
    scarfTail.position.set(-0.08, 0.34, -0.115);
    scarfTail.rotation.z = 0.12;
    this.torsoPivot.add(scarfTail);

    // Rural canvas backpack on back (+Z)
    const packBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.36, 0.15)),
      backpackMat,
    );
    packBody.position.set(0, 0.26, 0.175);
    packBody.castShadow = true;
    this.torsoPivot.add(packBody);

    const packFlap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.29, 0.11, 0.165)),
      backpackMat,
    );
    packFlap.position.set(0, 0.4, 0.175);
    this.torsoPivot.add(packFlap);

    const packBuckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.05, 0.02)), brassMat);
    packBuckle.position.set(0, 0.33, 0.255);
    this.torsoPivot.add(packBuckle);

    // Head & Neck
    this.neckPivot.position.set(0, 0.48, 0);
    this.torsoPivot.add(this.neckPivot);

    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.055, 0.09, 8)), skinMat);
    neck.position.y = 0.04;
    this.neckPivot.add(neck);

    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.21, 0.19)), skinMat);
    head.position.y = 0.175;
    head.castShadow = true;
    this.neckPivot.add(head);

    const hairCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.192, 0.08, 0.202)), hairMat);
    hairCrown.position.set(0, 0.255, 0.006);
    this.neckPivot.add(hairCrown);

    const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.185, 0.13, 0.05)), hairMat);
    hairBack.position.set(0, 0.175, 0.085);
    this.neckPivot.add(hairBack);

    // Left Arm
    this.leftShoulderPivot.position.set(-0.225, 0.415, 0);
    this.torsoPivot.add(this.leftShoulderPivot);

    const leftUpper = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.044, 0.26, 8)),
      shirtMat,
    );
    leftUpper.position.y = -0.13;
    leftUpper.castShadow = true;
    this.leftShoulderPivot.add(leftUpper);

    this.leftElbowPivot.position.set(0, -0.26, 0);
    this.leftShoulderPivot.add(this.leftElbowPivot);

    const leftForearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.04, 0.034, 0.23, 8)),
      sleeveSkinMat,
    );
    leftForearm.position.y = -0.115;
    this.leftElbowPivot.add(leftForearm);

    const leftHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.075, 0.065)), skinMat);
    leftHand.position.y = -0.245;
    this.leftElbowPivot.add(leftHand);

    // Right Arm + Handheld Flashlight
    this.rightShoulderPivot.position.set(0.225, 0.415, 0);
    this.torsoPivot.add(this.rightShoulderPivot);

    const rightUpper = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.05, 0.044, 0.26, 8)),
      shirtMat,
    );
    rightUpper.position.y = -0.13;
    rightUpper.castShadow = true;
    this.rightShoulderPivot.add(rightUpper);

    this.rightElbowPivot.position.set(0, -0.26, 0);
    this.rightShoulderPivot.add(this.rightElbowPivot);

    const rightForearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.04, 0.034, 0.23, 8)),
      sleeveSkinMat,
    );
    rightForearm.position.y = -0.115;
    this.rightElbowPivot.add(rightForearm);

    const rightHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.075, 0.07)), skinMat);
    rightHand.position.y = -0.245;
    this.rightElbowPivot.add(rightHand);

    // Flashlight held forward (-Z when forearm aims forward)
    const torchGroup = new THREE.Group();
    torchGroup.position.set(0, -0.265, -0.02);
    // Forearm hangs along -Y; shoulder+elbow (~1.52 rad) aims -Y toward character forward -Z.
    // Rotating torchGroup by -PI/2 maps torchGroup's local -Z directly onto forearm's -Y (forward).
    torchGroup.rotation.x = -Math.PI * 0.5;
    this.rightElbowPivot.add(torchGroup);

    const torchBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.024, 0.02, 0.16, 8)),
      torchBodyMat,
    );
    torchBody.rotation.x = Math.PI / 2;
    torchBody.position.z = -0.02;
    torchGroup.add(torchBody);

    const torchBezel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.025, 0.04, 10)),
      brassMat,
    );
    torchBezel.rotation.x = Math.PI / 2;
    torchBezel.position.z = -0.105;
    torchGroup.add(torchBezel);

    const torchLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.027, 10)), this.lensMat);
    torchLens.rotation.y = Math.PI;
    torchLens.position.z = -0.126;
    torchGroup.add(torchLens);

    // Beam emitter socket & forward probe for spotlight alignment
    this.flashlightSocket.position.set(0, 0, -0.14);
    torchGroup.add(this.flashlightSocket);

    this.flashlightAimProbe.position.set(0, 0, -10);
    torchGroup.add(this.flashlightAimProbe);

    // Soft additive volumetric flashlight beam cone pointing along -Z from lens
    const beamGeo = trackGeo(new THREE.ConeGeometry(0.56, 3.6, 16, 1, true));
    beamGeo.translate(0, -1.8, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.beamCone = new THREE.Mesh(beamGeo, this.beamMat);
    this.beamCone.position.set(0, 0, -0.14);
    torchGroup.add(this.beamCone);

    scene.add(this.root);
  }

  public setPositionAndYaw(x: number, y: number, z: number, facingYaw: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.y = facingYaw;
  }

  public setFirstPersonHidden(isFirstPerson: boolean): void {
    this.bodyGroup.visible = !isFirstPerson;
    this.beamCone.visible = !isFirstPerson && this.beamMat.opacity > 0.005;
  }

  public updateAnimation(dt: number, input: SurvivorAnimationInput): void {
    const safeDt = Math.min(Math.max(0, dt), 0.05);
    this.idleTime += safeDt;

    // Advance stride phase proportionally to real horizontal speed
    const speedRatio = Math.min(1.25, input.horizontalSpeed / Math.max(0.1, input.maxRunSpeed));
    const strideFreq = input.crouchBlend > 0.5 ? 2.8 : 2.35;
    if (input.isGrounded && input.horizontalSpeed > 0.12) {
      this.walkPhase += input.horizontalSpeed * strideFreq * safeDt;
    }

    this.turnTwist = smoothToward(
      this.turnTwist,
      THREE.MathUtils.clamp(wrapAngleDelta(0, input.yawDelta) * 5.5, -0.26, 0.26),
      14,
      safeDt,
    );

    const isMoving = input.isGrounded && input.horizontalSpeed > 0.16;
    const isRunning = input.mode === 'run';
    const crouch = input.crouchBlend;

    // Target joint angles (radians)
    const swingAmp = isMoving ? (isRunning ? 0.88 : crouch > 0.4 ? 0.42 : 0.58) : 0;
    const strideSin = Math.sin(this.walkPhase);
    const strideCos = Math.cos(this.walkPhase);

    let targetPelvisY = 0.9 - crouch * 0.42 - input.landingSquash * 0.12;
    if (isMoving) {
      targetPelvisY += Math.abs(strideCos) * (isRunning ? 0.048 : 0.025);
    } else if (input.isGrounded) {
      targetPelvisY += Math.sin(this.idleTime * 1.9) * 0.008;
    }

    let targetTorsoPitch =
      -crouch * 0.4 - (isRunning ? 0.18 : isMoving ? 0.06 : 0) - input.landingSquash * 0.14;
    let targetLeftHipX = strideSin * swingAmp + crouch * 0.72;
    let targetRightHipX = -strideSin * swingAmp + crouch * 0.72;
    let targetLeftKneeX =
      (strideSin < 0 ? strideSin * 0.85 : -0.06) * (isMoving ? 1 : 0) - crouch * 1.18;
    let targetRightKneeX =
      (strideSin > 0 ? -strideSin * 0.85 : -0.06) * (isMoving ? 1 : 0) - crouch * 1.18;

    let targetLeftShoulderX = -strideSin * swingAmp * 0.72 + crouch * 0.24;
    let targetLeftElbowX = isRunning ? 0.95 : 0.32 + Math.max(0, -strideSin) * 0.28;

    // Right arm holds the flashlight steady forward & responds to camera pitch
    let targetRightShoulderX =
      0.56 + THREE.MathUtils.clamp(input.cameraPitch * 0.65, -0.55, 0.55) - strideSin * 0.08 * (isMoving ? 1 : 0);
    let targetRightElbowX = 0.96;

    // Airborne pose override
    if (!input.isGrounded) {
      targetPelvisY = 0.94;
      targetTorsoPitch = -0.1;
      targetLeftHipX = 0.38;
      targetRightHipX = -0.22;
      targetLeftKneeX = -0.58;
      targetRightKneeX = -0.32;
      targetLeftShoulderX = -0.32;
      targetLeftElbowX = 0.55;
    }

    // Interact reach gesture override
    if (input.interactTimer > 0.02) {
      const reachWave = Math.sin(Math.min(1, input.interactTimer / 0.5) * Math.PI);
      targetTorsoPitch -= reachWave * 0.14;
      targetRightShoulderX = 1.05 * reachWave + targetRightShoulderX * (1 - reachWave);
      targetRightElbowX = 0.45 * reachWave + targetRightElbowX * (1 - reachWave);
    }

    const blend = 16;
    this.pelvisPivot.position.y = smoothToward(this.pelvisPivot.position.y, targetPelvisY, 18, safeDt);
    this.torsoPivot.rotation.x = smoothToward(this.torsoPivot.rotation.x, targetTorsoPitch, blend, safeDt);
    this.torsoPivot.rotation.y = smoothToward(this.torsoPivot.rotation.y, this.turnTwist, 14, safeDt);
    this.torsoPivot.rotation.z = smoothToward(
      this.torsoPivot.rotation.z,
      isMoving ? strideCos * 0.03 * speedRatio : 0,
      12,
      safeDt,
    );

    this.neckPivot.rotation.y = smoothToward(this.neckPivot.rotation.y, -this.turnTwist * 0.45, 14, safeDt);
    this.neckPivot.rotation.x = smoothToward(
      this.neckPivot.rotation.x,
      THREE.MathUtils.clamp(input.cameraPitch * 0.35, -0.3, 0.3) - targetTorsoPitch * 0.5,
      14,
      safeDt,
    );

    this.leftHipPivot.rotation.x = smoothToward(this.leftHipPivot.rotation.x, targetLeftHipX, blend, safeDt);
    this.rightHipPivot.rotation.x = smoothToward(this.rightHipPivot.rotation.x, targetRightHipX, blend, safeDt);
    this.leftKneePivot.rotation.x = smoothToward(this.leftKneePivot.rotation.x, targetLeftKneeX, blend, safeDt);
    this.rightKneePivot.rotation.x = smoothToward(this.rightKneePivot.rotation.x, targetRightKneeX, blend, safeDt);

    this.leftShoulderPivot.rotation.x = smoothToward(
      this.leftShoulderPivot.rotation.x,
      targetLeftShoulderX,
      blend,
      safeDt,
    );
    this.leftElbowPivot.rotation.x = smoothToward(
      this.leftElbowPivot.rotation.x,
      targetLeftElbowX,
      blend,
      safeDt,
    );
    this.rightShoulderPivot.rotation.x = smoothToward(
      this.rightShoulderPivot.rotation.x,
      targetRightShoulderX,
      18,
      safeDt,
    );
    this.rightElbowPivot.rotation.x = smoothToward(
      this.rightElbowPivot.rotation.x,
      targetRightElbowX,
      18,
      safeDt,
    );

    // Keep contact shadow anchored on floor plane below feet
    this.shadowDisc.position.y = -Math.max(0, input.groundClearance) + 0.03;
    const shadowScale = Math.max(0.55, 1 - Math.max(0, input.groundClearance) * 0.25);
    this.shadowDisc.scale.set(shadowScale, shadowScale, 1);

    // Flashlight visual emissive + beam cone
    this.lensMat.emissiveIntensity = input.flashlightOn ? 2.1 : 0.08;
    this.beamMat.opacity = input.flashlightOn ? 0.038 : 0;
    this.beamCone.visible = this.bodyGroup.visible && input.flashlightOn;
  }

  public getFlashlightWorldPose(outOrigin: THREE.Vector3, outTarget: THREE.Vector3): void {
    this.root.updateWorldMatrix(true, true);
    this.flashlightSocket.getWorldPosition(outOrigin);
    this.flashlightAimProbe.getWorldPosition(outTarget);
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    this.shadowTex.dispose();
    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
  }
}
