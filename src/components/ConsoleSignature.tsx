import { useEffect } from "react";

import { getBoosterCacheStats } from "../booster/svgToCanvas";

/**
 * ConsoleSignature
 * ----------------
 * Prints a thematic banner in the browser DevTools console on mount
 * and exposes an interactive `window.svgcanvas` global so curious
 * devs poking at the page can play with the recipe right from the
 * console.
 *
 *   svgcanvas.help()        list commands
 *   svgcanvas.recipe()      the 5-step pipeline, animated
 *   svgcanvas.rasterize(s)  type-writer "rasterization" of a string
 *   svgcanvas.stats()       live cache numbers
 *   svgcanvas.scanline()    a small pixel-by-pixel canvas reveal
 *   svgcanvas.about()       what this site is
 *   svgcanvas.clear()       clear + reprint the banner
 *
 * No deps — handcrafted ASCII, manual color gradient, console %c
 * styling only.
 */

// Block letters spell "SVG → CANVAS" in the "ANSI Shadow" figlet
// style. Trimmed by hand to fit ~88 columns without wrapping in
// most DevTools console widths.
const TITLE: readonly string[] = [
  "  ___ __   __ ___      __  _   _ ___    ___    _    _  _ _   _ _   _ ___ ",
  " / __|\\ \\ / // __|    / / | | | / __|  / __|  /_\\  | \\| | | | | | | / __|",
  " \\__ \\ \\ V / \\__ \\   / /  | |_| \\__ \\ | (__  / _ \\ | .` | |_| | |_| \\__ \\",
  " |___/  \\_/  |___/  /_/    \\___/|___/  \\___|/_/ \\_\\|_|\\_|\\___/ \\___/|___/",
] as const;

// Gold gradient stops — interpolated linearly per line.
const GRADIENT = [
  [253, 240, 175], // pale top
  [253, 208, 29], // gold
  [255, 158, 30], // amber
  [200, 88, 12], // burnt orange
] as const;

function lerp(a: number, b: number, t: number) {
  return Math.round(a + (b - a) * t);
}

function gradientColor(t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const seg = clamped * (GRADIENT.length - 1);
  const i = Math.min(GRADIENT.length - 2, Math.floor(seg));
  const localT = seg - i;
  const a = GRADIENT[i];
  const b = GRADIENT[i + 1];
  return `rgb(${lerp(a[0], b[0], localT)}, ${lerp(a[1], b[1], localT)}, ${lerp(a[2], b[2], localT)})`;
}

const MONO_FONT = `font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Courier New",monospace`;

const PILL = (color: string) =>
  `font-weight:700;color:${color};background:#0a0a14;padding:3px 10px;border-radius:8px;letter-spacing:0.04em;`;

export function ConsoleSignature() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as typeof window & { __svgcanvasConsole?: boolean };
    if (w.__svgcanvasConsole) return;
    w.__svgcanvasConsole = true;

    const printBanner = () => {
      // Title — each line gets its own gradient color.
      TITLE.forEach((line, i) => {
        const color = gradientColor(i / (TITLE.length - 1));
         
        console.log(
          `%c${line}`,
          `color:${color};${MONO_FONT};font-size:11px;line-height:1.02;font-weight:600;`,
        );
      });
      // Tagline.
       
      console.log(
        "%cA live tutorial · React SVG → cached canvas bitmaps",
        `${MONO_FONT};color:#9a9aa6;font-size:12px;letter-spacing:0.06em;margin-top:4px;`,
      );
    };

    const printRecipeLine = (
      step: number,
      label: string,
      detail: string,
      done = false,
    ) => {
      const number = String(step).padStart(2, "0");
       
      console.log(
        `%c ${number} %c${label}%c  ${detail}${done ? "  ✓" : ""}`,
        `background:${done ? "rgba(34,197,94,0.18)" : "rgba(253,208,29,0.18)"};color:${done ? "#86efac" : "#fdd01d"};${MONO_FONT};font-size:11px;font-weight:700;padding:1px 6px;border-radius:4px;`,
        `color:#e7e7ee;font-weight:600;${MONO_FONT};font-size:12px;`,
        `color:#8a8a96;${MONO_FONT};font-size:11.5px;`,
      );
    };

    const RECIPE_STEPS: { label: string; detail: string }[] = [
      {
        label: "renderToStaticMarkup",
        detail: "<YourSvg .../> → string",
      },
      {
        label: "inject <style>",
        detail: "base64 @font-face + class rules + width/height",
      },
      {
        label: "data: URL",
        detail: "data:image/svg+xml;charset=utf-8,…",
      },
      {
        label: "Image.decode()",
        detail: "new Image(); img.src = url; await img.decode()",
      },
      {
        label: "drawImage",
        detail: "canvas.getContext('2d').drawImage(img, 0, 0, pxW, pxH)",
      },
      {
        label: "cache",
        detail: "Map<(props, pxW, pxH), HTMLCanvasElement>",
      },
    ];

    const printRecipe = () => {
       
      console.log("%cRecipe", PILL("#ffd451"));
      let i = 0;
      const id = window.setInterval(() => {
        const s = RECIPE_STEPS[i];
        printRecipeLine(i + 1, s.label, s.detail, true);
        i += 1;
        if (i >= RECIPE_STEPS.length) {
          window.clearInterval(id);
           
          console.log(
            "%c One DOM node per instance. Pixel-identical to the SVG.",
            `color:#a7f3d0;${MONO_FONT};font-size:12px;font-weight:600;margin-top:4px;`,
          );
        }
      }, 220);
    };

    // Pixel-by-pixel "scanline" reveal in the console using block
    // characters with shifting color — a small visual nod to the
    // rasterization pipeline.
    const printScanline = () => {
       
      console.log("%cScanline · rasterizing…", PILL("#fdd01d"));
      const W = 48;
      const H = 9;
      const rows: string[] = [];
      // Pre-build the rows so we can animate by *count*, not regenerate.
      for (let y = 0; y < H; y += 1) {
        let row = "";
        for (let x = 0; x < W; x += 1) {
          // Diagonal "wave" that lights up bits unpredictably.
          const v = Math.sin((x + y * 2) * 0.55) * 0.5 + 0.5;
          row += v > 0.55 ? "█" : v > 0.3 ? "▓" : "░";
        }
        rows.push(row);
      }
      let i = 0;
      const id = window.setInterval(() => {
        const color = gradientColor(i / (rows.length - 1));
         
        console.log(
          `%c${rows[i]}`,
          `${MONO_FONT};color:${color};font-size:11px;line-height:1.02;letter-spacing:0;`,
        );
        i += 1;
        if (i >= rows.length) {
          window.clearInterval(id);
           
          console.log(
            "%c ✓ decoded · 1 bitmap blitted",
            `color:#86efac;${MONO_FONT};font-size:11.5px;font-weight:600;`,
          );
        }
      }, 90);
    };

    // Type-writer rasterization of arbitrary text — characters fade
    // in left-to-right using the gold gradient.
    const printRasterize = (input?: string) => {
      const text = (input ?? "rasterize: typed by console").slice(0, 64);
       
      console.log("%cRasterize", PILL("#ffd451"));
      let i = 1;
      const id = window.setInterval(() => {
        const slice = text.slice(0, i);
        const color = gradientColor(i / text.length);
        const padding = "░".repeat(Math.max(0, text.length - i));
         
        console.log(
          `%c${slice}%c${padding}`,
          `${MONO_FONT};color:${color};font-size:13px;font-weight:600;`,
          `${MONO_FONT};color:#3a3a44;font-size:13px;`,
        );
        i += 1;
        if (i > text.length) {
          window.clearInterval(id);
           
          console.log(
            "%c ✓ decoded",
            `color:#86efac;${MONO_FONT};font-size:11.5px;font-weight:600;`,
          );
        }
      }, 60);
    };

    const printStats = () => {
      const s = getBoosterCacheStats();
       
      console.log("%cBitmap cache · live", PILL("#ffd451"));
       
      console.table({
        Entries: s.size,
        Hits: s.hits,
        Misses: s.misses,
        "In flight": s.pending,
      });
      const ratio =
        s.hits + s.misses === 0
          ? 0
          : Math.round((s.hits / (s.hits + s.misses)) * 100);
       
      console.log(
        `%c hit ratio · ${ratio}%`,
        `color:${ratio >= 80 ? "#86efac" : ratio >= 50 ? "#fdd01d" : "#fca5a5"};${MONO_FONT};font-size:12px;font-weight:600;`,
      );
    };

    const printAbout = () => {
       
      console.log("%cAbout", PILL("#ffd451"));
       
      console.log(
        "%cSVG → Canvas is a tutorial-as-implementation: every step on the page runs the actual code it teaches. Open the network tab — there's no rasterization service, no worker pool, no canvas library. Just renderToStaticMarkup, a data URL, Image.decode(), and drawImage. The cache is a Map. The whole pipeline fits on a screen.",
        `${MONO_FONT};color:#d4d4dc;font-size:12px;line-height:1.6;`,
      );
    };

    const printHelp = () => {
       
      console.log("%csvgcanvas · commands", PILL("#ffd451"));
       
      console.table([
        { command: "svgcanvas.recipe()", description: "Animated 6-step recipe" },
        { command: "svgcanvas.scanline()", description: "Rasterization animation" },
        { command: "svgcanvas.rasterize(text?)", description: "Type-writer reveal" },
        { command: "svgcanvas.stats()", description: "Live cache numbers + hit ratio" },
        { command: "svgcanvas.about()", description: "What this site is" },
        { command: "svgcanvas.clear()", description: "Clear + reprint banner" },
        { command: "svgcanvas.help()", description: "This table" },
      ]);
    };

    type Api = {
      help: () => void;
      recipe: () => void;
      scanline: () => void;
      rasterize: (text?: string) => void;
      stats: () => void;
      about: () => void;
      clear: () => void;
    };

    const api: Api = {
      help: printHelp,
      recipe: printRecipe,
      scanline: printScanline,
      rasterize: printRasterize,
      stats: printStats,
      about: printAbout,
      clear: () => {
         
        console.clear();
        printBanner();
         
        console.log(
          "%cType svgcanvas.help() for commands.",
          `color:#fdd01d;${MONO_FONT};font-size:12px;font-weight:600;margin-top:4px;`,
        );
      },
    };

    (window as typeof window & { svgcanvas: Api }).svgcanvas = api;

    printBanner();
     
    console.log(
      "%cThe page is a live tutorial. So is this console.",
      `color:#c4b5fd;${MONO_FONT};font-size:12px;font-weight:500;margin-top:6px;`,
    );
     
    console.log(
      "%c Type %csvgcanvas.help()%c for interactive commands.",
      `color:#9a9aa6;${MONO_FONT};font-size:12px;`,
      `color:#fdd01d;${MONO_FONT};font-size:12px;font-weight:700;`,
      `color:#9a9aa6;${MONO_FONT};font-size:12px;`,
    );
  }, []);

  return null;
}
