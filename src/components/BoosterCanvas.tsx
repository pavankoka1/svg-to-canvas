import type { HTMLAttributes } from "react";
import { useEffect, useRef, useState } from "react";

import {
  BOOSTER_ASPECT_RATIO,
  getBoosterBitmap,
  type BoosterCanvasProps,
} from "../booster/svgToCanvas";

/**
 * BoosterCanvas
 * -------------
 * Mirrors the `<Booster>` prop API but renders the result to a single
 * `<canvas>` element instead of a live SVG subtree.
 *
 * Internally, on mount and on prop change, it asks the rasterizer for
 * a bitmap matching `(value, color, active, isPrefix, pixelWidth,
 * pixelHeight)`. On a warm cache hit the bitmap is returned
 * synchronously and we paint inside the same frame — no flicker. On a
 * cold miss we await the rasterization Promise and paint as soon as
 * it resolves; an unmount or prop-change before resolution is handled
 * via a token-based cancellation flag.
 */

export interface BoosterCanvasComponentProps
  // `HTMLAttributes` has a legacy `color` prop that collides with our
  // `BallColors`-typed `color`; omit it so the union resolves cleanly.
  extends Omit<HTMLAttributes<HTMLCanvasElement>, "color">,
    BoosterCanvasProps {
  /** Rendered CSS width in pixels. Height is derived from the aspect ratio. */
  width: number;
  /** Override device pixel ratio. Defaults to `window.devicePixelRatio`. */
  dpr?: number;
}

export function BoosterCanvas({
  value,
  color,
  active = true,
  isPrefix = false,
  width,
  dpr,
  className,
  style,
  ...rest
}: BoosterCanvasComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Track loading state so the grid view can show a placeholder; uses
  // a single-render flip so we don't churn the component on warm hits.
  const [ready, setReady] = useState<boolean>(false);

  // Stable callback runs on every prop change. We don't depend on `ready`
  // — the effect itself toggles it.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ratio = dpr ?? window.devicePixelRatio ?? 1;
    const cssWidth = width;
    const cssHeight = Math.round(cssWidth * BOOSTER_ASPECT_RATIO);
    const pxW = Math.max(1, Math.round(cssWidth * ratio));
    const pxH = Math.max(1, Math.round(cssHeight * ratio));

    canvas.width = pxW;
    canvas.height = pxH;
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let cancelled = false;
    const paint = (bitmap: HTMLCanvasElement) => {
      if (cancelled || !canvasRef.current) return;
      // The bitmap was rasterized at pxW × pxH so this draw is 1:1.
      ctx.clearRect(0, 0, pxW, pxH);
      ctx.drawImage(bitmap, 0, 0, pxW, pxH);
      setReady(true);
    };

    const result = getBoosterBitmap(
      { value, color, active, isPrefix },
      pxW,
      pxH,
    );

    if (result instanceof Promise) {
      // Cold path — keep current state until the bitmap is ready.
      result.then(paint).catch((err) => {
        if (!cancelled) {
          console.error("[BoosterCanvas] rasterization failed", err);
        }
      });
    } else {
      // Warm path — paint synchronously on the same frame.
      paint(result);
    }

    return () => {
      cancelled = true;
    };
  }, [value, color, active, isPrefix, width, dpr]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        display: "block",
        opacity: ready ? 1 : 0,
        transition: "opacity 90ms ease-out",
        ...style,
      }}
      data-pp-booster-canvas=""
      data-pp-booster-value={String(value)}
      {...rest}
    />
  );
}
