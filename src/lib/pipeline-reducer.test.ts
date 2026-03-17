import { describe, it, expect } from "vitest";
import {
  pipelineReducer,
  INITIAL_STATE,
  type PipelineState,
  type PipelineAction,
} from "./pipeline-reducer";
import type { SceneDocument, SessionData } from "./types";

const mockSession: SessionData = {
  sessionId: "test-123",
  dimensions: { width: 1920, height: 1080 },
  originalFilename: "kitchen.jpg",
};

const mockScene: SceneDocument = {
  id: "kitchen-scene",
  imageAssetId: "test-123",
  roomType: "kitchen",
  objects: [
    {
      id: "counter",
      label: "Kitchen Counter",
      type: "furniture",
      position: [0, 0.5, 0],
      rotation: [0, 0, 0],
      size: [2, 1, 0.6],
    },
  ],
};

describe("pipelineReducer", () => {
  it("starts at upload step", () => {
    expect(INITIAL_STATE.step).toBe("upload");
    expect(INITIAL_STATE.session).toBeNull();
    expect(INITIAL_STATE.scene).toBeNull();
  });

  it("UPLOAD_COMPLETE transitions to analyze", () => {
    const action: PipelineAction = { type: "UPLOAD_COMPLETE", session: mockSession };
    const state = pipelineReducer(INITIAL_STATE, action);
    expect(state.step).toBe("analyze");
    expect(state.session).toEqual(mockSession);
  });

  it("ANALYZE_START clears error", () => {
    const prev: PipelineState = {
      ...INITIAL_STATE,
      step: "analyze",
      session: mockSession,
      analyzeError: "previous error",
    };
    const state = pipelineReducer(prev, { type: "ANALYZE_START" });
    expect(state.analyzeError).toBeNull();
  });

  it("ANALYZE_COMPLETE transitions to navigate", () => {
    const prev: PipelineState = {
      ...INITIAL_STATE,
      step: "analyze",
      session: mockSession,
    };
    const state = pipelineReducer(prev, {
      type: "ANALYZE_COMPLETE",
      scene: mockScene,
    });
    expect(state.step).toBe("navigate");
    expect(state.scene).toEqual(mockScene);
  });

  it("ANALYZE_ERROR sets error", () => {
    const prev: PipelineState = {
      ...INITIAL_STATE,
      step: "analyze",
      session: mockSession,
    };
    const state = pipelineReducer(prev, {
      type: "ANALYZE_ERROR",
      error: "API failure",
    });
    expect(state.analyzeError).toBe("API failure");
  });

  it("RESET returns to initial state", () => {
    const prev: PipelineState = {
      step: "navigate",
      session: mockSession,
      scene: mockScene,
      analyzeError: null,
    };
    const state = pipelineReducer(prev, { type: "RESET" });
    expect(state).toEqual(INITIAL_STATE);
  });
});
