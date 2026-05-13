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
    <main className="min-h-screen w-full flex flex-col items-center px-6 py-12 sm:py-16">
      <div className="w-full max-w-5xl flex flex-col items-center text-center">
        <span className="chip">
          <span className="chip-dot" />
          <code className="font-mono">renderToStaticMarkup</code> → data URL →
          Image → canvas
        </span>

        <h1 className="mt-6 text-4xl sm:text-5xl font-semibold tracking-tight text-white">
          Booster <span className="text-[var(--color-gold)]">Canvas</span>
        </h1>

        <p className="mt-4 max-w-2xl text-[var(--color-fg-dim)] leading-relaxed">
          The same{" "}
          <code className="font-mono text-sm">&lt;BoosterSvg&gt;</code>{" "}
          component the game ships powers both sides. On the right, that
          component is serialized in memory with{" "}
          <code className="font-mono text-sm">
            ReactDOMServer.renderToStaticMarkup
          </code>
          , wrapped in a{" "}
          <code className="font-mono text-sm">data:image/svg+xml</code> URL
          (with the woff2 font base64-embedded), decoded by an{" "}
          <code className="font-mono text-sm">Image</code>, and blitted
          onto a single <code className="font-mono text-sm">&lt;canvas&gt;</code>
          {" "}— one DOM node per booster, pixel-identical to the SVG because
          the SVG renderer produced the pixels.
        </p>

        {/* -------------------- Hero side-by-side -------------------- */}
        <section className="mt-12 w-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ParityCell title="<svg> · live" hint="The production component, rendered to the DOM.">
              <div className="hero-glow" style={{ width: heroSize }}>
                <Booster value={value} color={color} active={active} isPrefix={isPrefix} />
              </div>
            </ParityCell>
            <ParityCell
              title="<canvas> · rasterized"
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

        {/* -------------------- Stress test -------------------- */}
        <section className="mt-20 w-full text-left">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Mass-render stress test
            </h2>
            <span className="text-xs uppercase tracking-[0.18em] text-[var(--color-fg-mute)]">
              {count.toLocaleString()} boosters · {renderer.toUpperCase()}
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
                    className="flex-1 px-3 py-2 rounded-lg text-sm font-medium text-[var(--color-fg)] bg-[var(--color-bg-elev)] border border-[var(--color-border-strong)] hover:bg-[var(--color-bg-panel)] active:scale-[0.98] transition cursor-pointer"
                    title="Force every cell to re-render with a fresh permutation"
                  >
                    Reseed
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCache}
                    className="flex-1 px-3 py-2 rounded-lg text-sm font-medium text-[var(--color-fg-dim)] bg-transparent border border-[var(--color-border)] hover:text-[var(--color-fg)] hover:border-[var(--color-border-strong)] active:scale-[0.98] transition cursor-pointer"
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
                boosters means ~{(count * 8).toLocaleString()} DOM nodes.
                First paint will stall and FPS will tank.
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
                hint={`Page total · ${renderer === "svg" ? "~8 nodes/booster" : "1 node/booster"}`}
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

          <div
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

        {/* -------------------- How it works -------------------- */}
        <section className="mt-16 w-full text-left">
          <details className="w-full text-sm text-[var(--color-fg-dim)] border border-[var(--color-border)] rounded-xl bg-[var(--color-bg-panel)]/60 overflow-hidden">
            <summary className="cursor-pointer px-5 py-3 select-none hover:bg-[var(--color-bg-elev)]/60 transition text-[var(--color-fg)]">
              How the canvas renderer works
            </summary>
            <div className="px-5 pb-5 pt-1 space-y-3 leading-relaxed">
              <p>
                The same{" "}
                <code className="font-mono">&lt;BoosterSvg&gt;</code>{" "}
                component the game ships in production is composed in memory
                with concrete props (label, gradients, paints, filter ids)
                and handed to{" "}
                <code className="font-mono">
                  ReactDOMServer.renderToStaticMarkup
                </code>
                . That returns a self-contained SVG string.
              </p>
              <p>
                Before turning the string into a data URL we splice in two
                things: explicit <code className="font-mono">width</code>{" "}
                and <code className="font-mono">height</code> attributes on
                the <code className="font-mono">&lt;svg&gt;</code> (so the
                rasterizer paints at the target resolution instead of the
                32×25 viewBox), and an inline{" "}
                <code className="font-mono">&lt;style&gt;</code> block
                containing the woff2 font as a base64{" "}
                <code className="font-mono">@font-face</code> plus the class
                rules from <code className="font-mono">Booster.module.css</code>
                . SVG-in-img runs in an isolated context that can't see the
                document's own stylesheet or webfonts, so this inlining is
                what makes the rasterized result match the live one.
              </p>
              <p>
                The string is{" "}
                <code className="font-mono">encodeURIComponent</code>'d into
                a <code className="font-mono">data:image/svg+xml</code> URL,
                handed to a new <code className="font-mono">Image</code>,
                awaited via <code className="font-mono">img.decode()</code>,
                and drawn into an offscreen{" "}
                <code className="font-mono">HTMLCanvasElement</code>. That
                canvas is cached by{" "}
                <em>(value, color, active, isPrefix, pixelWidth, pixelHeight)</em>
                . Every visible{" "}
                <code className="font-mono">&lt;BoosterCanvas&gt;</code>{" "}
                then just <code className="font-mono">drawImage</code>s the
                cached bitmap.
              </p>
            </div>
          </details>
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
