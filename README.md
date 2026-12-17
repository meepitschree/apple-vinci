# Take an apple home (for Vinci!)

explore (and explode!) a low poly apple :)

**Live demo:** https://meepitschree.github.io/apple-vinci/

![slicing, exploding and selecting pieces of the apple](docs/demo.gif)

## How to run

Runs on Node 20.19+ or 22.12+ (Vite 8)

```bash
# setup
npm install

# main
npm run dev      # local dev server
npm run build    # type-check + production build
npm run test     # unit tests (Vitest)

# extras
npm run lint     # ESLint
npm run format   # Prettier
```

## How to use

- **Tools**
  - **Look around:** drag to spin, scroll to zoom, or click an axis on the gizmo (bottom left) to snap the view
  - **Slice (S):** pick horizontal or vertical, hover the apple to aim, click to cut (up to 5)
  - **Select (V):** click a cut piece to see what’s in it, its size, volume and triangles (when exploded, it picks single parts)
- **View options:** different looks!
  - **Explode (E):** pulls all the core parts of the apple model apart (4 wedges, core, 5 seeds, stem, leaf) so you can see inside
  - **Color (C):** pick a preset apple variant, or use + for any custom color
  - **Texture (T):** adjust streaks, flecks, blush gradient
  - **Smooth / flat (F):** switch between smooth shading and flat (low-poly shading)
- **Undo / redo:** ⌘Z / ⇧⌘Z (Ctrl+Z / Ctrl+Y), or click any version in the history panel
- **Info (i)** in the corner lists every shortcut

## Assets/Dependencies

| Package              | Why                                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `three`              | the 3D engine: meshes, materials, lights, shaders                                                                                                     |
| `@react-three/fiber` | writes the three.js scene as React components, plus the render loop (`useFrame`) and click/hover on 3D objects                                        |
| `@react-three/drei`  | ready-made R3F helpers: GLB loading, orbit controls, the axis gizmo, HTML labels in 3D                                                                |
| `zustand`            | one small store for the apple’s state + history; components subscribe to just what they need, and the render loop reads it without re-rendering React |
| `react`, `react-dom` | the UI around the canvas (toolbars, history panel)                                                                                                    |
| `lucide-react`       | icon library                                                                                                                                          |

Dev tools: Vite (dev server + build), TypeScript, Vitest (unit tests), ESLint + Prettier (linting and formatting).

**AI usage (Opus 5.5):** I paired with Claude on this!

- **Claude:** scaffolding, most of the code from my direction (hierarchy, slicing, UI, shader), debugging, unit tests and browser checks
- **Me:** prompted, code adjustments, modeled the apple in Blender, design and UX, reviewed + tested changes

## Some choices and trade-offs

- **Choice: using GLTF export**\
  I modeled the apple in Blender with specific naming to reference in code

  | Object                 | Material(s)                         |
  | ---------------------- | ----------------------------------- |
  | `Apple` (empty, root)  | none                                |
  | `Wedge_1` to `Wedge_4` | `Skin` (outside), `Flesh` (on cuts) |
  | `Core`                 | `Core`                              |
  | `Seed_1` to `Seed_5`   | `Seed`                              |
  | `Stem`                 | `Stem`                              |
  | `Leaf`                 | `Leaf`                              |
  - **Why this?** I wanted the apple to look a certain way, and this import pattern is familiar to me
  - **Trade-off:** needed to model, less flexibility in code (constrained to defined naming/model contract)

- **Choice: real cuts that split the geometry (not clipping planes)**
  - **Why this?** I wanted to see all the pieces, and clipping planes fell apart after one cut
  - **Trade-off:** way more code to write and test than clipping planes (most of my tests are here)
- **Choice: horizontal/vertical slicing by hover and click**
  - **Why this?** quicker to aim (I tried a click to aim first, but it felt too slow), and dragging still spins the apple (no need to switch modes to look around)
  - **Trade-off:** harder to plan cuts
- **Choice: block super thin cuts, snap almost-parallel ones**
  - **Why this?** really thin slices sometimes looked glitchy/flickered due to z-fighting (the cut faces on each side were so close together that the GPU couldn’t tell which one was in front)
  - **Trade-off:** no more thin apple slices
- **Choice: all the apple’s state is in one object**
  - **Why this?** undo/redo/jumping back to versions come for cheap as snapshots
  - **Trade-off:** history is simple, but every change saves a copy of the whole state (fine because this is tiny, but it wouldn’t scale to a big scene)
- **Choice: skin texture as a shader instead of an image**
  - **Why this?** no UVs to unwrap, and the pattern lines up across every cut
  - **Trade-off:** no texture files or UVs to manage, but it hooks into three.js shader internals that could break when three.js updates
- **Choice: icon-only toolbars with hover labels and shortcuts**
  - **Why this?** keeps the screen clean :)
  - **Trade-off:** tools are harder to discover (I added the info (i) panel)

## What’s incomplete / next steps

- **History is session-only:** doesn’t persist - resets on reload
  - **Next:** save the state to the URL or local storage, so you can share a pre-sliced apple
- **Only horizontal and vertical cuts:** the slicing code should be able to handle any angle, but XY was more intuitive
  - **Next:** angled cuts
- **Pieces can’t be moved on their own**
  - **Next:** be able to move/transform individual pieces
- **`AppleModel` is a chunky file**
  - **Next:** split it into smaller hooks so each part is easier to read/test
- **Piece details only show through select**
  - **Next:** an object/layer viewer to list pieces
- **3d model: slices overlap core and seeds instead of nesting**
  - **Next:** cut the core out of the wedges in Blender (boolean difference)
- **Test on touch devices**
- **Nits:**
  - I think the select overlay opacity is a bit too low (hard to see)
  - adjust gizmo placement

<img src="docs/apple_explodes.png" width="600" alt="The apple exploded into its parts" />
