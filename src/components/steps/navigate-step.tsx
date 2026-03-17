"use client";

import { useCallback, useRef, useState, forwardRef, useImperativeHandle } from "react";
import { Eye, EyeOff } from "lucide-react";
import { ViewportCanvas, type ViewportHandle } from "@/components/viewport/viewport-canvas";
import { FovSlider } from "@/components/viewport/fov-slider";
import type { SceneDocument, SessionData, TargetCamera } from "@/lib/types";

export interface NavigateCaptureHandle {
  captureCamera: () => TargetCamera | null;
  captureScreenshot: () => string;
}

interface NavigateStepProps {
  session: SessionData;
  scene: SceneDocument;
  onCameraChange?: (camera: TargetCamera) => void;
}

export const NavigateStep = forwardRef<NavigateCaptureHandle, NavigateStepProps>(
  function NavigateStep({ session, scene, onCameraChange }, ref) {
    const viewportRef = useRef<ViewportHandle>(null);
    const [hiddenObjects, setHiddenObjects] = useState<Set<string>>(new Set());

    const toggleObjectVisibility = useCallback((objectId: string) => {
      setHiddenObjects((prev) => {
        const next = new Set(prev);
        const willHide = !next.has(objectId);
        if (willHide) next.add(objectId);
        else next.delete(objectId);
        viewportRef.current?.setObjectVisibility(objectId, !willHide);
        return next;
      });
    }, []);

    const [fov, setFov] = useState(() => {
      if (scene.sourceCamera?.fov) {
        const raw = scene.sourceCamera.fov;
        return Math.round(raw < 10 ? raw * (180 / Math.PI) : raw);
      }
      return 60;
    });

    useImperativeHandle(ref, () => ({
      captureCamera: () => viewportRef.current?.captureCamera() ?? null,
      captureScreenshot: () => viewportRef.current?.captureScreenshot() ?? "",
    }));

    const handleFovChange = useCallback((newFov: number) => {
      setFov(newFov);
      viewportRef.current?.setFov(newFov);
    }, []);

    const imageUrl = `/api/sessions/${session.sessionId}/00-original.jpg`;

    return (
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel: image + info */}
        <div className="flex w-64 flex-col gap-4 border-r p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="Original"
            className="w-full rounded border object-contain"
            onError={(e) => {
              const img = e.currentTarget;
              const base = `/api/sessions/${session.sessionId}/00-original`;
              if (img.src.endsWith("00-original.jpg")) {
                img.src = `${base}.jpeg`;
              } else if (img.src.endsWith("00-original.jpeg")) {
                img.src = `${base}.png`;
              } else if (img.src.endsWith("00-original.png")) {
                img.src = `${base}.webp`;
              }
            }}
          />
          <div className="space-y-2 text-sm">
            {scene.roomType && (
              <p>
                <span className="text-muted-foreground">Room: </span>
                <span className="font-medium">{scene.roomType}</span>
              </p>
            )}
            <p>
              <span className="text-muted-foreground">Objects: </span>
              <span className="font-medium">{scene.objects.length}</span>
            </p>
            <div className="space-y-1">
              {scene.objects.map((obj) => {
                const hidden = hiddenObjects.has(obj.id);
                return (
                  <button
                    key={obj.id}
                    type="button"
                    className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs text-muted-foreground hover:bg-muted/50"
                    onClick={() => toggleObjectVisibility(obj.id)}
                  >
                    {hidden ? (
                      <EyeOff className="h-3 w-3 shrink-0 opacity-40" />
                    ) : (
                      <Eye className="h-3 w-3 shrink-0" />
                    )}
                    <span className={`truncate ${hidden ? "line-through opacity-40" : ""}`}>
                      {obj.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center: viewport */}
        <div className="relative flex-1">
          <ViewportCanvas
            ref={viewportRef}
            scene={scene}
            imageDimensions={session.dimensions}
            onCameraChange={onCameraChange}
          />
          <FovSlider fov={fov} onChange={handleFovChange} />
          {/* Control hints */}
          <div className="absolute left-4 top-4 z-10 rounded bg-black/50 px-3 py-1.5 text-xs text-white/60 backdrop-blur-sm">
            Drag to orbit · Right-drag to pan · Scroll to zoom · WASD to move
          </div>
        </div>
      </div>
    );
  }
);
