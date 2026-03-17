import type { PipelineStep, SessionData, SceneDocument } from "./types";

export interface PipelineState {
  step: PipelineStep;
  session: SessionData | null;
  scene: SceneDocument | null;
  analyzeError: string | null;
}

export const INITIAL_STATE: PipelineState = {
  step: "upload",
  session: null,
  scene: null,
  analyzeError: null,
};

export type PipelineAction =
  | { type: "UPLOAD_COMPLETE"; session: SessionData }
  | { type: "ANALYZE_START" }
  | { type: "ANALYZE_COMPLETE"; scene: SceneDocument }
  | { type: "ANALYZE_ERROR"; error: string }
  | { type: "RESET" };

export function pipelineReducer(
  state: PipelineState,
  action: PipelineAction
): PipelineState {
  switch (action.type) {
    case "UPLOAD_COMPLETE":
      return {
        ...state,
        step: "analyze",
        session: action.session,
        analyzeError: null,
      };
    case "ANALYZE_START":
      return { ...state, analyzeError: null };
    case "ANALYZE_COMPLETE":
      return {
        ...state,
        step: "navigate",
        scene: action.scene,
      };
    case "ANALYZE_ERROR":
      return { ...state, analyzeError: action.error };
    case "RESET":
      return INITIAL_STATE;
    default:
      return state;
  }
}
