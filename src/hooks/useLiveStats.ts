import { useEffect, useRef } from "react";

/**
 * useLiveStats
 * ------------
 * Drives two on-screen numbers — DOM-node count and live FPS — without
 * ever calling `setState`. Both are written straight to the bound DOM
 * elements through refs, so the stats panel can update at 60 Hz without
 * inducing a single React re-render (which would itself skew FPS).
 *
 * Returns refs to attach to:
 *   - `fpsRef`     → `<span>` that should show the latest FPS reading
 *   - `domRef`     → `<span>` that should show the current `document` node count
 */
export function useLiveStats() {
  const fpsRef = useRef<HTMLSpanElement | null>(null);
  const domRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let frames = 0;
    let lastFpsStamp = performance.now();
    let lastDomStamp = performance.now();

    const tick = () => {
      frames += 1;
      const now = performance.now();

      // FPS sample every ~500 ms — fast enough to be informative, slow
      // enough that the displayed number is readable.
      if (now - lastFpsStamp >= 500) {
        const fps = (frames * 1000) / (now - lastFpsStamp);
        if (fpsRef.current) {
          fpsRef.current.textContent = fps.toFixed(0);
        }
        frames = 0;
        lastFpsStamp = now;
      }

      // DOM count is a synchronous query — sample once per second so it
      // doesn't itself dominate the frame budget.
      if (now - lastDomStamp >= 1000) {
        if (domRef.current) {
          const count = document.getElementsByTagName("*").length;
          domRef.current.textContent = count.toLocaleString();
        }
        lastDomStamp = now;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return { fpsRef, domRef };
}
