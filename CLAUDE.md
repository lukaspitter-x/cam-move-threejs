# CLAUDE.md

## Project overview

Cam Move 3D — a Next.js app that lets users upload a photo, analyze it into a 3D wireframe scene using Gemini, navigate the scene interactively in Three.js, and generate new images from different camera angles.

## Commands

```bash
pnpm dev          # Dev server at localhost:3000
pnpm build        # Production build
pnpm test         # Run tests (vitest)
pnpm typecheck    # Type check (tsc --noEmit)
pnpm lint         # ESLint
pnpm audit:all    # lint + typecheck + test
```

## Architecture

```
src/
  app/              # Next.js App Router
    api/            # Server-side API routes (upload, analyze, generate, export, sessions)
    page.tsx        # Entry point → Header + Pipeline
  components/
    pipeline.tsx    # Main state orchestrator (useReducer)
    steps/          # Step components: upload, analyze, navigate, export
    viewport/       # Three.js canvas, controls, FOV slider
    ui/             # shadcn/ui primitives
  lib/
    gemini.ts       # Gemini API client (scene analysis + image generation)
    prompt-builder.ts  # Assembles generation prompts from scene data
    types.ts        # Shared type definitions
    pipeline-reducer.ts  # State management
    viewer/
      scene-renderer.ts    # Three.js scene, wireframe boxes, labels
      camera-controller.ts # Orbit + keyboard camera controls
```

## Key patterns

- Pipeline state is managed via `useReducer` in `pipeline.tsx` — see `pipeline-reducer.ts`
- The 3D viewer is in `SceneRenderer` (Three.js) + `CameraController` (input handling)
- Labels are HTML overlays projected from 3D positions; `drawLabelsToCanvas()` composites them into screenshots
- API routes handle file I/O; sessions are stored in `sessions/` (gitignored)
- Gemini API key is read from `GEMINI_API_KEY` env var (server-side only)

## Conventions

- pnpm as package manager
- TypeScript strict mode
- Path alias: `@/` → `src/`
- Tests use vitest, co-located as `*.test.ts`
- shadcn/ui (new-york style) for UI components
- Tailwind CSS 4 for styling

## Environment

- `.env.local` must have `GEMINI_API_KEY`
- `sessions/` directory is created at runtime, gitignored
