"use client";

import { useReducer, useRef, useState, useCallback } from "react";
import { StepIndicator } from "@/components/step-indicator";
import {
  INITIAL_STATE,
  pipelineReducer,
  type PipelineAction,
} from "@/lib/pipeline-reducer";
import { UploadStep } from "@/components/steps/upload-step";
import { AnalyzeStep } from "@/components/steps/analyze-step";
import { NavigateStep, type NavigateCaptureHandle } from "@/components/steps/navigate-step";
import { GeneratePanel } from "@/components/steps/export-panel";
import type { TargetCamera } from "@/lib/types";

export function Pipeline() {
  const [state, dispatch] = useReducer(pipelineReducer, INITIAL_STATE);
  const captureRef = useRef<NavigateCaptureHandle>(null);
  const [liveCamera, setLiveCamera] = useState<TargetCamera | null>(null);

  const send = (action: PipelineAction) => dispatch(action);
  const handleCameraChange = useCallback((camera: TargetCamera) => setLiveCamera(camera), []);

  const isSetupMode = state.step === "upload" || state.step === "analyze";

  return (
    <div className="flex flex-1 flex-col">
      <StepIndicator currentStep={state.step} />
      {isSetupMode ? (
        <div className="flex flex-1 flex-col items-center justify-center p-4">
          {state.step === "upload" && <UploadStep onComplete={send} />}
          {state.step === "analyze" && state.session && (
            <AnalyzeStep
              session={state.session}
              onComplete={send}
              error={state.analyzeError}
            />
          )}
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          {state.session && state.scene && (
            <>
              <NavigateStep
                ref={captureRef}
                session={state.session}
                scene={state.scene}
                onCameraChange={handleCameraChange}
              />
              <GeneratePanel
                session={state.session}
                scene={state.scene}
                captureRef={captureRef}
                liveCamera={liveCamera}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
