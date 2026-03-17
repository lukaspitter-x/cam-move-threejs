import type { SceneDocument, TargetCamera, GenerationPayload, SessionData } from "./types";

export function buildSceneSummary(scene: SceneDocument): string {
  const labels = scene.objects.map((o) => o.label).join(", ");
  const roomPart = scene.roomType ? `A ${scene.roomType}` : "A room";
  return `${roomPart} containing ${scene.objects.length} objects: ${labels}.`;
}

export function buildCameraSummary(
  scene: SceneDocument,
  camera: TargetCamera
): string {
  const [cx, cy, cz] = camera.position;
  const parts: string[] = [];

  parts.push(
    `Camera at position (${cx.toFixed(1)}, ${cy.toFixed(1)}, ${cz.toFixed(1)})`
  );

  if (camera.fov) {
    parts.push(`FOV ${camera.fov}°`);
  }
  if (camera.focalLengthMm) {
    parts.push(`~${camera.focalLengthMm}mm equivalent`);
  }

  if (camera.lookDirection) {
    const [lx, ly, lz] = camera.lookDirection;
    parts.push(
      `looking toward (${lx.toFixed(2)}, ${ly.toFixed(2)}, ${lz.toFixed(2)})`
    );
  }

  if (scene.sourceCamera) {
    const [sx, sy, sz] = scene.sourceCamera.position;
    const dx = cx - sx;
    const dy = cy - sy;
    const dz = cz - sz;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    parts.push(
      `moved ${dist.toFixed(1)} units from original camera position`
    );
  }

  return parts.join(", ") + ".";
}

export function buildImage1Content(scene: SceneDocument): string {
  if (scene.promptData?.image1Content) {
    return scene.promptData.image1Content;
  }
  // Fallback: derive from structured data
  return buildSceneSummary(scene);
}

export function buildImage2Content(
  scene: SceneDocument,
  camera: TargetCamera
): string {
  const labels = scene.objects.map((o) => o.label).join(", ");
  const [cx, cy, cz] = camera.position;

  const dirParts: string[] = [];
  if (camera.lookDirection) {
    const [lx, , lz] = camera.lookDirection;
    if (lz < -0.5) dirParts.push("looking into the scene");
    else if (lz > 0.5) dirParts.push("looking back toward the entrance");
    if (lx > 0.3) dirParts.push("angled to the right");
    else if (lx < -0.3) dirParts.push("angled to the left");
  }
  const dirStr = dirParts.length > 0 ? dirParts.join(", ") : "facing the scene";

  return `IMAGE2 shows a sparse 3D wireframe proxy of the same scene. Major labeled elements include ${labels}. The proxy indicates a target camera position at (${cx.toFixed(1)}, ${cy.toFixed(1)}, ${cz.toFixed(1)}), ${dirStr}.`;
}

export function buildKeyElements(scene: SceneDocument): string {
  if (scene.promptData?.keyElements && scene.promptData.keyElements.length > 0) {
    return scene.promptData.keyElements
      .map((el) => `- ${el} must remain consistent in identity, placement, scale, and appearance.`)
      .join("\n");
  }
  // Fallback: derive from object labels
  return scene.objects
    .map((o) => `- ${o.label} must remain consistent in identity, placement, scale, and appearance.`)
    .join("\n");
}

export function buildTargetCameraChange(
  scene: SceneDocument,
  camera: TargetCamera
): string {
  const parts: string[] = [];

  if (scene.sourceCamera) {
    const [sx, sy, sz] = scene.sourceCamera.position;
    const [cx, cy, cz] = camera.position;
    const dx = cx - sx;
    const dy = cy - sy;
    const dz = cz - sz;

    const dirWords: string[] = [];
    if (Math.abs(dx) > 0.5) dirWords.push(dx > 0 ? "to the right" : "to the left");
    if (Math.abs(dy) > 0.5) dirWords.push(dy > 0 ? "upward" : "downward");
    if (Math.abs(dz) > 0.5) dirWords.push(dz > 0 ? "backward (toward camera)" : "forward (into the scene)");

    if (dirWords.length > 0) {
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      parts.push(`Move the camera ${dirWords.join(" and ")} by approximately ${dist.toFixed(1)} meters from the original viewpoint`);
    } else {
      parts.push("The camera remains near the original viewpoint");
    }
  } else {
    parts.push(`Place the camera at position (${camera.position.map((v) => v.toFixed(1)).join(", ")})`);
  }

  if (camera.fov && camera.fov !== 60) {
    if (camera.fov < 40) parts.push("The lens should feel telephoto/zoomed in");
    else if (camera.fov > 80) parts.push("The lens should feel wide-angle");
    else parts.push(`The lens/view angle should feel natural (~${camera.fov}° FOV)`);
  }

  return parts.join(". ") + ".";
}

const NANO_BANANA_TEMPLATE = `PURPOSE:
Create a realistic new view of the same scene shown in IMAGE1, using IMAGE2 as the spatial guide for the target viewpoint.

YOU ARE GIVEN:
- IMAGE1: the original image. IMAGE1 is the primary source of truth for scene identity, visible content, materials, colors, lighting, atmosphere, and realism.
- IMAGE2: the wireframe proxy. IMAGE2 is the primary source of truth for the new camera position, viewing direction, framing, and approximate spatial arrangement of the major elements.

IMAGE1_CONTENT:
{IMAGE1_CONTENT}

IMAGE2_CONTENT:
{IMAGE2_CONTENT}

KEY_ELEMENTS_TO_PRESERVE:
{KEY_ELEMENTS_TO_PRESERVE}

TARGET_CAMERA_CHANGE:
{TARGET_CAMERA_CHANGE}

EDIT:
Generate the same scene from the new viewpoint implied by IMAGE2.

HOW:
- Preserve the identity and continuity of the scene from IMAGE1.
- Follow the viewpoint and framing guidance from IMAGE2.
- Keep major elements consistent in appearance, scale, and spatial relationship.
- Reveal only plausible newly visible areas.
- Infer unseen content conservatively and realistically.
- Keep the final image photographic and visually consistent with IMAGE1.
- Use IMAGE2 only as a structural guide.

AVOID:
- Do not redesign, stylize, or reinterpret the scene.
- Do not add unsupported important elements.
- Do not remove important existing elements unless hidden by the new viewpoint.
- Do not copy the wireframe or diagram look of IMAGE2. The output must contain NO visible wireframes, grid lines, outlines, bounding boxes, or any other 3D-proxy artifacts. IMAGE2 is a reference only — none of its visual style should leak into the result.
- Do not introduce broken geometry, duplicate elements, or inconsistent scale.
- Do not over-invent newly revealed regions.
- Do not change the established lighting, mood, or realism of IMAGE1.`;

export function buildNanaBananaPrompt(
  scene: SceneDocument,
  camera: TargetCamera
): string {
  return NANO_BANANA_TEMPLATE
    .replace("{IMAGE1_CONTENT}", buildImage1Content(scene))
    .replace("{IMAGE2_CONTENT}", buildImage2Content(scene, camera))
    .replace("{KEY_ELEMENTS_TO_PRESERVE}", buildKeyElements(scene))
    .replace("{TARGET_CAMERA_CHANGE}", buildTargetCameraChange(scene, camera));
}

export function buildGenerationPayload(
  session: SessionData,
  scene: SceneDocument,
  camera: TargetCamera
): GenerationPayload {
  const sceneSummary = buildSceneSummary(scene);
  const cameraSummary = buildCameraSummary(scene, camera);
  const prompt = buildNanaBananaPrompt(scene, camera);

  return {
    imageAssetId: session.sessionId,
    scene,
    targetCamera: camera,
    sceneSummary,
    cameraSummary,
    prompt,
  };
}
