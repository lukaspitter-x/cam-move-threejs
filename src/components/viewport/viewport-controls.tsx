"use client";

import { Button } from "@/components/ui/button";
import { Camera } from "lucide-react";

interface ViewportControlsProps {
  onCapture: () => void;
}

export function ViewportControls({ onCapture }: ViewportControlsProps) {
  return (
    <>
      {/* Control hints */}
      <div className="absolute left-4 top-4 z-10 rounded bg-black/50 px-3 py-1.5 text-xs text-white/60 backdrop-blur-sm">
        Drag to orbit · Right-drag to pan · Scroll to zoom · WASD to move · Space capture
      </div>

      {/* Capture button */}
      <div className="absolute right-4 top-4 z-10">
        <Button
          size="sm"
          variant="secondary"
          className="gap-1.5"
          onClick={onCapture}
        >
          <Camera className="h-3.5 w-3.5" />
          Capture
        </Button>
      </div>
    </>
  );
}
