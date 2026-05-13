import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Booster } from "../booster/Booster";
import { BallColors } from "../booster/constants";
import {
  buildBoosterSvgString,
  getBoosterCacheStats,
  rasterizeSvgString,
  type BoosterCanvasProps,
} from "../booster/svgToCanvas";
import { loadBoosterFontDataUrl } from "../booster/font";

import { BoosterCanvas } from "./BoosterCanvas";
import { CodeBlock } from "./CodeBlock";

/**
 * In-page tutorial — every step pairs an explanation, a copy-ready
 * code snippet, and a live demo that runs the snippet's behavior in
 * the actual page so readers can see what each line costs and what
 * each line buys.
 *
 * Steps:
 *   1. Why bother? Live DOM-node comparison.
 *   2. The component you want to rasterize. Live `<Booster>`.
 *   3. `renderToStaticMarkup` — serialize React → string.
 *   4. The SVG-in-img sandbox — why the raw string renders wrong, and
 *      what to inject to fix it. Side-by-side rasterized output.
 *   5. SVG → Image → Canvas — the rasterization pipeline.
 *   6. Cache so it scales — live hits/misses counter.
 *   7. Wrap it as a component — the final `<BoosterCanvas>`.
 *   8. When *not* to do this.
 */
export function Tutorial() {
  return (
    <section className="mt-24 w-full text-left scroll-mt-12" id="tutorial">
      <div className="flex flex-col items-start gap-2 mb-8">
        <span className="chip">
          <span className="chip-dot" />
          Tutorial · seven steps
        </span>
        <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
          The recipe ·{" "}
          <span className="text-[var(--color-gold)]">React SVG → canvas bitmap</span>
        </h2>
        <p className="text-[var(--color-fg-dim)] max-w-2xl">
          Works for any React component that renders to a deterministic
          SVG — icons, charts, badges, illustrations, data viz. Each
          step pairs an explanation, a copy-ready snippet, and a live
          example that runs the actual code on this page. The badge
          you've been seeing in the hero is the worked example.
        </p>
      </div>

      <Step1Problem />
      <Step2Component />
      <Step3Serialize />
      <Step4Sandbox />
      <Step5Pipeline />
      <Step6Cache />
      <Step7Component />
      <Step8Caveats />
      <Recap />
    </section>
  );
}

/* =====================================================================
 * Step wrapper
 * =================================================================== */

function Step({
  n,
  title,
  subtitle,
  children,
}: {
  n: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <article className="mt-10 grid grid-cols-[40px_1fr] gap-4 sm:gap-6">
      <div className="flex flex-col items-center">
        <div className="w-9 h-9 rounded-full border border-[var(--color-accent)] text-[var(--color-accent)] flex items-center justify-center font-mono text-sm font-semibold bg-[var(--color-accent-soft)]">
          {n}
        </div>
        <div className="flex-1 w-px bg-[var(--color-border)] mt-3" />
      </div>
      <div className="pb-6 min-w-0">
        <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
          {title}
        </h3>
        {subtitle ? (
          <p className="mt-1 text-sm text-[var(--color-fg-mute)]">
            {subtitle}
          </p>
        ) : null}
        <div className="mt-4 space-y-4">{children}</div>
      </div>
    </article>
  );
}

function Demo({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-panel)]/60 p-4 sm:p-5">
      {label ? (
        <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono mb-3">
          {label}
        </div>
      ) : null}
      {children}
    </div>
  );
}

function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-[var(--color-accent)]/40 bg-[var(--color-accent-soft)] px-4 py-3 text-sm text-[var(--color-fg)]">
      {children}
    </div>
  );
}

function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="text-[var(--color-fg-dim)] leading-relaxed text-[15px] space-y-3">
      {children}
    </div>
  );
}

/* =====================================================================
 * Step 1 — The problem
 * =================================================================== */

function Step1Problem() {
  // Live DOM-node count for a small batch rendered both ways. The
  // counter walks each rendered subtree and tallies element nodes;
  // running it once per render is plenty.
  const svgHostRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [counts, setCounts] = useState<{ svg: number; canvas: number }>({
    svg: 0,
    canvas: 0,
  });

  useEffect(() => {
    // Defer one frame so refs are mounted and canvas refs have run
    // their effects.
    const id = requestAnimationFrame(() => {
      const svg = svgHostRef.current
        ? svgHostRef.current.getElementsByTagName("*").length
        : 0;
      const canvas = canvasHostRef.current
        ? canvasHostRef.current.getElementsByTagName("*").length
        : 0;
      setCounts({ svg, canvas });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const BATCH = 30;
  const tiles = useMemo(
    () =>
      Array.from({ length: BATCH }, (_, i) => ({
        value: [2, 3, 5, 10][i % 4],
        color: [
          BallColors.Blue,
          BallColors.Green,
          BallColors.Yellow,
          BallColors.Pink,
        ][i % 4] as BallColors,
      })),
    [],
  );

  return (
    <Step
      n={1}
      title="Why convert SVG to canvas at all?"
      subtitle="The cost of inline SVG at scale, in numbers."
    >
      <Prose>
        <p>
          A non-trivial inline SVG isn't one DOM node — it's a whole
          subtree. Take the badge in the hero: it ships{" "}
          <code className="font-mono">&lt;svg&gt;</code> +{" "}
          <code className="font-mono">&lt;defs&gt;</code> + two{" "}
          <code className="font-mono">&lt;linearGradient&gt;</code>s +
          two <code className="font-mono">&lt;filter&gt;</code>s + a
          clip path + a mask + the text + tspans + three rects. Eight
          or nine DOM nodes, every one of which the browser puts
          through style resolution, layout, paint, and full
          sRGB-correct compositing.
        </p>
        <p>
          For one instance, that's free. For thousands — a reel, a
          grid, a chart, a list of items each with a small SVG icon —
          it isn't. Below: the same {BATCH} instances rendered as live
          SVG and as rasterized canvas, with the actual DOM-node count
          of each subtree.
        </p>
      </Prose>

      <Demo label="DOM-node footprint · same artwork, both renderers">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-[var(--color-fg-mute)] mb-2 font-mono">
              live &lt;svg&gt; · {counts.svg.toLocaleString()} nodes
            </div>
            <div
              ref={svgHostRef}
              className="grid grid-cols-6 gap-1.5 p-2 rounded-lg bg-black/30 border border-[var(--color-border)]"
            >
              {tiles.map((t, i) => (
                <div key={`s-${i}`} style={{ width: "100%" }}>
                  <Booster value={t.value} color={t.color} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs text-[var(--color-fg-mute)] mb-2 font-mono">
              &lt;canvas&gt; · {counts.canvas.toLocaleString()} nodes
            </div>
            <div
              ref={canvasHostRef}
              className="grid grid-cols-6 gap-1.5 p-2 rounded-lg bg-black/30 border border-[var(--color-border)]"
            >
              {tiles.map((t, i) => (
                <div key={`c-${i}`} className="flex items-center justify-center">
                  <BoosterCanvas value={t.value} color={t.color} width={42} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Demo>

      <Callout>
        The canvas grid renders the same {BATCH} instances with one DOM
        node per item — roughly an order of magnitude less than the SVG
        side. Multiply by 10× or 100× and the gap is what determines
        whether the page paints at 60&nbsp;Hz.
      </Callout>
    </Step>
  );
}

/* =====================================================================
 * Step 2 — The component
 * =================================================================== */

const STEP2_SNIPPET = `<Booster value={2} color="blue" active isPrefix={false} />`;

function Step2Component() {
  return (
    <Step
      n={2}
      title="The component you want to rasterize"
      subtitle="Any deterministic SVG works. Pick the gnarliest one in your app for testing."
    >
      <Prose>
        <p>
          The recipe is agnostic about what's inside the SVG. Gradients,
          filters, masks, clip paths, text, paths, embedded webfonts —
          all of it works as long as the component renders
          deterministically from its props (no live animations or
          interactivity <em>inside</em> the SVG).
        </p>
        <p>
          The example we'll use throughout the tutorial is a multiplier
          badge from a production game. It deliberately stresses every
          pitfall: two <code className="font-mono">&lt;linearGradient&gt;</code>s,
          two <code className="font-mono">&lt;filter&gt;</code>s, a{" "}
          <code className="font-mono">&lt;clipPath&gt;</code>, a{" "}
          <code className="font-mono">&lt;mask&gt;</code>, and text in a
          custom webfont. If the recipe handles this, it handles your
          icons.
        </p>
      </Prose>

      <CodeBlock language="tsx" code={STEP2_SNIPPET} />

      <Demo label="Live preview · the component we'll rasterize next">
        <div className="flex items-center justify-center py-3">
          <div style={{ width: 180 }}>
            <Booster value={2} color={BallColors.Blue} />
          </div>
        </div>
      </Demo>
    </Step>
  );
}

/* =====================================================================
 * Step 3 — renderToStaticMarkup
 * =================================================================== */

const STEP3_SNIPPET = `import { renderToStaticMarkup } from "react-dom/server";

const svg = renderToStaticMarkup(
  <YourSvg value={2} color="blue" />,
);
// '<svg viewBox="0 0 32 25" ...>...</svg>'`;

function Step3Serialize() {
  const [output, setOutput] = useState<string | null>(null);
  const [fontDataUrl, setFontDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadBoosterFontDataUrl().then((url) => {
      if (!cancelled) setFontDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const serialize = useCallback(() => {
    if (!fontDataUrl) return;
    // Show the *raw* renderToStaticMarkup output — no width/height,
    // no inline <style>. This is the bytes React hands back.
    const raw = buildBoosterSvgString(
      { value: 2, color: BallColors.Blue, active: true, isPrefix: false },
      0,
      0,
      fontDataUrl,
      { embedStyles: false, includeSizeAttrs: false },
    );
    setOutput(raw);
  }, [fontDataUrl]);

  return (
    <Step
      n={3}
      title="Capture the JSX as text with renderToStaticMarkup"
      subtitle="React's server renderer works in the browser, too."
    >
      <Prose>
        <p>
          <code className="font-mono">renderToStaticMarkup</code> takes a
          React element and returns the HTML/SVG it would have produced
          — entirely synchronous, no DOM involved, no mount, no commit
          phase. Perfect for grabbing the markup so we can hand it to
          something else (an image, a worker, a serialized cache, an
          HTTP response).
        </p>
        <p>
          It works in the browser. Don't let the{" "}
          <code className="font-mono">react-dom/server</code> import
          throw you — modern bundlers tree-shake it just fine.
        </p>
      </Prose>

      <CodeBlock language="tsx" code={STEP3_SNIPPET} />

      <Demo label="Try it · live serialization">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={serialize}
            disabled={!fontDataUrl}
            className="btn btn--primary"
          >
            ▶ Run renderToStaticMarkup
          </button>
          <span className="text-xs text-[var(--color-fg-mute)]">
            {output
              ? `${output.length.toLocaleString()} characters returned`
              : fontDataUrl
                ? "Click to serialize the example component"
                : "Loading font…"}
          </span>
        </div>

        {output ? (
          <details className="mt-3 group">
            <summary className="cursor-pointer text-xs text-[var(--color-fg-dim)] hover:text-[var(--color-fg)] transition font-mono">
              <span className="group-open:hidden">▸ show output</span>
              <span className="hidden group-open:inline">▾ hide output</span>
            </summary>
            <pre className="mt-2 text-[11px] font-mono leading-[1.55] text-[var(--color-fg-dim)] bg-[#0a0a12] rounded-lg p-3 border border-[var(--color-border)] max-h-72 overflow-auto whitespace-pre-wrap break-all">
              {output}
            </pre>
          </details>
        ) : null}
      </Demo>

      <Callout>
        You now have a plain string. It's a deterministic function of
        the props — same props in, same bytes out — which means it's
        trivially cacheable.
      </Callout>
    </Step>
  );
}

/* =====================================================================
 * Step 4 — Sandbox / inline styles
 * =================================================================== */

const STEP4_SNIPPET = `// Load the font once. Subset first if it's big.
const bytes = await fetch("/fonts/YourFont.woff2").then(r => r.arrayBuffer());
const fontDataUrl = "data:font/woff2;base64," + toBase64(new Uint8Array(bytes));

// Splice <style> (font + CSS rules) and width/height into the <svg>.
const styled = svg.replace(/<svg([^>]*)>/, (_, attrs) => \`<svg\${attrs} width="\${pxW}" height="\${pxH}">
  <style>
    @font-face { font-family: "YourFont"; src: url(\${fontDataUrl}) format("woff2"); }
    .\${CLASS.label} { font-family: "YourFont"; }
  </style>\`);`;

function Step4Sandbox() {
  const [fontDataUrl, setFontDataUrl] = useState<string | null>(null);
  const [rawUrl, setRawUrl] = useState<string | null>(null);
  const [styledUrl, setStyledUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadBoosterFontDataUrl().then((url) => {
      if (cancelled) return;
      setFontDataUrl(url);

      const props: BoosterCanvasProps = {
        value: 2,
        color: BallColors.Blue,
        active: true,
        isPrefix: false,
      };
      const pxW = 320;
      const pxH = 250;

      // Same props, two builds: one without the inline <style>, one
      // with. Both still get explicit width/height — the difference
      // is purely the typography bridge.
      const rawSvg = buildBoosterSvgString(props, pxW, pxH, url, {
        embedStyles: false,
        includeSizeAttrs: true,
      });
      const styledSvg = buildBoosterSvgString(props, pxW, pxH, url, {
        embedStyles: true,
        includeSizeAttrs: true,
      });

      setRawUrl(
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(rawSvg),
      );
      setStyledUrl(
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(styledSvg),
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Step
      n={4}
      title="Bridge the SVG-in-img sandbox"
      subtitle="The single most important step. The one everyone trips over."
    >
      <Prose>
        <p>
          The string from step 3 references a webfont and a handful of
          CSS-module class names. The browser's main document has both,
          so the <em>live</em> SVG renders correctly. But the moment
          you hand the same bytes to{" "}
          <code className="font-mono">&lt;img src="data:..."&gt;</code>,
          the SVG renders in an isolated context that can't see any of
          it. Result: fallback font, missing class rules, broken
          artwork. Same bytes, different sandbox.
        </p>
        <p>
          The fix is to ship the typography <em>inside</em> the SVG.
          Two pieces: any fonts as base64{" "}
          <code className="font-mono">@font-face</code> declarations,
          and CSS rules targeting the same class names the live
          component uses. If you use CSS modules, export the resolved
          (hashed) names from the component file so the inline rules
          stay in sync with whatever the bundler produces.
        </p>
      </Prose>

      <CodeBlock language="ts" code={STEP4_SNIPPET} />

      <Demo label="Side-by-side · same SVG bytes, different style block">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 flex flex-col items-center">
            <div className="text-[10px] uppercase tracking-[0.18em] text-rose-300 font-mono mb-2">
              Without &lt;style&gt; · broken
            </div>
            <div className="flex-1 flex items-center justify-center w-full min-h-[180px]">
              {rawUrl ? (
                <img
                  src={rawUrl}
                  alt="Example SVG rasterized without inline styles — broken"
                  width={200}
                  style={{ display: "block" }}
                />
              ) : (
                <span className="text-xs text-[var(--color-fg-mute)]">
                  Loading…
                </span>
              )}
            </div>
            <div className="text-[11px] text-rose-300/80 mt-2 text-center leading-snug">
              Falls back to the system font; class rules don't match.
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 flex flex-col items-center">
            <div className="text-[10px] uppercase tracking-[0.18em] text-emerald-300 font-mono mb-2">
              With &lt;style&gt; · correct
            </div>
            <div className="flex-1 flex items-center justify-center w-full min-h-[180px]">
              {styledUrl ? (
                <img
                  src={styledUrl}
                  alt="Example SVG rasterized with inline styles — correct"
                  width={200}
                  style={{ display: "block" }}
                />
              ) : (
                <span className="text-xs text-[var(--color-fg-mute)]">
                  Loading…
                </span>
              )}
            </div>
            <div className="text-[11px] text-emerald-300/80 mt-2 text-center leading-snug">
              Font baked in, class rules targeting hashed names.
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-[var(--color-fg-mute)]">
          Both <code className="font-mono">&lt;img&gt;</code> elements above
          render the SVG with the platform's built-in SVG renderer —
          the same renderer that produces the final canvas bitmap. If
          it looks wrong here, it'll look wrong in the canvas.
          {fontDataUrl ? (
            <>
              {" "}Font payload embedded: <code className="font-mono">{fontDataUrl.length.toLocaleString()}</code>{" "}
              chars of base64.
            </>
          ) : null}
        </p>
      </Demo>

      <Callout>
        Anything the SVG depends on for visual fidelity — fonts, CSS
        rules, image hrefs — has to live <em>inside</em> the SVG before
        you hand it to <code className="font-mono">&lt;img&gt;</code>.
      </Callout>
    </Step>
  );
}

/* =====================================================================
 * Step 5 — Pipeline
 * =================================================================== */

const STEP5_SNIPPET = `async function rasterize(svg: string, pxW: number, pxH: number) {
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

  const img = new Image();
  img.src = url;
  await img.decode();

  const canvas = document.createElement("canvas");
  canvas.width = pxW;
  canvas.height = pxH;
  canvas.getContext("2d")!.drawImage(img, 0, 0, pxW, pxH);
  return canvas;
}`;

function Step5Pipeline() {
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(0);
  const [svgString, setSvgString] = useState<string | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [bitmap, setBitmap] = useState<HTMLCanvasElement | null>(null);
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fontDataUrl, setFontDataUrl] = useState<string | null>(null);

  useEffect(() => {
    loadBoosterFontDataUrl().then(setFontDataUrl);
  }, []);

  // Painting the final canvas is decoupled from `runStage` so the
  // canvas has a chance to mount first (it's only in the DOM once
  // `stage >= 3`). Without this split the ref is still null when
  // `runStage` finishes its `await`, and `drawImage` silently no-ops.
  useEffect(() => {
    if (stage < 3 || !bitmap) return;
    const target = stageCanvasRef.current;
    if (!target) return;
    target.width = bitmap.width;
    target.height = bitmap.height;
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, 0, 0);
  }, [stage, bitmap]);

  const reset = () => {
    setStage(0);
    setSvgString(null);
    setDataUrl(null);
    setBitmap(null);
  };

  const runStage = useCallback(
    async (targetStage: 1 | 2 | 3) => {
      if (!fontDataUrl) return;
      const pxW = 320;
      const pxH = 250;
      const demoProps: BoosterCanvasProps = {
        value: 2,
        color: BallColors.Blue,
        active: true,
        isPrefix: false,
      };

      // Build the SVG once — every later stage reuses the same bytes.
      const svg = buildBoosterSvgString(demoProps, pxW, pxH, fontDataUrl);
      setSvgString(svg);
      setStage(1);
      if (targetStage === 1) return;

      const url =
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      setDataUrl(url);
      setStage(2);
      if (targetStage === 2) return;

      const nextBitmap = await rasterizeSvgString(svg, pxW, pxH);
      setBitmap(nextBitmap);
      setStage(3);
    },
    [fontDataUrl],
  );

  return (
    <Step
      n={5}
      title="SVG string → Image → canvas"
      subtitle="Three lines of platform, no dependencies."
    >
      <Prose>
        <p>
          Once the SVG is self-contained, the rasterization itself is
          three primitive calls: build a{" "}
          <code className="font-mono">data:</code> URL, load it through
          an <code className="font-mono">Image</code>, blit it onto a{" "}
          <code className="font-mono">&lt;canvas&gt;</code>. No
          libraries, no workers, no offscreen-canvas API required —
          this works everywhere{" "}
          <code className="font-mono">Image.decode()</code> does (every
          evergreen browser).
        </p>
      </Prose>

      <CodeBlock language="ts" code={STEP5_SNIPPET} />

      <Demo label="Step through the pipeline · click to advance">
        <div className="flex items-center gap-2 flex-wrap mb-4">
          <StageButton active={stage >= 1} onClick={() => runStage(1)}>
            1 · Build SVG string
          </StageButton>
          <StageButton
            active={stage >= 2}
            disabled={stage < 1}
            onClick={() => runStage(2)}
          >
            2 · Wrap in data URL
          </StageButton>
          <StageButton
            active={stage >= 3}
            disabled={stage < 2}
            onClick={() => runStage(3)}
          >
            3 · Draw onto canvas
          </StageButton>
          <button
            type="button"
            onClick={reset}
            className="btn btn--xs btn--ghost ml-auto font-mono uppercase tracking-[0.18em]"
            aria-label="Reset pipeline demo"
          >
            ↺ Reset
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <StagePanel
            label="String"
            active={stage >= 1}
            placeholder="Click step 1"
          >
            <div className="text-[10px] font-mono text-[var(--color-fg-dim)] break-all leading-snug max-h-[170px] overflow-hidden">
              {svgString
                ? `${svgString.slice(0, 320)}${svgString.length > 320 ? "…" : ""}`
                : null}
            </div>
            {svgString ? (
              <div className="mt-2 text-[10px] text-[var(--color-fg-mute)] font-mono">
                {svgString.length.toLocaleString()} chars
              </div>
            ) : null}
          </StagePanel>

          <StagePanel
            label="data: URL → Image"
            active={stage >= 2}
            placeholder="Click step 2"
          >
            {dataUrl ? (
              <div className="flex items-center justify-center min-h-[170px]">
                <img
                  src={dataUrl}
                  alt="SVG decoded by an Image element"
                  width={170}
                  style={{ display: "block" }}
                />
              </div>
            ) : null}
          </StagePanel>

          <StagePanel
            label="Canvas bitmap"
            active={stage >= 3}
            placeholder="Click step 3"
          >
            <div className="flex items-center justify-center min-h-[170px]">
              <canvas
                ref={stageCanvasRef}
                style={{
                  width: 170,
                  height: "auto",
                  display: "block",
                }}
              />
            </div>
          </StagePanel>
        </div>
      </Demo>
    </Step>
  );
}

function StageButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`btn btn--sm${active ? " btn--primary" : ""}`}
    >
      {children}
    </button>
  );
}

function StagePanel({
  label,
  active,
  placeholder,
  children,
}: {
  label: string;
  active: boolean;
  placeholder: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-lg border p-3 transition ${
        active
          ? "border-[var(--color-border-strong)] bg-[var(--color-bg-elev)]"
          : "border-[var(--color-border)] bg-black/20"
      }`}
    >
      <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono mb-2">
        {label}
      </div>
      {active ? (
        children
      ) : (
        <div className="min-h-[170px] flex items-center justify-center text-[11px] text-[var(--color-fg-mute)]">
          {placeholder}
        </div>
      )}
    </div>
  );
}

/* =====================================================================
 * Step 6 — Cache
 * =================================================================== */

const STEP6_SNIPPET = `type Entry = HTMLCanvasElement | Promise<HTMLCanvasElement>;
const cache = new Map<string, Entry>();

function getBitmap(props: Props, pxW: number, pxH: number): Entry {
  const key = \`\${props.value}|\${props.color}|\${pxW}x\${pxH}\`;

  const hit = cache.get(key);
  if (hit) return hit;

  const promise = rasterize(props, pxW, pxH).then(canvas => {
    cache.set(key, canvas);
    return canvas;
  });
  cache.set(key, promise);
  return promise;
}`;

function Step6Cache() {
  // Live cache stats — poll every ~250 ms via rAF.
  const [stats, setStats] = useState(() => getBoosterCacheStats());
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      if (t - last >= 250) {
        setStats(getBoosterCacheStats());
        last = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <Step
      n={6}
      title="Cache so it scales"
      subtitle="One rasterization per unique (props, size) pair. Forever."
    >
      <Prose>
        <p>
          Rasterizing the SVG isn't free — it's an{" "}
          <code className="font-mono">img.decode()</code> plus a{" "}
          <code className="font-mono">drawImage</code>, both async. But
          the inputs are deterministic, so the output is too: cache it
          and the second render is a pointer lookup.
        </p>
        <p>
          The trick the booster cache uses: store either the{" "}
          <code className="font-mono">HTMLCanvasElement</code> on
          resolution or a{" "}
          <code className="font-mono">Promise&lt;HTMLCanvasElement&gt;</code>{" "}
          while in flight. Callers always get something — a synchronous
          answer when warm, a Promise when cold — and concurrent
          requests for the same key share the same in-flight work.
        </p>
      </Prose>

      <CodeBlock language="ts" code={STEP6_SNIPPET} />

      <Demo label="Live cache · numbers from this page's actual rasterizer">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <CacheStat
            label="Entries"
            value={stats.size}
            hint="Unique (props, size) keys held in memory."
          />
          <CacheStat
            label="Hits"
            value={stats.hits}
            hint="Bitmap was already cached — returned without rasterizing."
            tone="good"
          />
          <CacheStat
            label="Misses"
            value={stats.misses}
            hint="No bitmap yet — kicked off an Image.decode() and stored the result."
            tone="warn"
          />
          <CacheStat
            label="In flight"
            value={stats.pending}
            hint="Rasterizations currently awaiting img.decode()."
          />
        </div>

        <div className="mt-4 rounded-lg border border-[var(--color-border)] bg-black/25 p-3.5 text-[12.5px] text-[var(--color-fg-dim)] leading-relaxed">
          <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono mb-1.5">
            How to read these
          </div>
          The cache is keyed by{" "}
          <code className="font-mono text-[12px] text-[var(--color-fg)]">
            value · color · active · prefix · pxW × pxH
          </code>
          . Every time the page asks for a bitmap, the cache either{" "}
          <strong className="text-emerald-300/90">returns one
          synchronously</strong> (Hit, no work) or{" "}
          <strong className="text-amber-300/90">rasterizes a new one</strong>{" "}
          (Miss, ~1 ms once the SVG decode finishes) and stores it as a
          new Entry. Goal of the design: maximize the green column.
        </div>

        <p className="mt-3 text-[12px] text-[var(--color-fg-mute)] leading-relaxed">
          <strong className="text-[var(--color-fg-dim)]">Try it:</strong>{" "}
          scroll to the stress test, pick <em>Canvas</em>, hit{" "}
          <em>Reseed</em> — Entries + Misses climb together (every
          permutation is new). Then hit Reseed again — Hits climbs
          while Entries / Misses stay flat (every permutation is
          already cached).
        </p>
      </Demo>
    </Step>
  );
}

function CacheStat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  tone?: "good" | "warn";
}) {
  const accent =
    tone === "good"
      ? "border-emerald-500/30 bg-emerald-500/[0.06]"
      : tone === "warn"
        ? "border-amber-500/30 bg-amber-500/[0.06]"
        : "border-[var(--color-border)] bg-[var(--color-bg-elev)]";
  const valueColor =
    tone === "good"
      ? "text-emerald-300"
      : tone === "warn"
        ? "text-amber-300"
        : "text-white";
  return (
    <div className={`rounded-lg border ${accent} px-3.5 py-3`}>
      <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono">
        {label}
      </div>
      <div className={`mt-1 text-2xl font-semibold tabular ${valueColor}`}>
        {value.toLocaleString()}
      </div>
      <div className="mt-1.5 text-[11px] text-[var(--color-fg-mute)] leading-snug">
        {hint}
      </div>
    </div>
  );
}

/* =====================================================================
 * Step 7 — Final component
 * =================================================================== */

const STEP7_SNIPPET = `function SvgAsCanvas({ width, ...props }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio ?? 1;
    const pxW = Math.round(width * dpr);
    const pxH = Math.round(width * ASPECT * dpr);

    canvas.width = pxW;
    canvas.height = pxH;
    canvas.style.width = \`\${width}px\`;
    canvas.style.height = \`\${Math.round(width * ASPECT)}px\`;

    let cancelled = false;
    const paint = (bmp: HTMLCanvasElement) => {
      if (!cancelled) canvas.getContext("2d")!.drawImage(bmp, 0, 0, pxW, pxH);
    };

    const result = getBitmap(props, pxW, pxH);
    if (result instanceof Promise) result.then(paint);
    else paint(result);

    return () => { cancelled = true; };
  }, [width, /* ...prop deps... */]);

  return <canvas ref={ref} />;
}`;

function Step7Component() {
  return (
    <Step
      n={7}
      title="Wrap it as a normal React component"
      subtitle="One canvas per instance. Same prop surface as the source SVG component."
    >
      <Prose>
        <p>
          The final piece is mechanical: a React component that owns a{" "}
          <code className="font-mono">&lt;canvas&gt;</code>, asks the
          cache for a bitmap that matches its props (scaled by{" "}
          <code className="font-mono">devicePixelRatio</code>), and
          paints. Warm hits paint in the same frame; cold misses paint
          when the Promise resolves. A cancellation flag in the cleanup
          stops a late paint from clobbering a newer one if the props
          change mid-rasterization.
        </p>
        <p>
          Give it the same prop surface as your source SVG component so
          callers can swap{" "}
          <code className="font-mono">&lt;Booster&gt;</code> →{" "}
          <code className="font-mono">&lt;BoosterCanvas&gt;</code>{" "}
          (or whatever your equivalent is) without changing anything
          else.
        </p>
      </Prose>

      <CodeBlock language="tsx" code={STEP7_SNIPPET} />

      <Demo label="The result · one DOM node per instance">
        <div className="grid grid-cols-4 gap-3">
          {[
            { value: 2, color: BallColors.Blue },
            { value: 5, color: BallColors.Green },
            { value: 10, color: BallColors.Yellow },
            { value: 100, color: BallColors.Pink },
          ].map((t) => (
            <div
              key={`${t.value}-${t.color}`}
              className="flex flex-col items-center gap-2 p-3 rounded-lg bg-black/20 border border-[var(--color-border)]"
            >
              <BoosterCanvas value={t.value} color={t.color} width={90} />
              <code className="text-[10px] font-mono text-[var(--color-fg-mute)]">
                {`<SvgAsCanvas value={${t.value}} color="${t.color}" />`}
              </code>
            </div>
          ))}
        </div>
      </Demo>
    </Step>
  );
}

/* =====================================================================
 * Step 8 — Caveats
 * =================================================================== */

function Step8Caveats() {
  return (
    <Step
      n={8}
      title="When not to do this"
      subtitle="The rasterization trick has real limits — know them."
    >
      <Prose>
        <ul className="list-disc list-outside ml-5 space-y-2">
          <li>
            <strong className="text-[var(--color-fg)]">
              Live animations inside the SVG.
            </strong>{" "}
            Once it's a bitmap, it's frozen. SMIL, CSS animations on
            inner nodes, JS-driven attribute updates — all gone. If you
            need motion, run it <em>outside</em> the bitmap (e.g.
            animate the canvas position) or stay on SVG for those
            instances.
          </li>
          <li>
            <strong className="text-[var(--color-fg)]">
              Per-part interactivity.
            </strong>{" "}
            Canvas is one node. You can't hover a specific tspan or
            click a path. If you only need whole-component clicks /
            hovers (the common case), this is fine — wire them on the
            canvas itself.
          </li>
          <li>
            <strong className="text-[var(--color-fg)]">
              Accessibility.
            </strong>{" "}
            Canvas is an opaque pixel buffer to assistive tech. For text
            that matters (labels users need to read with a screen
            reader), expose it via{" "}
            <code className="font-mono">aria-label</code> on the canvas
            or render a visually-hidden text node alongside.
          </li>
          <li>
            <strong className="text-[var(--color-fg)]">
              Small N.
            </strong>{" "}
            Below ~50 instances the live SVG is fine and probably
            cheaper than running a rasterization. Profile first; ship
            the canvas where the SVG version is the bottleneck.
          </li>
          <li>
            <strong className="text-[var(--color-fg)]">
              External assets inside the SVG.
            </strong>{" "}
            <code className="font-mono">&lt;image href="…"&gt;</code> or
            CSS <code className="font-mono">url()</code> references
            won't resolve inside the SVG-in-img sandbox. Embed the asset
            inline (data URL) or rasterize separately and composite on
            the canvas.
          </li>
        </ul>
      </Prose>
    </Step>
  );
}

/* =====================================================================
 * Recap
 * =================================================================== */

function Recap() {
  return (
    <div className="mt-12 ml-0 sm:ml-[64px] rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-panel)]/60 p-5 sm:p-6">
      <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-fg-mute)] font-mono mb-2">
        Recap
      </div>
      <h3 className="text-xl font-semibold text-white tracking-tight mb-3">
        The recipe — five lines, three primitives
      </h3>
      <ol className="list-decimal list-outside ml-5 text-[var(--color-fg-dim)] space-y-2 text-[15px] leading-relaxed">
        <li>
          <code className="font-mono">renderToStaticMarkup(&lt;YourSvg .../&gt;)</code>{" "}
          → string.
        </li>
        <li>
          Inject a <code className="font-mono">&lt;style&gt;</code> block
          carrying any fonts / CSS the SVG depends on, plus explicit{" "}
          <code className="font-mono">width</code> /{" "}
          <code className="font-mono">height</code> on the{" "}
          <code className="font-mono">&lt;svg&gt;</code> tag.
        </li>
        <li>
          <code className="font-mono">data:image/svg+xml;charset=utf-8,</code>{" "}
          + <code className="font-mono">encodeURIComponent(svg)</code>.
        </li>
        <li>
          <code className="font-mono">new Image()</code> →{" "}
          <code className="font-mono">await img.decode()</code> →{" "}
          <code className="font-mono">ctx.drawImage</code>.
        </li>
        <li>
          Cache the canvas by{" "}
          <code className="font-mono">(props, pxW, pxH)</code> and
          return synchronously on warm hits.
        </li>
      </ol>
      <p className="mt-4 text-[13px] text-[var(--color-fg-mute)] leading-relaxed">
        That's it. No deps, no workers (until you want them), no
        OffscreenCanvas (until you need it). Just{" "}
        <code className="font-mono">react-dom/server</code> plus three
        platform primitives.
      </p>
    </div>
  );
}
