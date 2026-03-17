import * as THREE from "three";
import type { SceneDocument, SceneObject } from "@/lib/types";

const WIREFRAME_COLORS = [
  0x00ccff, // cyan
  0xff6600, // orange
  0x66ff33, // green
  0xff33cc, // pink
  0xffcc00, // yellow
  0x9966ff, // purple
  0xff3333, // red
  0x33cccc, // teal
  0xff9966, // peach
  0x6699ff, // blue
  0xccff66, // lime
  0xcc66ff, // violet
  0xff6666, // salmon
  0x66ffcc, // mint
  0xffff66, // light yellow
];

interface LabelEntry {
  element: HTMLDivElement;
  group: THREE.Group;
  color: string;
}

export class SceneRenderer {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private labelOverlay: HTMLDivElement;
  private grid: THREE.GridHelper;
  private labels: LabelEntry[] = [];
  private labelsVisible = true;
  private container: HTMLElement;
  constructor(container: HTMLElement) {
    this.container = container;
    const { clientWidth: w, clientHeight: h } = container;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111118);

    // Camera
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 1000);
    this.camera.position.set(0, 5, 10);
    this.camera.lookAt(0, 0, 0);

    // WebGL renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    // Label overlay container
    this.labelOverlay = document.createElement("div");
    this.labelOverlay.style.cssText = `
      position: absolute; top: 0; left: 0;
      width: 100%; height: 100%;
      pointer-events: none; overflow: hidden;
    `;
    container.appendChild(this.labelOverlay);

    // Grid
    this.grid = new THREE.GridHelper(40, 40, 0x333344, 0x222233);
    this.scene.add(this.grid);

    // Ambient light for transparent meshes
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.3));
  }

  loadScene(doc: SceneDocument): void {
    // Clear existing objects (keep grid and lights)
    const toRemove: THREE.Object3D[] = [];
    this.scene.traverse((obj) => {
      if (obj.userData.isSceneObject) toRemove.push(obj);
    });
    toRemove.forEach((obj) => this.scene.remove(obj));

    // Clear labels
    this.labels.forEach((entry) => entry.element.remove());
    this.labels = [];

    doc.objects.forEach((obj, i) => {
      this.addObject(obj, i);
    });

    // Position source camera if available
    if (doc.sourceCamera) {
      this.camera.position.set(...doc.sourceCamera.position);
      this.camera.rotation.set(...doc.sourceCamera.rotation);
      if (doc.sourceCamera.fov) {
        // Gemini sometimes returns FOV in radians (~0.5-2.0) instead of degrees
        const fov = doc.sourceCamera.fov < 10
          ? doc.sourceCamera.fov * (180 / Math.PI)
          : doc.sourceCamera.fov;
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    }
  }

  private addObject(obj: SceneObject, index: number): void {
    const color = WIREFRAME_COLORS[index % WIREFRAME_COLORS.length];
    const group = new THREE.Group();
    group.userData = { isSceneObject: true, objectId: obj.id };
    group.position.set(...obj.position);
    group.rotation.set(...obj.rotation);

    // Wireframe edges
    const geo = new THREE.BoxGeometry(...obj.size);
    const edges = new THREE.EdgesGeometry(geo);
    const lineMat = new THREE.LineBasicMaterial({ color });
    const wireframe = new THREE.LineSegments(edges, lineMat);
    group.add(wireframe);

    // Faint transparent fill
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
    });
    const fillMesh = new THREE.Mesh(geo, fillMat);
    group.add(fillMesh);

    // Label (manually projected overlay)
    const cssColor = `#${color.toString(16).padStart(6, "0")}`;
    const labelDiv = document.createElement("div");
    labelDiv.textContent = obj.label;
    labelDiv.style.cssText = `
      position: absolute;
      color: ${cssColor};
      font-family: var(--font-geist-mono), monospace;
      font-size: 11px;
      padding: 2px 6px;
      background: rgba(0,0,0,0.6);
      border-left: 2px solid ${cssColor};
      border-radius: 3px;
      white-space: nowrap;
      transform: translate(-50%, -50%);
      transition: opacity 0.15s;
    `;
    this.labelOverlay.appendChild(labelDiv);
    this.labels.push({ element: labelDiv, group, color: cssColor });

    this.scene.add(group);
  }

  setObjectVisibility(objectId: string, visible: boolean): void {
    this.scene.children.forEach((child) => {
      if (child.userData.objectId === objectId) child.visible = visible;
    });
    const labelEntry = this.labels.find(
      (l) => l.group.userData.objectId === objectId
    );
    if (labelEntry) labelEntry.element.style.display = visible ? "" : "none";
  }

  setFov(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  getCamera(): { position: THREE.Vector3; rotation: THREE.Euler; fov: number } {
    return {
      position: this.camera.position.clone(),
      rotation: this.camera.rotation.clone(),
      fov: this.camera.fov,
    };
  }

  toggleLabels(): boolean {
    this.labelsVisible = !this.labelsVisible;
    this.labels.forEach((entry) => {
      entry.element.style.display = this.labelsVisible ? "" : "none";
    });
    return this.labelsVisible;
  }

  toggleGrid(): boolean {
    this.grid.visible = !this.grid.visible;
    return this.grid.visible;
  }

  resize(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
    this.projectLabels();
  }

  private projectLabels(): void {
    if (!this.labelsVisible) return;
    const { clientWidth: w, clientHeight: h } = this.container;
    const margin = 40;
    const v = new THREE.Vector3();

    for (const { element, group } of this.labels) {
      // Get world position of the group center
      group.getWorldPosition(v);
      v.project(this.camera);

      // Behind camera → hide
      if (v.z > 1) {
        element.style.display = "none";
        continue;
      }
      element.style.display = "";

      // NDC → pixel
      let px = (v.x * 0.5 + 0.5) * w;
      let py = (-v.y * 0.5 + 0.5) * h;

      // Clamp to viewport edges
      const inView =
        px >= margin && px <= w - margin && py >= margin && py <= h - margin;
      px = Math.max(margin, Math.min(w - margin, px));
      py = Math.max(margin, Math.min(h - margin, py));

      element.style.left = `${px}px`;
      element.style.top = `${py}px`;
      element.style.opacity = inView ? "1" : "0.6";
    }
  }

  drawLabelsToCanvas(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    offsetX = 0,
    offsetY = 0,
    dpr = 1
  ): void {
    if (!this.labelsVisible) return;

    const v = new THREE.Vector3();

    for (const { element, group, color } of this.labels) {
      // Skip hidden labels
      if (element.style.display === "none") continue;

      const text = element.textContent || "";
      if (!text) continue;

      // Project world position
      group.getWorldPosition(v);
      v.project(this.camera);

      // Behind camera
      if (v.z > 1) continue;

      // NDC → pixel coords (in device pixels), adjusted for crop offset
      const px = (v.x * 0.5 + 0.5) * width - offsetX;
      const py = (-v.y * 0.5 + 0.5) * height - offsetY;

      const fontSize = Math.round(11 * dpr);
      ctx.font = `bold ${fontSize}px monospace`;
      const metrics = ctx.measureText(text);
      const textW = metrics.width;
      const padX = 6 * dpr;
      const padY = 2 * dpr;
      const borderW = 2 * dpr;
      const boxH = fontSize + padY * 2;
      const boxW = textW + padX * 2 + borderW;

      // Center the label on the projected point
      const boxX = px - boxW / 2;
      const boxY = py - boxH / 2;

      // Dark background
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(boxX, boxY, boxW, boxH);

      // Left color border
      ctx.fillStyle = color;
      ctx.fillRect(boxX, boxY, borderW, boxH);

      // Text
      ctx.fillStyle = color;
      ctx.textBaseline = "middle";
      ctx.fillText(text, boxX + borderW + padX, boxY + boxH / 2);
    }
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  getSceneCenter(): THREE.Vector3 {
    const box = new THREE.Box3();
    this.scene.traverse((obj) => {
      if (obj.userData.isSceneObject) {
        box.expandByObject(obj);
      }
    });
    if (box.isEmpty()) return new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getCenter(center);
    return center;
  }

  dispose(): void {
    this.renderer.dispose();
    this.labelOverlay.remove();
    this.renderer.domElement.remove();
    this.labels.forEach((entry) => entry.element.remove());
  }
}
