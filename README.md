# Floorplan Studio (BYOK)

Client-side architectural room renderer and **Pin-to-Revise** studio. Upload any floorplan (PDF, PNG, or JPG), drop camera viewpoints with directional FOV cones, set a global house style board, and iterate on photorealistic room renders using **your own Gemini API key**.

- **Zero backend / \$0 hosting / \$0 shared token cost:** Calls Google's Gemini API directly from the user's browser (`generativelanguage.googleapis.com`).
- **Dual-Mode Compatible:**
  - **GitHub Pages / Cloudflare Pages:** Users paste their own Gemini API key once (stored only in browser `localStorage`) and get permanent `IndexedDB` project auto-save.
  - **Google AI Studio:** Automatically detects `window.aistudio` and surfaces AI Studio's 1-click **Select API Key** picker.

## Features

1. **Any Floorplan Input:** Drop any PDF (rendered client-side via `pdf.js` with multi-page switcher) or PNG/JPG floorplan.
2. **Camera Pin + FOV Cone:** Click to place room cameras, drag to reposition, drag the arrow tip to aim, and adjust lens FOV & room crop radius.
3. **2-Pass Spatial Grounding:**
   - **Pass 1 (Gemini Vision):** Reads the annotated floorplan crop + camera cone into a structured `RoomSpec` (dimensions, left/center/right walls, openings, spatial constraints).
   - **Pass 2 (Gemini Image Gen):** Renders a photorealistic 16:9 eye-level interior grounded on the floorplan crop, `RoomSpec`, house style board, and swatches.
4. **Global House Style Board + Locked Room Elements:** Define house-wide flooring, walls, trim, cabinetry, lighting, and swatches once; lock approved room details so revisions never drift.
5. **Pin-to-Revise & A/B Compare:** Click directly on any render to drop numbered pins + optional material swatches, generate surgical `v2`/`vN` edits, and compare any `vA ↔ vB` with a smooth split slider.
6. **Draft vs. Pro Quality Toggle:** Explore layouts cheaply with `gemini-2.5-flash-image` and render finals with `gemini-3-pro-image-preview` (both editable in Settings).
7. **Persistence & Sharing:** Auto-saves in browser `IndexedDB` + 1-click `.floorplan-studio.json` Export/Import for backups or sharing with a partner/architect.

## Local Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
