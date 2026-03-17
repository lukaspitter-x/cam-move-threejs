"use client";

import {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useCallback,
  useState,
} from "react";
import { SceneRenderer } from "@/lib/viewer/scene-renderer";
import { CameraController } from "@/lib/viewer/camera-controller";
import type { ImageDimensions, SceneDocument, TargetCamera } from "@/lib/types";
import * as THREE from "three";

export interface ViewportHandle {
  captureCamera: () => TargetCamera;
  captureScreenshot: () => string;
  setFov: (fov: number) => void;
  resetCamera: () => void;
  setObjectVisibility: (id: string, visible: boolean) => void;
}

interface ViewportCanvasProps {
  scene: SceneDocument;
  imageDimensions?: ImageDimensions;
  onCapture?: (camera: TargetCamera) => void;
  onCameraChange?: (camera: TargetCamera) => void;
}

/** Compute the crop rect (in CSS px) that fits `imageAR` inside a container. */
function computeCropRect(
  containerW: number,
  containerH: number,
  imageAR: number
): { x: number; y: number; w: number; h: number } {
  const containerAR = containerW / containerH;
  let w: number, h: number;
  if (imageAR > containerAR) {
    // image is wider — letterbox (bars top/bottom)
    w = containerW;
    h = containerW / imageAR;
  } else {
    // image is taller — pillarbox (bars left/right)
    h = containerH;
    w = containerH * imageAR;
  }
  return {
    x: (containerW - w) / 2,
    y: (containerH - h) / 2,
    w,
    h,
  };
}

export const ViewportCanvas = forwardRef<ViewportHandle, ViewportCanvasProps>(
  function ViewportCanvas({ scene, imageDimensions, onCapture, onCameraChange }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<SceneRenderer | null>(null);
    const controllerRef = useRef<CameraController | null>(null);
    const cropRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
    const onCameraChangeRef = useRef(onCameraChange);
    onCameraChangeRef.current = onCameraChange;
    const [showHelp, setShowHelp] = useState(false);
    const [cropOverlay, setCropOverlay] = useState<{
      x: number; y: number; w: number; h: number;
    } | null>(null);

    const imageAR = imageDimensions
      ? imageDimensions.width / imageDimensions.height
      : null;

    const updateCropOverlay = useCallback(() => {
      const container = containerRef.current;
      if (!container || !imageAR) {
        cropRectRef.current = null;
        setCropOverlay(null);
        return;
      }
      const rect = computeCropRect(
        container.clientWidth,
        container.clientHeight,
        imageAR
      );
      cropRectRef.current = rect;
      setCropOverlay(rect);
    }, [imageAR]);

    const captureScreenshot = useCallback((): string => {
      const r = rendererRef.current!;
      r.render();
      const sourceCanvas = r.canvas;

      const crop = cropRectRef.current;
      if (!crop) {
        // No crop — draw labels directly onto a copy of the canvas
        const cw = sourceCanvas.width;
        const ch = sourceCanvas.height;
        const noCropDpr = cw / containerRef.current!.clientWidth;
        const offscreen = document.createElement("canvas");
        offscreen.width = cw;
        offscreen.height = ch;
        const ctx = offscreen.getContext("2d")!;
        ctx.drawImage(sourceCanvas, 0, 0);
        r.drawLabelsToCanvas(ctx, cw, ch, 0, 0, noCropDpr);
        return offscreen.toDataURL("image/png");
      }

      // Scale CSS px → device px
      const dpr = r.canvas.width / containerRef.current!.clientWidth;
      const sx = Math.round(crop.x * dpr);
      const sy = Math.round(crop.y * dpr);
      const sw = Math.round(crop.w * dpr);
      const sh = Math.round(crop.h * dpr);

      const offscreen = document.createElement("canvas");
      offscreen.width = sw;
      offscreen.height = sh;
      const ctx = offscreen.getContext("2d")!;
      ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

      // Draw labels on top of the cropped WebGL content
      const containerW = containerRef.current!.clientWidth;
      const containerH = containerRef.current!.clientHeight;
      r.drawLabelsToCanvas(
        ctx,
        containerW * dpr,
        containerH * dpr,
        sx,
        sy,
        dpr
      );

      return offscreen.toDataURL("image/png");
    }, []);

    const captureCamera = useCallback((): TargetCamera => {
      const r = rendererRef.current!;
      const cam = r.getCamera();
      const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(
        new THREE.Quaternion().setFromEuler(cam.rotation)
      );
      // Focal length approximation: 36mm sensor / (2 * tan(fov/2))
      const focalLengthMm =
        36 / (2 * Math.tan((cam.fov * Math.PI) / 360));
      return {
        position: [cam.position.x, cam.position.y, cam.position.z],
        rotation: [cam.rotation.x, cam.rotation.y, cam.rotation.z],
        lookDirection: [lookDir.x, lookDir.y, lookDir.z],
        fov: cam.fov,
        focalLengthMm: Math.round(focalLengthMm * 10) / 10,
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        captureCamera,
        captureScreenshot,
        setFov: (fov: number) => rendererRef.current?.setFov(fov),
        resetCamera: () => controllerRef.current?.resetCamera(),
        setObjectVisibility: (id: string, visible: boolean) =>
          rendererRef.current?.setObjectVisibility(id, visible),
      }),
      [captureCamera, captureScreenshot]
    );

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const sceneRenderer = new SceneRenderer(container);
      rendererRef.current = sceneRenderer;

      sceneRenderer.loadScene(scene);

      // Compute orbit target from source camera look direction (if available)
      let orbitTarget = sceneRenderer.getSceneCenter();
      if (scene.sourceCamera) {
        const cam = sceneRenderer.getCamera();
        const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(
          new THREE.Quaternion().setFromEuler(cam.rotation)
        );
        const distToCenter = cam.position.distanceTo(orbitTarget);
        const targetDist = Math.max(distToCenter, 2);
        orbitTarget = cam.position.clone().addScaledVector(lookDir, targetDist);
      }

      const cameraController = new CameraController(
        sceneRenderer.camera,
        sceneRenderer.canvas,
        container,
        {
          onCapture: () => {
            const cam = captureCamera();
            onCapture?.(cam);
          },
          onToggleLabels: () => sceneRenderer.toggleLabels(),
          onToggleGrid: () => sceneRenderer.toggleGrid(),
          onReset: () => cameraController.resetCamera(),
          onHelp: () => setShowHelp((prev) => !prev),
        },
        orbitTarget
      );
      controllerRef.current = cameraController;

      // Animation loop
      let lastTime = performance.now();
      let lastEmitTime = 0;
      let lastEmittedPos = new THREE.Vector3();
      let lastEmittedFov = 0;
      let animId: number;

      const animate = () => {
        animId = requestAnimationFrame(animate);
        const now = performance.now();
        const dt = (now - lastTime) / 1000;
        lastTime = now;
        cameraController.update(dt);
        sceneRenderer.render();

        // Emit camera changes throttled to ~10fps
        if (onCameraChangeRef.current && now - lastEmitTime > 100) {
          const cam = sceneRenderer.getCamera();
          if (
            !cam.position.equals(lastEmittedPos) ||
            cam.fov !== lastEmittedFov
          ) {
            lastEmitTime = now;
            lastEmittedPos.copy(cam.position);
            lastEmittedFov = cam.fov;
            const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(
              new THREE.Quaternion().setFromEuler(cam.rotation)
            );
            const focalLengthMm =
              36 / (2 * Math.tan((cam.fov * Math.PI) / 360));
            onCameraChangeRef.current({
              position: [cam.position.x, cam.position.y, cam.position.z],
              rotation: [cam.rotation.x, cam.rotation.y, cam.rotation.z],
              lookDirection: [lookDir.x, lookDir.y, lookDir.z],
              fov: cam.fov,
              focalLengthMm: Math.round(focalLengthMm * 10) / 10,
            });
          }
        }
      };
      animate();

      // Resize observer — update renderer + crop overlay
      const observer = new ResizeObserver(() => {
        sceneRenderer.resize();
        updateCropOverlay();
      });
      observer.observe(container);

      // Initial overlay calculation
      updateCropOverlay();

      return () => {
        cancelAnimationFrame(animId);
        observer.disconnect();
        cameraController.dispose();
        sceneRenderer.dispose();
        rendererRef.current = null;
        controllerRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scene, imageAR]);

    return (
      <div
        ref={containerRef}
        className="relative h-full w-full outline-none"
        style={{ minHeight: 400 }}
        tabIndex={0}
      >
        {/* Crop overlay */}
        {cropOverlay && (
          <div
            className="absolute inset-0 z-10"
            style={{ pointerEvents: "none" }}
          >
            {/* Top bar */}
            <div
              className="absolute left-0 right-0 top-0 bg-black/50"
              style={{ height: cropOverlay.y }}
            />
            {/* Bottom bar */}
            <div
              className="absolute bottom-0 left-0 right-0 bg-black/50"
              style={{ height: cropOverlay.y }}
            />
            {/* Left bar */}
            <div
              className="absolute left-0 bg-black/50"
              style={{
                top: cropOverlay.y,
                width: cropOverlay.x,
                height: cropOverlay.h,
              }}
            />
            {/* Right bar */}
            <div
              className="absolute right-0 bg-black/50"
              style={{
                top: cropOverlay.y,
                width: cropOverlay.x,
                height: cropOverlay.h,
              }}
            />
            {/* Crop border */}
            <div
              className="absolute border border-white/30"
              style={{
                left: cropOverlay.x,
                top: cropOverlay.y,
                width: cropOverlay.w,
                height: cropOverlay.h,
              }}
            />
          </div>
        )}

        {showHelp && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70">
            <div className="rounded-lg bg-card p-6 text-sm text-card-foreground shadow-lg">
              <h3 className="mb-3 text-base font-semibold">Controls</h3>
              <table className="text-left">
                <tbody>
                  <tr><td className="pr-4 font-mono text-xs">Left-drag</td><td>Orbit</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">Right-drag</td><td>Pan</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">Scroll</td><td>Zoom</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">WASD</td><td>Move</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">Q / E</td><td>Down / Up</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">Shift</td><td>Move faster</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">Space</td><td>Capture camera</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">R</td><td>Reset camera</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">L</td><td>Toggle labels</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">G</td><td>Toggle grid</td></tr>
                  <tr><td className="pr-4 font-mono text-xs">H</td><td>Toggle help</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }
);
