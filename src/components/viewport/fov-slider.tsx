"use client";

import { Slider } from "@/components/ui/slider";

interface FovSliderProps {
  fov: number;
  onChange: (fov: number) => void;
}

export function FovSlider({ fov, onChange }: FovSliderProps) {
  const focalLength = Math.round((36 / (2 * Math.tan((fov * Math.PI) / 360))) * 10) / 10;

  return (
    <div className="absolute bottom-4 left-1/2 z-10 flex w-72 -translate-x-1/2 items-center gap-3 rounded-lg bg-black/60 px-4 py-2 backdrop-blur-sm">
      <span className="text-xs text-white/70">FOV</span>
      <Slider
        min={20}
        max={120}
        step={1}
        value={[fov]}
        onValueChange={([v]) => onChange(v)}
        className="flex-1"
      />
      <span className="w-20 text-right text-xs tabular-nums text-white/70">
        {fov}° / {focalLength}mm
      </span>
    </div>
  );
}
