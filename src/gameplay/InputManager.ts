export interface InputFrame {
  moveForward: number; // -1..1
  moveRight: number; // -1..1
  lookDeltaX: number;
  lookDeltaY: number;
  sprint: boolean;
  crouchToggle: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  useMedkitPressed: boolean;
  useBatteryPressed: boolean;
  toggleCameraMode: boolean;
  cameraZoomDelta: number;
  toggleFlashlight: boolean;
  togglePause: boolean;
  toggleMute: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private lookAccumX = 0;
  private lookAccumY = 0;
  private wheelZoomAccum = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprintHeld = false;
  private queuedTouchCrouchToggle = false;
  private queuedTouchJump = false;
  private queuedTouchInteract = false;
  private queuedTouchUseMedkit = false;
  private queuedTouchUseBattery = false;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastTouchEndMs = 0;
  private active = false;
  private canvasEl: HTMLElement | null = null;

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.active) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
    }
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.active) return;
    if (e.target !== this.canvasEl) return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onMouseUp = () => {
    this.isDragging = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.active) return;
    if (document.pointerLockElement === this.canvasEl) {
      this.lookAccumX += e.movementX;
      this.lookAccumY += e.movementY;
    } else if (this.isDragging) {
      if (e.buttons === 0) {
        this.isDragging = false;
        return;
      }
      this.lookAccumX += (e.clientX - this.lastPointerX) * 1.35;
      this.lookAccumY += (e.clientY - this.lastPointerY) * 1.35;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.active) return;
    if (e.target !== this.canvasEl) return;
    this.wheelZoomAccum += Math.sign(e.deltaY) * 0.28;
  };

  private onTouchMoveGuard = (e: TouchEvent) => {
    if (!this.active) return;
    if (e.touches.length > 1) {
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLElement | null;
    if (!target || !target.closest('.overflow-y-auto')) {
      e.preventDefault();
    }
  };

  private onTouchEndGuard = (e: TouchEvent) => {
    if (!this.active) return;
    const now = performance.now();
    if (now - this.lastTouchEndMs < 300) {
      e.preventDefault();
    }
    this.lastTouchEndMs = now;
  };

  private onGestureStart = (e: Event) => {
    if (this.active) {
      e.preventDefault();
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.active) {
      e.preventDefault();
    }
  };

  public attach(canvasEl: HTMLElement): void {
    this.canvasEl = canvasEl;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    canvasEl.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('touchmove', this.onTouchMoveGuard, { passive: false });
    document.addEventListener('touchend', this.onTouchEndGuard, { passive: false });
    document.addEventListener('gesturestart', this.onGestureStart);
    canvasEl.addEventListener('contextmenu', this.onContextMenu);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvasEl?.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('touchmove', this.onTouchMoveGuard);
    document.removeEventListener('touchend', this.onTouchEndGuard);
    document.removeEventListener('gesturestart', this.onGestureStart);
    this.canvasEl?.removeEventListener('contextmenu', this.onContextMenu);
    this.canvasEl = null;
  }

  public setGameplayActive(active: boolean): void {
    this.active = active;
    this.clearHeldInputs();
  }

  public clearHeldInputs(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.isDragging = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprintHeld = false;
    this.queuedTouchCrouchToggle = false;
    this.queuedTouchJump = false;
    this.queuedTouchInteract = false;
    this.queuedTouchUseMedkit = false;
    this.queuedTouchUseBattery = false;
    this.lookAccumX = 0;
    this.lookAccumY = 0;
    this.wheelZoomAccum = 0;
  }

  public setTouchMove(right: number, forward: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, right));
    this.touchMoveY = Math.max(-1, Math.min(1, forward));
  }

  public addTouchLook(dx: number, dy: number): void {
    this.lookAccumX += dx;
    this.lookAccumY += dy;
  }

  public setTouchSprint(held: boolean): void {
    this.touchSprintHeld = held;
  }

  public queueTouchCrouchToggle(): void {
    this.queuedTouchCrouchToggle = true;
  }

  public queueTouchJump(): void {
    this.queuedTouchJump = true;
  }

  public queueTouchInteract(): void {
    this.queuedTouchInteract = true;
  }

  public queueTouchUseMedkit(): void {
    this.queuedTouchUseMedkit = true;
  }

  public queueTouchUseBattery(): void {
    this.queuedTouchUseBattery = true;
  }

  public consumeFrame(): InputFrame {
    const kbForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kbRight =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    // Optional Q/R keyboard yaw look accessibility fallback
    const kbTurn =
      (this.keys.has('KeyR') ? 4.5 : 0) - (this.keys.has('KeyQ') ? 4.5 : 0);

    const frame: InputFrame = {
      moveForward: Math.max(-1, Math.min(1, kbForward + this.touchMoveY)),
      moveRight: Math.max(-1, Math.min(1, kbRight + this.touchMoveX)),
      lookDeltaX: this.lookAccumX + kbTurn,
      lookDeltaY: this.lookAccumY,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprintHeld,
      crouchToggle:
        this.justPressed.has('KeyC') ||
        this.justPressed.has('ControlLeft') ||
        this.queuedTouchCrouchToggle,
      jumpPressed: this.justPressed.has('Space') || this.queuedTouchJump,
      interactPressed: this.justPressed.has('KeyE') || this.queuedTouchInteract,
      useMedkitPressed: this.justPressed.has('Digit1') || this.queuedTouchUseMedkit,
      useBatteryPressed: this.justPressed.has('Digit2') || this.queuedTouchUseBattery,
      toggleCameraMode: this.justPressed.has('KeyV'),
      cameraZoomDelta: this.wheelZoomAccum,
      toggleFlashlight: this.justPressed.has('KeyF'),
      togglePause: this.justPressed.has('Escape') || this.justPressed.has('KeyP'),
      toggleMute: this.justPressed.has('KeyM'),
    };

    this.justPressed.clear();
    this.queuedTouchCrouchToggle = false;
    this.queuedTouchJump = false;
    this.queuedTouchInteract = false;
    this.queuedTouchUseMedkit = false;
    this.queuedTouchUseBattery = false;
    this.lookAccumX = 0;
    this.lookAccumY = 0;
    this.wheelZoomAccum = 0;
    return frame;
  }
}
