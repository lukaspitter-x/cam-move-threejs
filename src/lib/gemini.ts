import { GoogleGenerativeAI, SchemaType, type Schema } from "@google/generative-ai";
import { GoogleGenAI } from "@google/genai";
import type { SceneDocument, SceneObject } from "./types";

const SCENE_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    id: { type: SchemaType.STRING },
    imageAssetId: { type: SchemaType.STRING },
    roomType: { type: SchemaType.STRING },
    objects: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          label: { type: SchemaType.STRING },
          type: { type: SchemaType.STRING },
          position: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.NUMBER },
          },
          rotation: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.NUMBER },
          },
          size: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.NUMBER },
          },
        },
        required: ["id", "label", "type", "position", "rotation", "size"],
      },
    },
    sourceCamera: {
      type: SchemaType.OBJECT,
      properties: {
        position: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.NUMBER },
        },
        rotation: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.NUMBER },
        },
        fov: { type: SchemaType.NUMBER },
      },
      required: ["position", "rotation", "fov"],
    },
    promptData: {
      type: SchemaType.OBJECT,
      properties: {
        image1Content: { type: SchemaType.STRING },
        keyElements: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING },
        },
      },
      required: ["image1Content", "keyElements"],
    },
  },
  required: ["id", "imageAssetId", "objects", "promptData"],
};

const PROMPT = `Analyze this image and create a sparse 3D wireframe box layout of the scene, plus descriptive metadata for image generation prompting.

3D Layout Rules:
- Output 5-15 objects as axis-aligned bounding boxes
- Each object needs: id (slug), label (human-readable), type (furniture/appliance/structure/fixture/decor/person), position [x,y,z], rotation [rx,ry,rz] in radians, size [width,height,depth]
- Use a right-handed coordinate system: +X right, +Y up, +Z toward camera
- Place floor at Y=0. Objects sit ON the floor (position.y = height/2)
- Scale: 1 unit = ~1 meter
- Estimate the source camera position (where the photo was taken from)
- Set imageAssetId to "original"
- Set id to a unique slug based on the scene content
- Include roomType (e.g. "kitchen", "bedroom", "living room", "office")
- Focus on major furniture, architectural features, and any people visible in the scene. Skip small items
- Ensure objects don't overlap significantly

Prompt Data Rules (promptData field):
- image1Content: Write a dense 2-3 sentence description of what is visible in the image. Include: environment type, visible major elements, lighting quality and direction, mood/atmosphere, notable materials and surfaces. Be specific and factual, not poetic.
- keyElements: List 3-8 key elements that must be preserved if the scene is re-rendered from a different camera angle. Each entry should name the element and note its defining visual characteristics (e.g. "Dark granite kitchen counter with undermount sink along the left wall"). Focus on the most prominent and identity-defining elements.`;

export interface AnalysisResult {
  scene: SceneDocument;
  rawResponse: string;
  prompt: string;
}

export async function analyzeScene(
  imageBuffer: Buffer,
  mimeType: string,
  imageAssetId: string
): Promise<AnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-3.1-pro-preview",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: SCENE_SCHEMA,
    },
  });

  const imagePart = {
    inlineData: {
      data: imageBuffer.toString("base64"),
      mimeType,
    },
  };

  const result = await model.generateContent([PROMPT, imagePart]);
  const text = result.response.text();

  let parsed: SceneDocument;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Fallback: try to extract JSON from markdown code fences
    const match = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (match) {
      parsed = JSON.parse(match[1].trim());
    } else {
      throw new Error("Failed to parse Gemini response as JSON");
    }
  }

  // Ensure imageAssetId is set
  parsed.imageAssetId = imageAssetId;

  // Validate
  if (!Array.isArray(parsed.objects) || parsed.objects.length === 0) {
    throw new Error("Gemini returned no objects");
  }
  if (parsed.objects.length > 30) {
    parsed.objects = parsed.objects.slice(0, 15);
  }

  // Validate each object
  parsed.objects = parsed.objects.filter((obj: SceneObject) => {
    return (
      obj.id &&
      obj.label &&
      Array.isArray(obj.position) && obj.position.length === 3 &&
      Array.isArray(obj.rotation) && obj.rotation.length === 3 &&
      Array.isArray(obj.size) && obj.size.length === 3 &&
      obj.size.every((s: number) => s > 0 && s < 100)
    );
  });

  if (parsed.objects.length === 0) {
    throw new Error("No valid objects after validation");
  }

  return { scene: parsed, rawResponse: text, prompt: PROMPT };
}

export interface GeneratedImage {
  imageData: Buffer;
  mimeType: string;
}

const SUPPORTED_ASPECT_RATIOS = [
  "1:1", "1:4", "1:8", "2:3", "3:2", "3:4",
  "4:1", "4:3", "4:5", "5:4", "8:1", "9:16", "16:9", "21:9",
] as const;

function pickAspectRatio(width: number, height: number): string {
  const actual = width / height;
  let best = "16:9";
  let bestDiff = Infinity;
  for (const ratio of SUPPORTED_ASPECT_RATIOS) {
    const [w, h] = ratio.split(":").map(Number);
    const diff = Math.abs(w / h - actual);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = ratio;
    }
  }
  return best;
}

export async function generateImage(
  prompt: string,
  originalImage: { data: string; mimeType: string },
  wireframeImage: { data: string; mimeType: string },
  imageDimensions?: { width: number; height: number }
): Promise<GeneratedImage> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const ai = new GoogleGenAI({ apiKey });

  const aspectRatio = imageDimensions
    ? pickAspectRatio(imageDimensions.width, imageDimensions.height)
    : "16:9";

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-image-preview",
    contents: [
      { role: "user", parts: [
        { text: prompt },
        { inlineData: originalImage },
        { inlineData: wireframeImage },
      ]},
    ],
    config: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: {
        aspectRatio,
        imageSize: "2K",
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts;
  if (!parts) throw new Error("No response parts from Gemini");

  for (const part of parts) {
    if (part.inlineData?.mimeType?.startsWith("image/")) {
      return {
        imageData: Buffer.from(part.inlineData.data!, "base64"),
        mimeType: part.inlineData.mimeType,
      };
    }
  }

  throw new Error("Gemini response did not contain an image");
}
