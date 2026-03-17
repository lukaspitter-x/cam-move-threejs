export type PipelineStep = "upload" | "analyze" | "navigate";

export interface ImageDimensions {
  width: number;
  height: number;
}

export interface SessionData {
  sessionId: string;
  dimensions: ImageDimensions;
  originalFilename: string;
}

export interface SceneObject {
  id: string;
  label: string;
  type: string;
  position: [number, number, number];
  rotation: [number, number, number];
  size: [number, number, number];
}

export interface PromptData {
  image1Content: string;
  keyElements: string[];
}

export interface SceneDocument {
  id: string;
  imageAssetId: string;
  roomType?: string;
  objects: SceneObject[];
  sourceCamera?: {
    position: [number, number, number];
    rotation: [number, number, number];
    fov: number;
  };
  promptData?: PromptData;
}

export interface TargetCamera {
  position: [number, number, number];
  rotation: [number, number, number];
  lookDirection?: [number, number, number];
  fov: number;
  focalLengthMm?: number;
}

export interface GenerationPayload {
  imageAssetId: string;
  scene: SceneDocument;
  targetCamera: TargetCamera;
  sceneSummary: string;
  cameraSummary: string;
  prompt: string;
}
