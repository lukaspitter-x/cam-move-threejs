"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { SessionData } from "@/lib/types";
import type { PipelineAction } from "@/lib/pipeline-reducer";

interface AnalyzeStepProps {
  session: SessionData;
  onComplete: (action: PipelineAction) => void;
  error: string | null;
}

export function AnalyzeStep({ session, onComplete, error }: AnalyzeStepProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(error);
  const started = useRef(false);

  const analyze = async () => {
    setAnalyzing(true);
    setLocalError(null);
    onComplete({ type: "ANALYZE_START" });

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.sessionId }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Analysis failed");
      }

      const scene = await res.json();
      onComplete({ type: "ANALYZE_COMPLETE", scene });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed";
      setLocalError(msg);
      onComplete({ type: "ANALYZE_ERROR", error: msg });
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      analyze();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card className="w-full max-w-lg">
      <CardContent className="flex flex-col items-center gap-4 p-8">
        {analyzing && !localError && (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <div className="text-center">
              <p className="text-sm font-medium">Analyzing scene with AI...</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Identifying objects and estimating 3D layout
              </p>
            </div>
          </>
        )}

        {localError && (
          <>
            <AlertCircle className="h-8 w-8 text-destructive" />
            <div className="text-center">
              <p className="text-sm font-medium text-destructive">
                Analysis failed
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{localError}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={analyze}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
