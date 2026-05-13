import { renderToStaticMarkup } from "react-dom/server";

import { BoosterSvg } from "./BoosterSvg";
import { BOOSTER_CLASS_NAMES } from "./BoosterSvg.classes";
import {
  ACTIVE_FILL_GRADIENT,
  BLOB_SHADOW_FLOOD,
  BORDER_GRADIENT,
  INACTIVE_BORDER,
  INACTIVE_FILL,
  MULTIPLIER,
  SVG_VIEW_H,
  SVG_VIEW_W,
  type BallColors,
} from "./constants";
import { getBoosterFontFamily, loadBoosterFontDataUrl } from "./font";

/**
 * SVG → Canvas pipeline
 * ---------------------
 * The exact flow the user specified:
 *
 *   renderToStaticMarkup(<BoosterSvg .../>)
 *     → SVG string (in memory)
 *     → with `<style>` (@font-face + class rules) injected
 *     → data URL (`data:image/svg+xml;charset=utf-8,…`)
 *     → `new Image(); img.src = dataUrl; await img.decode()`
 *     → `ctx.drawImage(img, 0, 0, pxW, pxH)` on an offscreen canvas
 *
 * The offscreen canvas is cached, keyed by everything that affects the
 * output (value, color, active, isPrefix, pxW, pxH). Hot path returns
 * a canvas synchronously; cold path returns a Promise.
 *
 * Why this works without breaking the live SVG side
 * -------------------------------------------------
 * - The CSS module gives us *hashed* class names. We export them from
 *   `BoosterSvg.tsx` as `BOOSTER_CLASS_NAMES` and inject CSS rules
 *   targeting those exact names into the serialized SVG, so the
 *   sandboxed rasterizer sees the same typography the live document
 *   sees.
 * - The font (`PP-plinko-new-ui`, ~1.8 KB woff2) is base64-embedded
 *   inside that same `<style>` block. SVG-in-img can't reach the
 *   parent document's `@font-face`.
 */

export type BoosterCanvasProps = {
  value: number;
  color: BallColors;
  active?: boolean;
  isPrefix?: boolean;
};

type ResolvedProps = Required<BoosterCanvasProps>;

function resolveProps(p: BoosterCanvasProps): ResolvedProps {
  return {
    value: p.value,
    color: p.color,
    active: p.active ?? true,
    isPrefix: p.isPrefix ?? false,
  };
}

/* ----------------------------- bitmap cache ----------------------------- */

const MAX_CACHE_SIZE = 128;
const cache = new Map<
  string,
  HTMLCanvasElement | Promise<HTMLCanvasElement>
>();
let hits = 0;
let misses = 0;
let pending = 0;

function cacheKey(p: ResolvedProps, pxW: number, pxH: number): string {
  return `${p.value}|${p.color}|${p.active ? "a" : "i"}|${p.isPrefix ? "p" : "s"}|${pxW}x${pxH}`;
}

export function getBoosterBitmap(
  props: BoosterCanvasProps,
  pixelWidth: number,
  pixelHeight: number,
): HTMLCanvasElement | Promise<HTMLCanvasElement> {
  const resolved = resolveProps(props);
  const key = cacheKey(resolved, pixelWidth, pixelHeight);

  const existing = cache.get(key);
  if (existing !== undefined) {
    hits += 1;
    // Bump to most-recently-used by re-inserting.
    cache.delete(key);
    cache.set(key, existing);
    return existing;
  }

  misses += 1;
  pending += 1;

  const promise = rasterize(resolved, pixelWidth, pixelHeight)
    .then((canvas) => {
      pending -= 1;
      cache.set(key, canvas);
      evictIfNeeded();
      return canvas;
    })
    .catch((err) => {
      pending -= 1;
      cache.delete(key);
      throw err;
    });

  cache.set(key, promise);
  evictIfNeeded();
  return promise;
}

function evictIfNeeded(): void {
  while (cache.size > MAX_CACHE_SIZE) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

export function getBoosterCacheStats(): {
  size: number;
  hits: number;
  misses: number;
  pending: number;
} {
  return { size: cache.size, hits, misses, pending };
}

export function clearBoosterCache(): void {
  cache.clear();
  hits = 0;
  misses = 0;
  pending = 0;
}

/* ----------------------------- rasterization ----------------------------- */

async function rasterize(
  props: ResolvedProps,
  pixelWidth: number,
  pixelHeight: number,
): Promise<HTMLCanvasElement> {
  const fontDataUrl = await loadBoosterFontDataUrl();
  const svgString = buildBoosterSvgString(
    props,
    pixelWidth,
    pixelHeight,
    fontDataUrl,
  );
  return rasterizeSvgString(svgString, pixelWidth, pixelHeight);
}

/**
 * Generic SVG-string → offscreen-canvas pipeline.
 *
 * Exported so the tutorial (and any other caller) can rasterize an
 * arbitrary SVG string with the same code path the booster pipeline
 * uses: `data:image/svg+xml` URL → `Image` → `await img.decode()` →
 * `drawImage` onto a fresh `HTMLCanvasElement`.
 */
export async function rasterizeSvgString(
  svgString: string,
  pixelWidth: number,
  pixelHeight: number,
): Promise<HTMLCanvasElement> {
  const dataUrl =
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgString);

  const img = new Image();
  img.decoding = "async";
  img.src = dataUrl;

  if (typeof img.decode === "function") {
    await img.decode();
  } else {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () =>
        reject(new Error("Failed to load SVG-as-image during rasterization"));
    });
  }

  const canvas = document.createElement("canvas");
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("2D rendering context unavailable");
  ctx.drawImage(img, 0, 0, pixelWidth, pixelHeight);
  return canvas;
}

/**
 * Build the SVG string the rasterizer feeds into the pipeline.
 *
 * `options.embedStyles` controls whether the inline `<style>` block
 * (the woff2 `@font-face` + the booster's CSS-module class rules) is
 * spliced into the result. The full pipeline always runs with it on;
 * the tutorial flips it off to demonstrate the "before" — what the
 * rasterizer sees if you don't bridge the SVG-in-img sandbox.
 *
 * `options.includeSizeAttrs` controls whether explicit width/height
 * attributes are added to the `<svg>` tag. The tutorial uses `false`
 * to show the raw `renderToStaticMarkup` output, then `true` to show
 * what the rasterizer actually consumes.
 */
export type BuildBoosterSvgOptions = {
  embedStyles?: boolean;
  includeSizeAttrs?: boolean;
};

/* ----------------------------- SVG string building ----------------------------- */

const FILL_CLASS = BOOSTER_CLASS_NAMES.value;
const SIGN_CLASS = BOOSTER_CLASS_NAMES.sign;
const SVG_CLASS = BOOSTER_CLASS_NAMES.svg;

/**
 * Composes the BoosterSvg element with deterministic ids, serializes it
 * to a string via `renderToStaticMarkup`, and injects the inline
 * `<style>` block (with embedded @font-face) plus explicit
 * width/height so the SVG rasterizer paints at the exact target
 * resolution.
 *
 * Pure — exported so callers can hand the same string to
 * `<img src>` or anywhere else if they want to.
 */
export function buildBoosterSvgString(
  props: BoosterCanvasProps,
  pixelWidth: number,
  pixelHeight: number,
  fontDataUrl: string,
  options: BuildBoosterSvgOptions = {},
): string {
  const embedStyles = options.embedStyles ?? true;
  const includeSizeAttrs = options.includeSizeAttrs ?? true;
  const resolved = resolveProps(props);
  const { value, color, active, isPrefix } = resolved;

  // Per-call deterministic id prefix. Within a single SVG ids must be
  // unique to each other; across SVGs they're isolated because each one
  // lives in its own `Image` rendering context.
  const idBase = `bk-${color}-${value}-${active ? "a" : "i"}-${isPrefix ? "p" : "s"}`;
  const ids = {
    fillGradId: `${idBase}-fg`,
    borderGradId: `${idBase}-bg`,
    fillClipId: `${idBase}-fc`,
    strokeMaskId: `${idBase}-sm`,
    blobFilterId: `${idBase}-blob`,
    bsFilterId: `${idBase}-bs`,
  };

  const label = isPrefix
    ? `${MULTIPLIER}${value}`
    : `${value}${MULTIPLIER}`;
  const fillStops = ACTIVE_FILL_GRADIENT[color].stops;
  const borderStops = BORDER_GRADIENT[color].stops;
  const blobFlood = active
    ? BLOB_SHADOW_FLOOD[color].active
    : BLOB_SHADOW_FLOOD[color].inactive;
  const fillPaint = active
    ? `url(#${ids.fillGradId})`
    : INACTIVE_FILL[color];
  const borderPaint = active
    ? `url(#${ids.borderGradId})`
    : INACTIVE_BORDER[color];

  const raw = renderToStaticMarkup(
    <BoosterSvg
      ids={ids}
      label={label}
      fillStops={fillStops}
      borderStops={borderStops}
      blobFlood={blobFlood}
      active={active}
      fillPaint={fillPaint}
      borderPaint={borderPaint}
      isPrefix={isPrefix}
    />,
  );

  // 1. Add explicit width / height to the <svg> tag so the rasterizer
  //    paints at the final resolution (otherwise the SVG falls back to
  //    its natural viewBox dimensions — 32×25 — and gets upscaled).
  // 2. Inject our `<style>` block (font + class rules) as the very
  //    first child of <svg>. Doing it inside `<defs>` works too, but
  //    placing it before <defs> keeps the regex simple and the result
  //    valid SVG.
  const fontFamily = getBoosterFontFamily();
  const styleBlock = embedStyles
    ? `<style>` +
      `@font-face{font-family:'${fontFamily}';font-style:normal;font-weight:normal;` +
      `src:url(${fontDataUrl}) format('woff2');}` +
      `.${SVG_CLASS}{shape-rendering:geometricPrecision;text-rendering:geometricPrecision;}` +
      `.${FILL_CLASS}{font-family:'${fontFamily}';stroke-linejoin:round;paint-order:stroke fill;dominant-baseline:middle;}` +
      `.${SIGN_CLASS}{font-family:'${fontFamily}';font-size:0.85em;}` +
      `</style>`
    : "";

  const sizeAttrs = includeSizeAttrs
    ? ` width="${pixelWidth}" height="${pixelHeight}"`
    : "";

  if (!styleBlock && !sizeAttrs) return raw;

  return raw.replace(
    /<svg([^>]*)>/,
    (_match, attrs: string) => `<svg${attrs}${sizeAttrs}>${styleBlock}`,
  );
}

/**
 * Default viewBox dimensions — exported for components that need to
 * derive the aspect ratio without depending on the constants module.
 */
export const BOOSTER_VIEWBOX = {
  width: SVG_VIEW_W,
  height: SVG_VIEW_H,
} as const;
export const BOOSTER_ASPECT_RATIO = SVG_VIEW_H / SVG_VIEW_W;
