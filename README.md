# pixl-grid — LED Wall Composer

Single-file web app to plan LED wall tile layouts, preview on a canvas, and export slices for Resolume (JSON/CSV) + PNG reference. Includes **Live Output** window to push fullscreen to a chosen display.

## Features
- Base canvas chessboard with resolution watermark (preview only)
- Multiple layers of LED tiles with per-layer:
  - origin X/Y
  - tile size (W/H)
  - grid (cols/rows)
  - visibility
- Labels `row.col`, thin borders, configurable **major** lines
- Cursor (animated) horizontal/vertical/both
- Snap to tile multiples + snap to base edges/center
- Pan (right button), zoom (Ctrl/Cmd + wheel), drag origin (left button)
- Export:
  - **Resolume JSON** (`resolume_slices.json`)
  - **CSV** (`resolume_slices.csv`)
  - **PNG** reference of the preview
- **Live Output** pop-out: borderless, auto fullscreen, display selection (where supported)

## Usage
Open `index.html` in a modern browser (Chrome/Edge/Firefox). No build steps, no dependencies.

## Deploy
- **GitHub Pages**: commit this folder to a repo and enable Pages (root).
- Or serve locally with any static server.

## License
MIT
