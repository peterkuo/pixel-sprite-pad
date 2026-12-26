# Pixel Art Pad

Live app: https://peterkuo.github.io/pixel-sprite-pad/ *(pending initial GitHub Pages publication)*

Public directory: https://peterkuo.github.io/webApps/

A calm, offline-first pixel art and sprite animation editor with multi-layer editing, palette lock, symmetry drawing, live frame preview, and crisp nearest-neighbor PNG / Sprite Sheet / animated GIF export. Zero ads, zero logins, zero uploads.

## Key Features (`v001 · Beta`)

- **Crisp drawing tools**: Pencil (with Bresenham stroke interpolation), Eraser, iterative Flood Fill, Eyedropper, Line, and Outline/Filled Rectangle.
- **Symmetry & guides**: Horizontal (`X`), Vertical (`Y`), and 4-Way (`X+Y`) mirror drawing with subtle guide lines, optional pixel grid, and onion skinning from the previous frame.
- **Palette & Palette Lock**: Four curated built-in palettes (MUJI Calm, Retro 16, Pocket 4, Ink Mono). Lock the palette to protect colors and clamp strokes to your chosen ramp. Unlock to add, remove, or update a swatch across all frames and layers.
- **Multi-layer workflow**: Up to 8 layers with visibility toggles, layer locking, opacity sliders, reordering, duplicating, merging down, inline rename (double-click), and Undo toast recovery on deletion.
- **Frame animation timeline**: Opens with a 4-frame, 3-layer animated **Sprout Slime** sample (`16×16`). Add, duplicate, reorder, or delete frames (up to 24), preview live at 1–24 FPS, and toggle checker/white/dark preview backgrounds. Respects `prefers-reduced-motion`.
- **Zero-dependency exports**:
  - Nearest-neighbor scaled **PNG** (1×–32×, transparent / paper white / dark slate, capped at safe memory dimensions for iOS Safari)
  - Horizontal **Sprite Sheet PNG**
  - Looping transparent **Animated GIF (GIF89a)** via a compact built-in LZW encoder
  - Full multi-layer **JSON project backup & import**
- **Bilingual UI (Beta)**: Full English and Traditional Chinese (`zh-TW`) editor interface with 18-language base shell, automatic RTL handling, and `tools/directory-names.json` localized directory names.
- **Local-first & Offline HTML**: Auto-saves to `localStorage` with schema validation and corrupt-data recovery. Press `Ctrl+S` / `⌘S` or open **Help (`?`)** to download a single self-contained offline HTML copy.

## Platforms & Install

Works on desktop and mobile browsers (mouse, touch, stylus).

- **iPhone / iPad (Safari)**: Tap **Share → Add to Home Screen → Add**.
- **Android (Chrome)**: Open **⋮ → Install** or **Add to Home screen**.

## Privacy & Analytics

All drawings, layers, palettes, and backups stay strictly on your device. No accounts, no uploads, no ads, and no third-party CDNs.

On the official GitHub Pages URL only (when online and visible in the foreground), the page sends a single anonymous page-view ping to `https://taione.goatcounter.com/count` with the fixed path `/pixel-sprite-pad/` and no URL parameters, canvas contents, or user input. Local previews, offline files, and installed updates never send analytics.

## Development

```sh
node tools/icons.mjs           # Generate app icons (180, 192, 512)
node tools/prepare-preview.mjs # Build offline.html and confirm release number
node --test tools/verify.mjs   # Run automated unit & compliance tests
node tools/preview.mjs         # Start local preview server (http://127.0.0.1:4173)
```

## License

[MIT License](./LICENSE) — © 2026 TaiOne.

I write under the pen name TaiOne, which sounds like Taiwan.
