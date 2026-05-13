# SVG → Canvas

A live, step-by-step tutorial for converting any React SVG component
into a cached canvas bitmap.

> Render thousands of React SVG components without melting the DOM.
> One DOM node per instance, pixel-identical to the SVG, no
> dependencies.

The site doubles as the implementation: the tutorial steps walk
through the recipe with copy-ready snippets and live examples that
run the actual code on the page.

## What you'll learn

1. Why inline SVG at scale gets expensive — the DOM-node cost is real
   and measurable.
2. How to serialize any React SVG component to a string with
   `ReactDOMServer.renderToStaticMarkup`.
3. The single most important step — bridging the **SVG-in-img
   sandbox** so the rasterized result looks like the live one (inline
   `@font-face` + CSS rules).
4. The three-line rasterization pipeline:
   `data:image/svg+xml` URL → `new Image()` → `await img.decode()` →
   `drawImage`.
5. How to cache the resulting bitmaps so the second render is a
   pointer lookup.
6. How to wrap the whole thing in a thin React component that mirrors
   the source SVG's prop API.
7. When **not** to use this — animations, per-part interactivity,
   accessibility constraints, small N.

## The worked example

The badge in the hero is a multiplier chip from a production game. It
was chosen deliberately because it stresses every pitfall in the
recipe:

- Two `<linearGradient>`s (color-dependent paints).
- Two `<filter>`s (blob shadow + ring shadow with `feFlood` /
  `feComposite` / `feMerge`).
- A `<clipPath>` and a `<mask>` (interior fill vs ring border).
- Custom webfont (`PP-plinko-new-ui`) for the digits.
- CSS-module class names that target SVG text presentation properties.

If the recipe works for this, it works for your icons, charts,
illustrations, and data viz.

## Implementation map

| File | Role |
| --- | --- |
| `src/booster/Booster.tsx` | The worked-example wrapper — resolves color → paints, mints per-instance SVG ids. Ported from the production component. |
| `src/booster/BoosterSvg.tsx` | The actual SVG (gradients, filters, clip path, mask). Ported verbatim. |
| `src/booster/BoosterSvg.classes.ts` | Exported resolved CSS-module class names — used by the inline `<style>` block injection so the rasterizer can target the same hashed names the live document does. |
| `src/booster/Booster.module.css` | The component's CSS module. Same rules as production. |
| `src/booster/constants.ts` | Gradient stops, paints, shadow floods, geometry constants. |
| `src/booster/font.ts` | Lazy-loads the woff2 once at boot, caches it as a base64 `data:font/woff2;…` URL. |
| `src/booster/svgToCanvas.tsx` | The core pipeline: `buildBoosterSvgString` (with inline `<style>` injection), `rasterizeSvgString` (generic — works for any SVG string), `getBoosterBitmap` (cache layer). |
| `src/components/BoosterCanvas.tsx` | Thin canvas-rendering component, same prop surface as `<Booster>`. DPR-aware, cancel-on-unmount on cold paths. |
| `src/components/Tutorial.tsx` | The seven-step in-page tutorial with live demos for each step. |
| `src/components/CodeBlock.tsx` | Minimal copy-button code block (no syntax highlighting deps). |
| `src/components/MouseEyes.tsx` | The top-right canvas-drawn pupils that track the cursor. The page eats its own dog food — it's drawn to canvas too. |
| `src/hooks/useLiveStats.ts` | FPS + DOM-node counters that update at 60 Hz without re-rendering React. |
| `src/App.tsx` | The page layout — hero, controls, tutorial, stress test. |

## The recipe — in five lines

```ts
// 1. Serialize the React SVG component to a string.
const svg = renderToStaticMarkup(<YourSvg {...props} />);

// 2. Inject a <style> block carrying any fonts (base64 @font-face)
//    and CSS rules the SVG depends on, plus explicit width/height
//    on the <svg> tag.
const augmented = svg.replace(
  /<svg([^>]*)>/,
  (_, a) => `<svg${a} width="${pxW}" height="${pxH}">${styleBlock}`,
);

// 3. Turn it into a data URL.
const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(augmented);

// 4. Load through an Image and blit onto a canvas.
const img = new Image();
img.src = url;
await img.decode();
canvas.getContext("2d")!.drawImage(img, 0, 0, pxW, pxH);

// 5. Cache by (props, pxW, pxH). Return the canvas synchronously on warm hits.
```

That's it. No deps, no workers (until you want them), no
OffscreenCanvas (until you need it). Just `react-dom/server` plus
three platform primitives.

## Demo features

- **Hero side-by-side** — the live SVG component on the left, the
  canvas version on the right, both driven by the same shared props.
  Toggle multiplier / color / active / prefix and both sides update
  in lockstep.
- **Tutorial** — seven numbered steps with explanations, copy-ready
  snippets, and live demos for each. Step 5 lets you step through the
  pipeline one stage at a time.
- **Stress test** — render up to 5,000 instances with either renderer.
  Watch FPS, page DOM-node count, and bitmap-cache size in real time.
- **Mouse eyes** — a top-right canvas widget whose pupils track the
  cursor. Pure canvas, no SVG, dependency-free.

## What you'll see in the stress test

| Scenario | Canvas | SVG |
| --- | --- | --- |
| 1,000 instances · DOM nodes added | ~1,000 | ~8,000+ |
| 5,000 instances · DOM nodes added | ~5,000 | ~40,000+ |
| FPS while scrolling | steady 60 | drops noticeably above ~2k |
| First paint (cold cache) | one rasterization per unique key, then thousands of blits | full SVG pipeline per instance |
| First paint (warm cache) | thousands of blits | full SVG pipeline per instance |

## Run

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually <http://localhost:5173>).

```bash
npm run build      # type-check + production build
npm run lint       # eslint
npm run preview    # preview the production bundle
```

## Production checklist

Before deploying, fill in:

- `index.html` → `<link rel="canonical" href="…">` (your deploy URL)
- `public/robots.txt` → `Sitemap: …` (your deploy URL)
- `public/sitemap.xml` → `<loc>…</loc>` (your deploy URL)
- `public/og-image.svg` → re-export as PNG if you want maximum
  social-preview compatibility (Twitter/X and LinkedIn render PNG
  more reliably than SVG OG images)

## SEO

The page already ships everything a single-page tutorial site needs:

- A real `<title>` and `<meta name="description">` that match the
  content.
- Open Graph + Twitter Card meta tags with a 1200×630 OG image.
- JSON-LD structured data — `TechArticle` + a 7-step `HowTo` schema
  so Google can render the page as a step-by-step result.
- `robots.txt`, `sitemap.xml`, canonical link, `<noscript>` fallback.
- Mobile viewport, theme-color, format-detection.

Google's crawler executes JS, so the live-rendered tutorial content is
visible to it. The only crawlers that still struggle with SPAs are
**social-media preview servers** (Twitter/X, LinkedIn) — those rely on
the static `<meta>` tags, which we've covered. So **no Next.js / SSR
rewrite is needed** for this site.

If you want belt-and-braces SSG (content in the initial HTML, faster
LCP, every crawler happy), the lightweight path is `vite-prerender-plugin`
or `react-snap` as a postbuild step. Full Next.js or Astro migration is
overkill for a one-page tutorial.

## Tech

- Vite + React 19 + TypeScript
- Tailwind CSS v4 (via `@tailwindcss/vite`)
- `react-dom/server` for `renderToStaticMarkup`
- No animation lib, no canvas lib, no font loader, no dependencies for
  the pipeline itself — straight platform.

## When not to use this

The rasterization trick has real limits — the tutorial walks through
them at the end. Quick version:

- **Live animations inside the SVG** — once it's a bitmap, it's frozen.
- **Per-part interactivity** — canvas is one node; you can't hover a
  specific `<tspan>` or click a path.
- **Accessibility** — expose any meaningful text via `aria-label` on
  the canvas, or render a visually-hidden parallel text node.
- **Small N** — below ~50 instances the live SVG is fine and probably
  cheaper than running a rasterization. Profile first.
- **External assets inside the SVG** — `<image href="…">` and CSS
  `url()` references don't resolve in the SVG-in-img sandbox. Embed
  inline or composite separately.
