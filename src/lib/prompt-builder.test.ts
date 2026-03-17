import { describe, it, expect } from "vitest";
import {
  buildSceneSummary,
  buildCameraSummary,
  buildImage1Content,
  buildImage2Content,
  buildKeyElements,
  buildTargetCameraChange,
  buildNanaBananaPrompt,
  buildGenerationPayload,
} from "./prompt-builder";
import type { SceneDocument, TargetCamera, SessionData } from "./types";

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
    {
      id: "fridge",
      label: "Refrigerator",
      type: "appliance",
      position: [3, 1, 0],
      rotation: [0, 0, 0],
      size: [0.8, 2, 0.7],
    },
  ],
  sourceCamera: {
    position: [0, 1.6, 5],
    rotation: [0, 0, 0],
    fov: 60,
  },
  promptData: {
    image1Content:
      "A modern kitchen with warm overhead lighting. Visible elements include a dark granite counter along the left wall, a stainless steel refrigerator, and light wood cabinetry. The atmosphere is clean and well-lit with natural light from a window.",
    keyElements: [
      "Dark granite kitchen counter with undermount sink along the left wall",
      "Stainless steel French-door refrigerator",
      "Light oak upper cabinetry with glass-front doors",
    ],
  },
};

const mockSceneNoPromptData: SceneDocument = {
  ...mockScene,
  promptData: undefined,
};

const mockCamera: TargetCamera = {
  position: [2, 3, 5],
  rotation: [-0.3, 0.2, 0],
  lookDirection: [0, -0.3, -0.95],
  fov: 75,
  focalLengthMm: 25.5,
};

const mockSession: SessionData = {
  sessionId: "test-123",
  dimensions: { width: 1920, height: 1080 },
  originalFilename: "kitchen.jpg",
};

describe("buildSceneSummary", () => {
  it("includes room type and object labels", () => {
    const summary = buildSceneSummary(mockScene);
    expect(summary).toContain("kitchen");
    expect(summary).toContain("2 objects");
    expect(summary).toContain("Kitchen Counter");
    expect(summary).toContain("Refrigerator");
  });

  it("handles missing room type", () => {
    const scene = { ...mockScene, roomType: undefined };
    const summary = buildSceneSummary(scene);
    expect(summary).toContain("A room");
  });
});

describe("buildCameraSummary", () => {
  it("includes position and FOV", () => {
    const summary = buildCameraSummary(mockScene, mockCamera);
    expect(summary).toContain("2.0");
    expect(summary).toContain("75°");
    expect(summary).toContain("25.5mm");
  });

  it("includes distance from source camera", () => {
    const summary = buildCameraSummary(mockScene, mockCamera);
    expect(summary).toContain("moved");
    expect(summary).toContain("units from original");
  });
});

describe("buildImage1Content", () => {
  it("uses promptData when available", () => {
    const content = buildImage1Content(mockScene);
    expect(content).toContain("modern kitchen");
    expect(content).toContain("granite counter");
  });

  it("falls back to scene summary when promptData missing", () => {
    const content = buildImage1Content(mockSceneNoPromptData);
    expect(content).toContain("kitchen");
    expect(content).toContain("Kitchen Counter");
  });
});

describe("buildImage2Content", () => {
  it("describes wireframe proxy with labels and camera position", () => {
    const content = buildImage2Content(mockScene, mockCamera);
    expect(content).toContain("wireframe proxy");
    expect(content).toContain("Kitchen Counter");
    expect(content).toContain("Refrigerator");
    expect(content).toContain("2.0");
  });
});

describe("buildKeyElements", () => {
  it("uses promptData keyElements when available", () => {
    const elements = buildKeyElements(mockScene);
    expect(elements).toContain("Dark granite kitchen counter");
    expect(elements).toContain("French-door refrigerator");
    expect(elements).toContain("must remain consistent");
  });

  it("falls back to object labels when promptData missing", () => {
    const elements = buildKeyElements(mockSceneNoPromptData);
    expect(elements).toContain("Kitchen Counter");
    expect(elements).toContain("Refrigerator");
    expect(elements).toContain("must remain consistent");
  });
});

describe("buildTargetCameraChange", () => {
  it("describes camera movement relative to source", () => {
    const change = buildTargetCameraChange(mockScene, mockCamera);
    expect(change).toContain("right");
    expect(change).toContain("upward");
  });

  it("includes lens description for non-standard FOV", () => {
    const change = buildTargetCameraChange(mockScene, mockCamera);
    expect(change).toContain("75°");
  });
});

describe("buildNanaBananaPrompt", () => {
  it("contains all template sections", () => {
    const prompt = buildNanaBananaPrompt(mockScene, mockCamera);
    expect(prompt).toContain("PURPOSE:");
    expect(prompt).toContain("IMAGE1_CONTENT:");
    expect(prompt).toContain("IMAGE2_CONTENT:");
    expect(prompt).toContain("KEY_ELEMENTS_TO_PRESERVE:");
    expect(prompt).toContain("TARGET_CAMERA_CHANGE:");
    expect(prompt).toContain("EDIT:");
    expect(prompt).toContain("HOW:");
    expect(prompt).toContain("AVOID:");
  });

  it("fills all variable slots (no leftover placeholders)", () => {
    const prompt = buildNanaBananaPrompt(mockScene, mockCamera);
    expect(prompt).not.toContain("{IMAGE1_CONTENT}");
    expect(prompt).not.toContain("{IMAGE2_CONTENT}");
    expect(prompt).not.toContain("{KEY_ELEMENTS_TO_PRESERVE}");
    expect(prompt).not.toContain("{TARGET_CAMERA_CHANGE}");
  });

  it("works without promptData (fallback)", () => {
    const prompt = buildNanaBananaPrompt(mockSceneNoPromptData, mockCamera);
    expect(prompt).toContain("PURPOSE:");
    expect(prompt).not.toContain("{IMAGE1_CONTENT}");
    expect(prompt).toContain("Kitchen Counter");
  });
});

describe("buildGenerationPayload", () => {
  it("assembles complete payload with Nano Banana prompt", () => {
    const payload = buildGenerationPayload(mockSession, mockScene, mockCamera);
    expect(payload.imageAssetId).toBe("test-123");
    expect(payload.scene).toEqual(mockScene);
    expect(payload.targetCamera).toEqual(mockCamera);
    expect(payload.sceneSummary).toBeTruthy();
    expect(payload.cameraSummary).toBeTruthy();
    expect(payload.prompt).toContain("PURPOSE:");
    expect(payload.prompt).toContain("IMAGE1_CONTENT:");
  });
});
