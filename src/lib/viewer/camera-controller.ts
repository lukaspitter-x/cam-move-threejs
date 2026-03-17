import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { getSettings } from "@/lib/settings-store";

export interface CameraControllerCallbacks {
  onCapture?: () => void;
  onToggleLabels?: () => void;
  onToggleGrid?: () => void;
  onReset?: () => void;
  onHelp?: () => void;
}

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private callbacks: CameraControllerCallbacks;

  private initialPosition: THREE.Vector3;
  private initialTarget: THREE.Vector3;

  private keys = new Set<string>();
  private focused = false;

  private boundOnKeyDown: (e: KeyboardEvent) => void;
  private boundOnKeyUp: (e: KeyboardEvent) => void;
  private boundOnFocus: () => void;
  private boundOnBlur: () => void;
  private boundOnContextMenu: (e: Event) => void;
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;

  constructor(
    camera: THREE.PerspectiveCamera,
    canvas: HTMLCanvasElement,
    container: HTMLElement,
    callbacks: CameraControllerCallbacks = {},
    target?: THREE.Vector3
  ) {
    this.camera = camera;
    this.container = container;
    this.canvas = canvas;
    this.callbacks = callbacks;

    // OrbitControls attached to canvas so overlaid UI doesn't trigger navigation
    this.controls = new OrbitControls(camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.1;
    this.controls.screenSpacePanning = true;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };

    if (target) {
      this.controls.target.copy(target);
    }

    // Store initial state
    this.initialPosition = camera.position.clone();
    this.initialTarget = this.controls.target.clone();

    // Keyboard
    this.boundOnKeyDown = this.onKeyDown.bind(this);
    this.boundOnKeyUp = this.onKeyUp.bind(this);
    this.boundOnFocus = () => { this.focused = true; };
    this.boundOnBlur = () => { this.focused = false; this.keys.clear(); };
    this.boundOnContextMenu = (e: Event) => e.preventDefault();

    container.addEventListener("keydown", this.boundOnKeyDown);
    container.addEventListener("keyup", this.boundOnKeyUp);
    container.addEventListener("focus", this.boundOnFocus);
    container.addEventListener("blur", this.boundOnBlur);
    canvas.addEventListener("contextmenu", this.boundOnContextMenu);

    // Focus container when canvas is clicked
    canvas.addEventListener("mousedown", () => container.focus());
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.focused) return;

    this.keys.add(e.code);

    switch (e.code) {
      case "Space":
        e.preventDefault();
        this.callbacks.onCapture?.();
        break;
      case "KeyR":
        this.callbacks.onReset?.();
        break;
      case "KeyL":
        this.callbacks.onToggleLabels?.();
        break;
      case "KeyG":
        this.callbacks.onToggleGrid?.();
        break;
      case "KeyH":
        this.callbacks.onHelp?.();
        break;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  update(deltaTime: number): void {
    const { moveSpeed, shiftMultiplier, orbitDamping } = getSettings();
    this.controls.dampingFactor = orbitDamping;

    // WASD movement: move both camera and orbit target together
    if (this.focused) {
      const speed = moveSpeed * (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") ? shiftMultiplier : 1);
      const distance = speed * deltaTime;

      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
      const offset = new THREE.Vector3();

      if (this.keys.has("KeyW")) offset.addScaledVector(forward, distance);
      if (this.keys.has("KeyS")) offset.addScaledVector(forward, -distance);
      if (this.keys.has("KeyA")) offset.addScaledVector(right, -distance);
      if (this.keys.has("KeyD")) offset.addScaledVector(right, distance);
      if (this.keys.has("KeyQ")) offset.y -= distance;
      if (this.keys.has("KeyE")) offset.y += distance;

      if (offset.lengthSq() > 0) {
        this.camera.position.add(offset);
        this.controls.target.add(offset);
      }
    }

    this.controls.update();
  }

  resetCamera(): void {
    this.camera.position.copy(this.initialPosition);
    this.controls.target.copy(this.initialTarget);
  }

  dispose(): void {
    this.container.removeEventListener("keydown", this.boundOnKeyDown);
    this.container.removeEventListener("keyup", this.boundOnKeyUp);
    this.container.removeEventListener("focus", this.boundOnFocus);
    this.container.removeEventListener("blur", this.boundOnBlur);
    this.canvas.removeEventListener("contextmenu", this.boundOnContextMenu);
    this.controls.dispose();
  }
}
