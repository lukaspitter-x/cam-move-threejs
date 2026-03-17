# Cam Move 3D

Generate new camera angles of any photograph using AI.

Upload a photo, and Gemini analyzes it into a 3D wireframe scene with labeled bounding boxes. Navigate the scene with an interactive Three.js viewer, pick a new camera angle, and generate a realistic image from that viewpoint.

## How it works

1. **Upload** a photograph
2. **Analyze** — Gemini Vision extracts a 3D scene layout (objects, positions, sizes, camera)
3. **Navigate** — explore the wireframe scene in an interactive 3D viewport (orbit, pan, zoom, WASD)
4. **Generate** — pick a camera position and Gemini generates a new image from that viewpoint

The generation prompt is assembled automatically from the scene analysis, wireframe screenshot, and camera parameters. Both the original image and the wireframe are sent as reference images.

## Tech stack

- **Next.js 16** (App Router, React 19)
- **Three.js** for 3D wireframe rendering
- **Google Gemini** for scene analysis and image generation
- **Tailwind CSS 4** + **shadcn/ui** for the interface
- **TypeScript**, **Vitest** for tests

## Getting started

### Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/)
- A [Google AI Studio](https://aistudio.google.com/) API key with access to Gemini 2.0

### Setup

```bash
git clone https://github.com/lukaspitter-x/cam-move-threejs.git
cd cam-move-threejs
pnpm install
```

Create a `.env.local` file:

```
GEMINI_API_KEY=your_api_key_here
```

### Run

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Other commands

```bash
pnpm build        # Production build
pnpm test         # Run tests
pnpm typecheck    # Type check
pnpm lint         # Lint
pnpm audit:all    # All of the above
```

## Viewport controls

| Key / Input  | Action        |
| ------------ | ------------- |
| Left-drag    | Orbit         |
| Right-drag   | Pan           |
| Scroll       | Zoom          |
| WASD         | Move          |
| Q / E        | Down / Up     |
| Shift        | Move faster   |
| Space        | Capture camera|
| R            | Reset camera  |
| L            | Toggle labels |
| G            | Toggle grid   |
| H            | Toggle help   |

## License

MIT
