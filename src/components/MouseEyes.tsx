import { useCallback, useEffect, useRef, useState } from "react";

/**
 * MouseEyes — a single, detailed iris pinned to the top-right.
 *
 * What makes it interesting
 * -------------------------
 *  • Two-canvas composition: the bottom canvas paints the iris (a
 *    radial gold gradient with 18 rotating spokes plus a fine grit
 *    pattern); the top canvas paints the pupil, specular highlight,
 *    and the eyelids. Splitting them means the iris repaints at a
 *    slow tick (50 ms) while the pupil tracks the cursor on every
 *    rAF — saves work without sacrificing smoothness.
 *  • Idle blinks every 4–7 seconds with a soft easing curve.
 *  • Hover dilates the pupil with a spring; the iris also gets a
 *    1-frame "interest" ring as the curiosity tell.
 *  • Click triggers a quick wink (full eyelid close, snap open) and
 *    surfaces a rotating witty message that auto-dismisses.
 *  • The whole widget is canvas-drawn — the page is a tutorial about
 *    replacing SVG with canvas, so its own decoration eats its own
 *    dog food.
 *
 * No animation libraries. Just rAF, lerp, and a small state machine.
 */

const WITTY_MESSAGES = [
  "Pixels notice everything. Especially you.",
  "Eight DOM nodes saved. Watching for more.",
  "Same SVG, one node. No excuses.",
  "If a bitmap blits in a forest and no one's around — still 60fps.",
  "Compose once. Cache forever. Blit cheaply.",
  "renderToStaticMarkup is also watching. Just so you know.",
];

const SIZE = 84; // CSS px

type BlinkPhase = "open" | "closing" | "shut" | "opening";

export function MouseEyes() {
  const irisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pupil tracking — eased toward target each frame.
  const pupilRef = useRef({ x: 0, y: 0 });
  const targetRef = useRef({ x: 0, y: 0 });

  // Interaction state — drive blinks, dilation, wink.
  const hoverRef = useRef(false);
  const dilateRef = useRef(0); // 0 → 1, dilation %
  const blinkRef = useRef<{ phase: BlinkPhase; t: number; duration: number }>({
    phase: "open",
    t: 0,
    duration: 0,
  });
  // Set on the first rAF tick — initializing with `performance.now()`
  // during render breaks React's purity rule.
  const nextBlinkAtRef = useRef<number>(0);
  const irisRotationRef = useRef(0);

  // Imperative blink trigger. Plain function — no `useCallback`
  // because it doesn't depend on any prop/state and stable identity
  // doesn't matter (it's called from inside effects + click handler,
  // both of which capture it via closure).
  const triggerBlink = (closeMs: number) => {
    blinkRef.current = { phase: "closing", t: 0, duration: closeMs };
  };

  // Message bubble.
  const [message, setMessage] = useState<string | null>(null);
  const messageIndexRef = useRef(0);
  const messageTimerRef = useRef<number | null>(null);

  /* ----------------------------- mouse → target ----------------------------- */

  const handleMouseMove = useCallback((e: MouseEvent) => {
    // Translate cursor to a normalized direction relative to the
    // widget's center. We use the viewport (not the widget rect) so
    // a moving widget doesn't change behavior; viewport coords are
    // good enough for a top-right anchored eye.
    const w = window.innerWidth;
    const h = window.innerHeight;
    const nx = (e.clientX / w - 0.85) * 2; // bias toward top-right
    const ny = (e.clientY / h - 0.15) * 2;
    const len = Math.hypot(nx, ny) || 1;
    // Cap the pupil travel at 7px; longer distances still affect
    // direction but not magnitude.
    const m = Math.min(1, len) / len;
    targetRef.current = { x: nx * m * 7, y: ny * m * 7 };
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [handleMouseMove]);

  /* ----------------------------- iris (slow tick) ----------------------------- */

  useEffect(() => {
    const canvas = irisCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    canvas.style.width = `${SIZE}px`;
    canvas.style.height = `${SIZE}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const irisR = 28;

    let rafId = 0;
    let lastPaint = 0;

    const paint = () => {
      // Iris geometry only changes via slow rotation; repainting at
      // ~30 Hz is plenty and saves the heavier work on hot frames.
      ctx.clearRect(0, 0, SIZE, SIZE);

      // Outer bezel — soft radial vignette that grounds the eye.
      const vignette = ctx.createRadialGradient(cx, cy, irisR * 0.4, cx, cy, SIZE / 1.6);
      vignette.addColorStop(0, "rgba(253, 208, 29, 0.06)");
      vignette.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = vignette;
      ctx.beginPath();
      ctx.arc(cx, cy, SIZE / 2, 0, Math.PI * 2);
      ctx.fill();

      // Iris base — bright gold center transitioning to a deep brown
      // outer limbal ring. The center is intentionally the brightest
      // band so the pure-black pupil that sits on top of it pops
      // (the previous gradient was dark in the middle and the pupil
      // got swallowed by the iris).
      const irisGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, irisR);
      irisGrad.addColorStop(0, "#ffec96"); // hot center
      irisGrad.addColorStop(0.45, "#fdd01d"); // gold mid
      irisGrad.addColorStop(0.85, "#8a5a10"); // brown band
      irisGrad.addColorStop(1, "#2a1700"); // limbal edge
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Radial spokes — 18 thin, alternating opacities, rotating slowly.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(irisRotationRef.current);
      const spokes = 18;
      for (let i = 0; i < spokes; i++) {
        ctx.rotate((Math.PI * 2) / spokes);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(irisR - 2, 0);
        ctx.strokeStyle =
          i % 2 === 0 ? "rgba(20, 14, 0, 0.55)" : "rgba(255, 222, 130, 0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      // Inner darker ring (limbal ring) — gives the iris depth.
      ctx.beginPath();
      ctx.arc(cx, cy, irisR + 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Sclera (eyeball "white") — visible just at the edges of the iris.
      ctx.beginPath();
      ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(231, 231, 238, 0.05)";
      ctx.lineWidth = 14;
      ctx.stroke();

      // Bezel ring — solid outer border with accent kiss.
      ctx.beginPath();
      ctx.arc(cx, cy, SIZE / 2 - 1, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(253, 208, 29, 0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const tick = (t: number) => {
      // Iris rotation: full revolution every ~25 seconds.
      irisRotationRef.current += 0.0025;
      // Limit repaints — iris is slow; 32 ms ≈ 30 Hz.
      if (t - lastPaint >= 32) {
        paint();
        lastPaint = t;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  /* ----------------------------- pupil + lids (fast tick) ----------------------------- */

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    canvas.style.width = `${SIZE}px`;
    canvas.style.height = `${SIZE}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const irisR = 28;
    const basePupilR = 7;
    const maxPupilR = 11;

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    // Eased curve for blink phases — 0..1 → 0..1, fast at start.
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    const easeInCubic = (t: number) => t * t * t;

    let rafId = 0;
    let lastT = performance.now();

    const tick = (t: number) => {
      const dt = Math.min(48, t - lastT);
      lastT = t;

      // Ease pupil toward cursor target.
      pupilRef.current.x = lerp(pupilRef.current.x, targetRef.current.x, 0.18);
      pupilRef.current.y = lerp(pupilRef.current.y, targetRef.current.y, 0.18);

      // Ease dilation toward hover target.
      const dilTarget = hoverRef.current ? 1 : 0;
      dilateRef.current = lerp(dilateRef.current, dilTarget, 0.15);

      // First tick — seed the next-blink stamp now that we have a
      // `t` from rAF (we can't call `performance.now()` during render).
      if (nextBlinkAtRef.current === 0) {
        nextBlinkAtRef.current = t + 3000 + Math.random() * 2000;
      }

      // Trigger an idle blink if we're due and currently open.
      if (
        blinkRef.current.phase === "open" &&
        t >= nextBlinkAtRef.current
      ) {
        triggerBlink(160);
        nextBlinkAtRef.current = t + 4000 + Math.random() * 3000;
      }

      // Step the blink state machine.
      const blink = blinkRef.current;
      let lidProgress = 0; // 0 fully open, 1 fully closed
      if (blink.phase !== "open") {
        blink.t += dt;
        if (blink.phase === "closing") {
          lidProgress = easeInCubic(Math.min(1, blink.t / blink.duration));
          if (blink.t >= blink.duration) {
            blink.phase = "shut";
            blink.t = 0;
            blink.duration = 70;
          }
        } else if (blink.phase === "shut") {
          lidProgress = 1;
          if (blink.t >= blink.duration) {
            blink.phase = "opening";
            blink.t = 0;
            blink.duration = 130;
          }
        } else if (blink.phase === "opening") {
          lidProgress = 1 - easeOutCubic(Math.min(1, blink.t / blink.duration));
          if (blink.t >= blink.duration) {
            blink.phase = "open";
            blink.t = 0;
            blink.duration = 0;
            lidProgress = 0;
          }
        }
      }

      ctx.clearRect(0, 0, SIZE, SIZE);

      // Pupil.
      const dilation = dilateRef.current;
      const pupilR = lerp(basePupilR, maxPupilR, dilation * 0.55);
      const dx = clamp(pupilRef.current.x, irisR - pupilR - 2);
      const dy = clamp(pupilRef.current.y, irisR - pupilR - 2);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
      ctx.clip();

      // Hard pupil — pure black, crisp edge. No soft halo, the
      // bright iris already provides plenty of contrast.
      ctx.fillStyle = "#020202";
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // Thin warm-gold ring at the pupil edge — separates the pupil
      // from the iris with a single high-contrast line.
      ctx.strokeStyle = "rgba(255, 230, 130, 0.7)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, pupilR + 0.4, 0, Math.PI * 2);
      ctx.stroke();

      // Specular highlight — bright crescent, top-left of pupil.
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.beginPath();
      ctx.arc(
        cx + dx - pupilR * 0.4,
        cy + dy - pupilR * 0.5,
        2.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Secondary tiny highlight, bottom-right — adds depth.
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(
        cx + dx + pupilR * 0.32,
        cy + dy + pupilR * 0.32,
        1,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.restore();

      // Interest ring on hover — subtle expanding pulse.
      if (dilation > 0.05) {
        ctx.beginPath();
        ctx.arc(cx, cy, irisR + 2 + dilation * 4, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(253, 208, 29, ${0.25 * dilation})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Eyelids — top & bottom rectangles that meet at the middle as
      // lidProgress → 1. Filled with the page bg so it looks like
      // skin closing over the eye; bordered with a subtle accent line
      // where they meet.
      if (lidProgress > 0.001) {
        const lidH = (SIZE / 2) * lidProgress;
        ctx.fillStyle = "#0a0a12";
        // Top lid.
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(SIZE, 0);
        ctx.lineTo(SIZE, lidH);
        ctx.quadraticCurveTo(SIZE / 2, lidH + 4, 0, lidH);
        ctx.closePath();
        ctx.fill();
        // Bottom lid.
        ctx.beginPath();
        ctx.moveTo(0, SIZE);
        ctx.lineTo(SIZE, SIZE);
        ctx.lineTo(SIZE, SIZE - lidH);
        ctx.quadraticCurveTo(SIZE / 2, SIZE - lidH - 4, 0, SIZE - lidH);
        ctx.closePath();
        ctx.fill();

        // Lash line — thin gold accent at the edge of each lid.
        ctx.strokeStyle = `rgba(253, 208, 29, ${0.4 + lidProgress * 0.4})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, lidH);
        ctx.quadraticCurveTo(SIZE / 2, lidH + 4, SIZE, lidH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, SIZE - lidH);
        ctx.quadraticCurveTo(SIZE / 2, SIZE - lidH - 4, SIZE, SIZE - lidH);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  /* ----------------------------- interactions ----------------------------- */

  const handleEnter = useCallback(() => {
    hoverRef.current = true;
  }, []);
  const handleLeave = useCallback(() => {
    hoverRef.current = false;
  }, []);

  const handleClick = useCallback(() => {
    // Snappier wink than the idle blink.
    triggerBlink(110);
    // Push the next idle blink out so it doesn't fire on top of this.
    nextBlinkAtRef.current = performance.now() + 3500;
    // Rotate through messages.
    const next =
      WITTY_MESSAGES[messageIndexRef.current % WITTY_MESSAGES.length];
    messageIndexRef.current += 1;
    setMessage(next);
    if (messageTimerRef.current !== null) {
      window.clearTimeout(messageTimerRef.current);
    }
    messageTimerRef.current = window.setTimeout(() => {
      setMessage(null);
      messageTimerRef.current = null;
    }, 3400);
  }, []);

  useEffect(
    () => () => {
      if (messageTimerRef.current !== null) {
        window.clearTimeout(messageTimerRef.current);
      }
    },
    [],
  );

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onFocus={handleEnter}
        onBlur={handleLeave}
        aria-label="Reveal a message"
        className="mouse-eyes"
      >
        <span className="mouse-eyes-stack">
          <canvas ref={irisCanvasRef} width={SIZE} height={SIZE} />
          <canvas ref={overlayCanvasRef} width={SIZE} height={SIZE} />
        </span>
      </button>

      {message ? (
        <div className="mouse-eyes-bubble" role="status">
          <span className="mouse-eyes-bubble-arrow" aria-hidden="true" />
          <p>{message}</p>
        </div>
      ) : null}
    </>
  );
}

function clamp(v: number, m: number) {
  return Math.max(-m, Math.min(m, v));
}
