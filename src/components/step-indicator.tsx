"use client";

import { cn } from "@/lib/utils";
import type { PipelineStep } from "@/lib/types";
import { Upload, Brain, Navigation } from "lucide-react";

const STEPS: { step: PipelineStep; label: string; icon: React.ElementType }[] = [
  { step: "upload", label: "Upload", icon: Upload },
  { step: "analyze", label: "Analyze", icon: Brain },
  { step: "navigate", label: "Navigate", icon: Navigation },
];

const STEP_ORDER: PipelineStep[] = ["upload", "analyze", "navigate"];

function stepIndex(step: PipelineStep): number {
  return STEP_ORDER.indexOf(step);
}

interface StepIndicatorProps {
  currentStep: PipelineStep;
}

export function StepIndicator({ currentStep }: StepIndicatorProps) {
  const currentIdx = stepIndex(currentStep);

  return (
    <nav className="flex items-center justify-center gap-1 px-4 py-3">
      {STEPS.map(({ step, label, icon: Icon }, idx) => {
        const isActive = idx === currentIdx;
        const isComplete = idx < currentIdx;

        return (
          <div key={step} className="flex items-center">
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                isActive && "bg-primary text-primary-foreground",
                isComplete && "text-muted-foreground",
                !isActive && !isComplete && "text-muted-foreground/50"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={cn(
                  "mx-1 h-px w-4 sm:w-8",
                  idx < currentIdx ? "bg-muted-foreground/30" : "bg-border"
                )}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
