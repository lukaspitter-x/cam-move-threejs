"use client";

import { useMemo, useCallback, useState, type RefObject } from "react";
import { Copy, Download, RefreshCw, Sparkles, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SceneDocument, SessionData, TargetCamera } from "@/lib/types";
import { buildGenerationPayload } from "@/lib/prompt-builder";
import type { NavigateCaptureHandle } from "@/components/steps/navigate-step";

interface GeneratePanelProps {
  session: SessionData;
  scene: SceneDocument;
  captureRef: RefObject<NavigateCaptureHandle | null>;
  liveCamera?: TargetCamera | null;
}

interface GenerationEntry {
  imageUrl: string;
  filename: string;
  camera: TargetCamera;
  wireframeDataUrl: string;
}

export function GeneratePanel({
  session,
  scene,
  captureRef,
  liveCamera,
}: GeneratePanelProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generations, setGenerations] = useState<GenerationEntry[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [lastCamera, setLastCamera] = useState<TargetCamera | null>(null);

  // Build payload from live camera (real-time), last captured camera, or source camera
  const displayCamera = liveCamera ?? lastCamera ?? scene.sourceCamera as TargetCamera | undefined;
  const payload = useMemo(() => {
    if (!displayCamera) return null;
    return buildGenerationPayload(session, scene, displayCamera);
  }, [session, scene, displayCamera]);

  const handleGenerate = useCallback(async () => {
    const camera = captureRef.current?.captureCamera();
    if (!camera) return;
    const wireframeDataUrl = captureRef.current?.captureScreenshot() ?? "";
    setLastCamera(camera);
    setGenerating(true);
    setError(null);

    const genPayload = buildGenerationPayload(session, scene, camera);

    try {
      // Save export artifacts
      await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.sessionId,
          camera,
          prompt: genPayload.prompt,
          payload: genPayload,
          wireframeDataUrl,
        }),
      });

      // Generate image
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.sessionId,
          prompt: genPayload.prompt,
          wireframeDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Generation failed");
        setGenerating(false);
        return;
      }

      const entry: GenerationEntry = {
        imageUrl: data.imageUrl,
        filename: data.filename,
        camera,
        wireframeDataUrl,
      };
      setGenerations((prev) => {
        const next = [...prev, entry];
        setCurrentIndex(next.length - 1);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setGenerating(false);
    }
  }, [captureRef, session, scene]);

  const currentGen = generations[currentIndex] ?? null;

  const copyPrompt = useCallback(() => {
    if (payload) navigator.clipboard.writeText(payload.prompt);
  }, [payload]);

  const handleDownload = useCallback(() => {
    if (!currentGen) return;
    const a = document.createElement("a");
    a.href = currentGen.imageUrl;
    a.download = currentGen.filename;
    a.click();
  }, [currentGen]);

  return (
    <div className="flex w-80 flex-col gap-3 border-l p-4 overflow-y-auto">
      {payload && (
        <>
          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm">Scene Summary</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-xs text-muted-foreground">{payload.sceneSummary}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-sm">Camera</CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-xs text-muted-foreground">{payload.cameraSummary}</p>
              {displayCamera && (
                <div className="mt-2 space-y-1 font-mono text-xs text-muted-foreground">
                  <p>FOV: {displayCamera.fov}&deg;</p>
                  {displayCamera.focalLengthMm && (
                    <p>Focal: ~{displayCamera.focalLengthMm}mm</p>
                  )}
                  <p>
                    Pos: [{displayCamera.position.map((v) => v.toFixed(2)).join(", ")}]
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Generate button */}
      <Button className="gap-2" onClick={handleGenerate} disabled={generating}>
        {generating ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Generating with Gemini...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            Generate Image
          </>
        )}
      </Button>

      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}

      {/* Generation result with history navigation */}
      {currentGen && (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentGen.imageUrl}
            alt="Generated"
            className="w-full rounded border object-contain"
          />

          {/* History navigation */}
          {generations.length > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => i - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {currentIndex + 1}/{generations.length}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={currentIndex === generations.length - 1}
                onClick={() => setCurrentIndex((i) => i + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button size="sm" className="gap-1.5" onClick={handleDownload}>
              <Download className="h-3.5 w-3.5" />
              Download Image
            </Button>
          </div>
        </div>
      )}

      {/* Collapsible prompt */}
      {payload && (
        <Card>
          <CardHeader
            className="flex cursor-pointer flex-row items-center justify-between p-4 pb-2"
            onClick={() => setPromptExpanded((v) => !v)}
          >
            <CardTitle className="text-sm">Prompt</CardTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={(e) => {
                  e.stopPropagation();
                  copyPrompt();
                }}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
              {promptExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </div>
          </CardHeader>
          {promptExpanded && (
            <CardContent className="p-4 pt-0">
              <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">
                {payload.prompt}
              </pre>
            </CardContent>
          )}
        </Card>
      )}
    </div>
  );
}
