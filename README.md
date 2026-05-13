# booster-canvas

Render the production `<Booster>` component to a single `<canvas>` so it
can be placed in many spots on the page without each instance dragging
~8 DOM nodes along with it. The same React component is the source of
truth on both sides — for the canvas path it is serialized in memory
once, rasterized once per `(value, color, active, isPrefix, size)`, and
blitted ever after.

> The component is the texture. `renderToStaticMarkup` is the printer.

## Why

A single live booster SVG is `<svg> + <defs> + linearGradient ×2 +
<filter> ×2 + <clipPath> + <mask> + <g> + <text> + <tspan> + <rect> ×3`
— easily 8+ DOM nodes once you count tspans. Eight is fine; eight ×
1,000 is not. When you want a grid, a list, or a reel of boosters on
screen at once, the SVG renderer ends up doing per-node style
resolution, layout participation, and full filter compositing for
graphics that aren't even changing frame-to-frame.

Canvas sidesteps all of that. **One DOM node per booster**, the pixels
come from a cached offscreen canvas, and painting the 1,000th booster
is just a bitmap copy.

## Pipeline

```
src/booster/Booster.tsx                src/booster/BoosterSvg.tsx
        (ported verbatim from /games/pachinkoparadise)
                              │
                              │  same JSX
                              ▼
src/booster/svgToCanvas.ts
  buildBoosterSvgString(props, pxW, pxH, fontDataUrl):
    1. compose <BoosterSvg> with concrete ids / paints / stops
    2. ReactDOMServer.renderToStaticMarkup(<BoosterSvg ... />)
    3. splice width / height onto the <svg ...> tag
    4. inject <style>  @font-face (woff2 → base64)
                       .booster__value { font-family: ... }
                       .booster__sign  { font-family: ...; font-size: 0.85em }
                     </style>
        │
        ▼
  rasterize(svgString, pxW, pxH):
    5. "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgString)
    6. const img = new Image(); img.src = dataUrl; await img.decode()
    7. ctx.drawImage(img, 0, 0, pxW, pxH) onto an offscreen HTMLCanvasElement
    8. cache.set("value|color|active|prefix|pxW x pxH", canvas)
        │
        ▼
src/components/BoosterCanvas.tsx
  <canvas>
    useEffect:
      const src = getBoosterBitmap(...)
      if (src instanceof HTMLCanvasElement) ctx.drawImage(src)   // sync hit
      else src.then(bitmap => ctx.drawImage(bitmap))             // cold miss
        │
        ▼
  ── 1 DOM node per instance ──
```

The cache returns the canvas **synchronously** on warm hits and a
`Promise` on cold misses — so a grid that mounts thousands of cells at
once doesn't pay a microtask per cell after the first.

## Why the inline `<style>` block is necessary

When you load an SVG via `<img src="data:image/svg+xml,…">` it renders
in an isolated context. The parent document's stylesheet (including
its CSS modules) and `@font-face` rules are **invisible** to it. So for
the rasterized booster to look identical to the live one, the SVG has
to carry its own typography:

1. **Font** — `src/booster/font.ts` lazy-fetches the ~1.8 KB woff2 once
   at boot and caches it as a base64 `data:font/woff2;base64,…` URL.
2. **Class rules** — `BoosterSvg.tsx` uses a CSS module, so its
   `<text>` and `<tspan>` elements end up with hashed class names like
   `_booster__value_abc123`. We export those hashed names from the
   component module and the rasterizer's `<style>` block targets the
   exact same names, so the inline CSS lights up the same elements
   the document stylesheet would have.

## Files

| File | Role |
| --- | --- |
| `src/booster/constants.ts` | `BallColors` enum, gradient stops, paints, shadow floods, geometry constants. Ported verbatim from the game. |
| `src/booster/BoosterSvg.tsx` | The actual SVG component (gradients, filters, clip-path, mask, blob shadow, ring shadow). Ported verbatim. Also exports the resolved CSS-module class names. |
| `src/booster/Booster.tsx` | Wrapper that mints per-instance SVG ids and resolves color → paints. Ported verbatim. |
| `src/booster/Booster.module.css` | The component's CSS module. Same rules as production. |
| `src/booster/font.ts` | Lazy-loads `PLINKO-font-ui-26.woff2` and caches its base64 data URL. Idempotent. |
| `src/booster/svgToCanvas.ts` | `renderToStaticMarkup` + inline-style injection + data URL + `Image.decode()` + offscreen canvas. LRU-style cache up to 128 entries. |
| `src/components/BoosterCanvas.tsx` | The canvas component. Mirrors `<Booster>`'s prop API, one `<canvas>` per instance, DPR-aware, cancel-on-unmount on cold paths. |
| `src/hooks/useLiveStats.ts` | FPS + DOM-node counters that update at 60 Hz via refs + `textContent` — never re-renders React, so it can't skew the FPS reading. |
| `src/App.tsx` | The demo. |

## Demo

1. **Side-by-side hero** — the production `<Booster>` on the left,
   `<BoosterCanvas>` on the right, both driven by the same shared
   props.
2. **Controls** — multiplier (1× through 1000×), color (Blue / Green
   / Yellow / Pink), active vs inactive, label layout (prefix vs
   suffix). Every change drives both sides in lockstep.
3. **Stress test** — pick a count (25 → 5,000), a tile size (S / M /
   L), and toggle the renderer between **Canvas** and **SVG**. The
   grid permutes through values, colors, active states, and prefix
   orientations, so the cache actually gets exercised. Watch FPS,
   page DOM nodes, and cache size update live.

## What you'll see

| Scenario | Canvas | SVG |
| --- | --- | --- |
| 1,000 boosters · DOM nodes added | ~1,000 | ~8,000+ |
| 5,000 boosters · DOM nodes added | ~5,000 | ~40,000+ |
| FPS while scrolling | steady 60 | drops noticeably above ~2k tiles |
| First paint (cold cache) | one rasterization per unique key, then thousands of blits | full SVG pipeline per instance |
| First paint (warm cache) | thousands of blits | full SVG pipeline per instance |

## Run

```bash
npm install
npm run dev
```

Then open the URL Vite prints.

## Tech

- Vite + React 19 + TypeScript
- Tailwind CSS v4 (via `@tailwindcss/vite`)
- `react-dom/server` for `renderToStaticMarkup`
- No animation lib, no canvas lib, no font loader — straight platform.
