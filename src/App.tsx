import { useEffect, useMemo, useRef, useState } from "react";

import { Booster } from "./booster/Booster";
import { BallColors } from "./booster/constants";
import {
  BOOSTER_ASPECT_RATIO,
  clearBoosterCache,
  getBoosterCacheStats,
} from "./booster/svgToCanvas";
import { loadBoosterFontDataUrl } from "./booster/font";
import { BoosterCanvas } from "./components/BoosterCanvas";
import { ConsoleSignature } from "./components/ConsoleSignature";
import { Logo } from "./components/Logo";
import { MouseEyes } from "./components/MouseEyes";
import { Tutorial } from "./components/Tutorial";
import { useLiveStats } from "./hooks/useLiveStats";

type Renderer = "svg" | "canvas";

const COLOR_CHOICES: { id: BallColors; label: string; swatch: string }[] = [
  { id: BallColors.Blue, label: "Blue", swatch: "#0a4180" },
  { id: BallColors.Green, label: "Green", swatch: "#117a2f" },
  { id: BallColors.Yellow, label: "Yellow", swatch: "#c98300" },
  { id: BallColors.Pink, label: "Pink", swatch: "#c10459" },
];

const MULTIPLIER_CHOICES = [1, 2, 3, 5, 10, 25, 100, 1000] as const;
const COUNT_CHOICES = [25, 100, 500, 1000, 2500, 5000] as const;
const SIZE_CHOICES = [
  { label: "S", value: 64 },
  { label: "M", value: 96 },
  { label: "L", value: 140 },
] as const;

function App() {
  // ---- Hero booster props (shared by SVG and Canvas) ----
  const [value, setValue] = useState<number>(2);
  const [color, setColor] = useState<BallColors>(BallColors.Blue);
  const [active, setActive] = useState<boolean>(true);
  const [isPrefix, setIsPrefix] = useState<boolean>(false);

  // Warm the font cache once at boot — every subsequent rasterization
  // resolves synchronously through the in-memory cache.
  useEffect(() => {
    void loadBoosterFontDataUrl();
  }, []);

  // ---- Stress test ----
  const [renderer, setRenderer] = useState<Renderer>("canvas");
  const [count, setCount] = useState<number>(1000);
  const [tileSize, setTileSize] = useState<number>(96);
  const [seed, setSeed] = useState<number>(0);

  // Generate a deterministic stream of (value, color, active, isPrefix)
  // for the grid so each cell exercises a different cache key.
  const tiles = useMemo(() => {
    const valuePool = MULTIPLIER_CHOICES;
    const colorPool = COLOR_CHOICES.map((c) => c.id);
    return Array.from({ length: count }, (_, i) => ({
      value: valuePool[(i + seed) % valuePool.length],
      color: colorPool[(i + seed) % colorPool.length],
      active: ((i + seed) % 7) !== 0,
      isPrefix: ((i + seed) % 5) === 0,
    }));
  }, [count, seed]);

  const { fpsRef, domRef } = useLiveStats();
  const cacheSizeRef = useRef<HTMLSpanElement | null>(null);
  const reseedCountRef = useRef<HTMLSpanElement | null>(null);

  // Light cache-size poll — driven by the same rAF the stats hook uses.
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (cacheSizeRef.current) {
        cacheSizeRef.current.textContent = String(
          getBoosterCacheStats().size,
        );
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleReseed = () => {
    setSeed((s) => s + 1);
    if (reseedCountRef.current) {
      reseedCountRef.current.textContent = String(
        Number(reseedCountRef.current.textContent ?? "0") + 1,
      );
    }
  };

  const handleClearCache = () => {
    clearBoosterCache();
    setSeed((s) => s + 1);
  };

  const heroSize = 320;

  return (
    <main className="min-h-screen w-full flex flex-col items-center px-6 pt-20 sm:pt-24 pb-12 sm:pb-16">
      <ConsoleSignature />
      <Logo />
      <MouseEyes />
      <div className="w-full max-w-5xl flex flex-col items-center text-center">
        <span className="chip">
          <span className="chip-dot" />
          A tutorial · React SVG → cached canvas bitmaps
        </span>

        <h1 className="mt-6 text-4xl sm:text-6xl font-semibold tracking-tight text-white leading-[1.05]">
          SVG{" "}
          <span className="text-[var(--color-gold)] inline-flex items-baseline gap-2">
            →
          </span>{" "}
          <span className="text-[var(--color-gold)]">Canvas</span>
        </h1>
        <p className="mt-3 text-base sm:text-lg text-[var(--color-fg)] max-w-2xl font-medium">
          Render thousands of React SVG components without melting the
          DOM.
        </p>

        <p className="mt-5 max-w-2xl text-[var(--color-fg-dim)] leading-relaxed">
          A live, step-by-step walkthrough of a small but powerful
          recipe: serialize any React SVG component with{" "}
          <code className="font-mono text-sm">renderToStaticMarkup</code>,
          inline whatever fonts and styles it depends on, rasterize the
          result through{" "}
          <code className="font-mono text-sm">Image.decode()</code>, and
          blit the cached bitmap onto a single{" "}
          <code className="font-mono text-sm">&lt;canvas&gt;</code>. One
          DOM node per instance, pixel-identical to the SVG because the
          SVG renderer produced the pixels.
        </p>

        <p className="mt-3 max-w-2xl text-xs uppercase tracking-[0.18em] text-[var(--color-fg-mute)]">
          The worked example below is a multiplier badge —{" "}
          <span className="text-[var(--color-fg-dim)]">
            gradients, filters, clip paths, masks, custom webfont
          </span>{" "}
          — chosen because it stresses every pitfall the recipe has to
          handle.
        </p>

        <div className="mt-6 flex items-center gap-3 flex-wrap justify-center">
          <a href="#tutorial" className="btn btn--primary btn-link">
            Start the tutorial ↓
          </a>
          <a href="#stress-test" className="btn btn-link">
            See the benchmark →
          </a>
        </div>

        {/* -------------------- Hero side-by-side -------------------- */}
        <section className="mt-14 w-full">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-sm uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono">
              The result · same pixels, two renderers
            </h2>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono">
              Live · scrub the controls below
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ParityCell
              title="<svg> · 8+ DOM nodes per instance"
              hint="The original React component, mounted live."
            >
              <div className="hero-glow" style={{ width: heroSize }}>
                <Booster value={value} color={color} active={active} isPrefix={isPrefix} />
              </div>
            </ParityCell>
            <ParityCell
              title="<canvas> · 1 DOM node per instance"
              hint="renderToStaticMarkup → data URL → Image → drawImage."
            >
              <div className="hero-glow" style={{ width: heroSize }}>
                <BoosterCanvas
                  value={value}
                  color={color}
                  active={active}
                  isPrefix={isPrefix}
                  width={heroSize}
                />
              </div>
            </ParityCell>
          </div>

          {/* -------------------- Controls (shared) -------------------- */}
          <div className="mt-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-panel)]/60 p-5 sm:p-6 text-left">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <span className="field-label">Multiplier</span>
                <div className="flex gap-1.5 flex-wrap">
                  {MULTIPLIER_CHOICES.map((m) => (
                    <ToggleButton
                      key={m}
                      active={value === m}
                      onClick={() => setValue(m)}
                    >
                      {isPrefix ? `×${m}` : `${m}×`}
                    </ToggleButton>
                  ))}
                </div>
              </div>

              <div>
                <span className="field-label">Color</span>
                <div className="flex gap-2 flex-wrap">
                  {COLOR_CHOICES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColor(c.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition cursor-pointer ${
                        color === c.id
                          ? "border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent-soft)]"
                          : "border-[var(--color-border)] text-[var(--color-fg-dim)] hover:text-[var(--color-fg)] hover:border-[var(--color-border-strong)]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full"
                        style={{ background: c.swatch }}
                      />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="field-label">Active state</span>
                <div className="flex gap-2">
                  <ToggleButton
                    active={active}
                    onClick={() => setActive(true)}
                  >
                    Active (gold fill + drop shadow)
                  </ToggleButton>
                  <ToggleButton
                    active={!active}
                    onClick={() => setActive(false)}
                  >
                    Inactive
                  </ToggleButton>
                </div>
              </div>

              <div>
                <span className="field-label">Label layout</span>
                <div className="flex gap-2">
                  <ToggleButton
                    active={!isPrefix}
                    onClick={() => setIsPrefix(false)}
                  >
                    Suffix (2×)
                  </ToggleButton>
                  <ToggleButton
                    active={isPrefix}
                    onClick={() => setIsPrefix(true)}
                  >
                    Prefix (×2)
                  </ToggleButton>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* -------------------- Tutorial -------------------- */}
        <Tutorial />

        {/* -------------------- Stress test -------------------- */}
        <section
          id="stress-test"
          className="mt-24 w-full text-left scroll-mt-12"
        >
          <div className="flex flex-col items-start gap-2 mb-4">
            <span className="chip">
              <span className="chip-dot" />
              Benchmark · ship-or-skip evidence
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
              Push it · {" "}
              <span className="text-[var(--color-gold)]">how far does it go?</span>
            </h2>
            <p className="text-[var(--color-fg-dim)] max-w-2xl">
              Same artwork, two renderers, up to 5,000 instances. Watch
              the DOM-node counter, the FPS, and the bitmap-cache size
              when you flip between them.
            </p>
          </div>
          <div className="flex flex-wrap items-baseline justify-end gap-3 mb-4">
            <span className="text-xs uppercase tracking-[0.18em] text-[var(--color-fg-mute)]">
              {count.toLocaleString()} instances · {renderer.toUpperCase()}
            </span>
          </div>

          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-panel)]/60 p-5 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <span className="field-label">Renderer</span>
                <div className="flex gap-2">
                  {(["canvas", "svg"] as const).map((r) => (
                    <ToggleButton
                      key={r}
                      active={renderer === r}
                      onClick={() => setRenderer(r)}
                      stretch
                    >
                      {r === "canvas" ? "Canvas" : "SVG"}
                    </ToggleButton>
                  ))}
                </div>
              </div>

              <div>
                <span className="field-label">Count</span>
                <div className="flex gap-1.5 flex-wrap">
                  {COUNT_CHOICES.map((c) => (
                    <ToggleButton
                      key={c}
                      active={count === c}
                      onClick={() => setCount(c)}
                      size="sm"
                    >
                      {c.toLocaleString()}
                    </ToggleButton>
                  ))}
                </div>
              </div>

              <div>
                <span className="field-label">Tile size</span>
                <div className="flex gap-2">
                  {SIZE_CHOICES.map((s) => (
                    <ToggleButton
                      key={s.value}
                      active={tileSize === s.value}
                      onClick={() => setTileSize(s.value)}
                      stretch
                    >
                      {s.label}
                    </ToggleButton>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="field-label">Actions</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleReseed}
                    className="btn btn--sm btn--stretch"
                    title="Force every cell to re-render with a fresh permutation"
                  >
                    ↺ Reseed
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCache}
                    className="btn btn--sm btn--ghost btn--stretch"
                    title="Clear the bitmap cache then reseed"
                  >
                    Clear cache
                  </button>
                </div>
              </div>
            </div>

            {count >= 2500 && renderer === "svg" && (
              <p className="mt-4 text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                Heads up — rendering {count.toLocaleString()} live SVG
                instances means ~{(count * 8).toLocaleString()} DOM
                nodes. First paint will stall and FPS will tank. That's
                the point.
              </p>
            )}

            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat
                label="FPS"
                hint="Smoothed, sampled every 500 ms"
                node={
                  <span ref={fpsRef} className="tabular">
                    —
                  </span>
                }
              />
              <Stat
                label="DOM nodes"
                hint={`Page total · ${renderer === "svg" ? "~8 nodes / instance" : "1 node / instance"}`}
                node={
                  <span ref={domRef} className="tabular">
                    —
                  </span>
                }
              />
              <Stat
                label="Bitmap cache"
                hint="(value · color · active · prefix · size) keys"
                node={
                  <span ref={cacheSizeRef} className="tabular">
                    0
                  </span>
                }
              />
              <Stat
                label="Reseeds"
                hint="Forced re-renders triggered"
                node={
                  <span ref={reseedCountRef} className="tabular">
                    0
                  </span>
                }
              />
            </div>
          </div>

          {/* Keying the container on `renderer` forces React to tear
              down the entire grid subtree when you flip renderers
              instead of diffing 5,000 children with different keys
              under the same parent. Without this, React 19's
              concurrent renderer may keep the unmounted SVG fiber
              references alive across the swap and CDT's DOM-node
              counter (which counts referenced nodes) doesn't drop
              until GC catches up. With this, every toggle is a clean
              swap — node count snaps to the new renderer immediately. */}
          <div
            key={renderer}
            className="mt-6 grid gap-1.5"
            style={{
              gridTemplateColumns: `repeat(auto-fill, minmax(${tileSize + 14}px, 1fr))`,
            }}
          >
            {renderer === "canvas"
              ? tiles.map((t, i) => (
                  <div
                    key={`${seed}-c-${i}`}
                    className="grid-cell"
                    style={{
                      minHeight: Math.round(
                        tileSize * BOOSTER_ASPECT_RATIO + 12,
                      ),
                    }}
                  >
                    <BoosterCanvas
                      value={t.value}
                      color={t.color}
                      active={t.active}
                      isPrefix={t.isPrefix}
                      width={tileSize}
                    />
                  </div>
                ))
              : tiles.map((t, i) => (
                  <div
                    key={`${seed}-s-${i}`}
                    className="grid-cell"
                    style={{
                      minHeight: Math.round(
                        tileSize * BOOSTER_ASPECT_RATIO + 12,
                      ),
                    }}
                  >
                    <div style={{ width: tileSize }}>
                      <Booster
                        value={t.value}
                        color={t.color}
                        active={t.active}
                        isPrefix={t.isPrefix}
                      />
                    </div>
                  </div>
                ))}
          </div>
        </section>

      </div>
    </main>
  );
}

function ParityCell({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-panel)]/60 p-4 flex flex-col items-center gap-3">
      <div className="self-start text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono">
        {title}
      </div>
      <div className="flex-1 flex items-center justify-center min-h-[260px] w-full">
        {children}
      </div>
      <div className="text-[11px] text-[var(--color-fg-mute)] leading-snug self-start">
        {hint}
      </div>
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
  size = "md",
  stretch = false,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  size?: "sm" | "md";
  stretch?: boolean;
}) {
  const padding =
    size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${padding} ${stretch ? "flex-1" : ""} rounded-lg font-medium border transition cursor-pointer ${
        active
          ? "border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent-soft)]"
          : "border-[var(--color-border)] text-[var(--color-fg-dim)] hover:text-[var(--color-fg)] hover:border-[var(--color-border-strong)]"
      }`}
    >
      {children}
    </button>
  );
}

function Stat({
  label,
  hint,
  node,
}: {
  label: string;
  hint: string;
  node: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elev)] px-3.5 py-3">
      <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)]">
        {label}
      </div>
      <div className="mt-1 text-xl font-semibold text-white tabular">
        {node}
      </div>
      <div className="mt-0.5 text-[11px] text-[var(--color-fg-mute)] leading-snug">
        {hint}
      </div>
    </div>
  );
}

export default App;
