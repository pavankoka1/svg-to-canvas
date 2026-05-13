import fontUrl from "../assets/fonts/PLINKO-font-ui-26.woff2?url";

/**
 * Embeds the booster font (`PP-plinko-new-ui`, shipped as a small ~1.8KB
 * woff2) so SVG-in-img rasterization can use it.
 *
 * Why this is necessary
 * ---------------------
 * When you load an SVG into an `<img>` (which is what the canvas
 * pipeline does — Blob/data URL → `Image` → `drawImage`), the SVG is
 * rendered in an **isolated** context. Document-level `@font-face`
 * rules and the parent stylesheet are invisible. The fix is to embed
 * the font directly in the SVG's own `<style>` block using a data URL.
 *
 * Lifetime
 * --------
 * The font fetch happens once per session, the base64 string is cached
 * in module state, and `loadBoosterFontDataUrl()` returns the cached
 * value synchronously on every subsequent call.
 */

const FONT_FAMILY = "PP-plinko-new-ui";

let cachedDataUrl: string | null = null;
let inflight: Promise<string> | null = null;

export function getBoosterFontFamily(): string {
  return FONT_FAMILY;
}

/**
 * Returns the font as a `data:font/woff2;base64,…` URL.
 *
 * Subsequent calls return synchronously via a resolved Promise — the
 * caller can `await` once at boot and skip the round-trip on the hot
 * path.
 */
export function loadBoosterFontDataUrl(): Promise<string> {
  if (cachedDataUrl !== null) return Promise.resolve(cachedDataUrl);
  if (inflight !== null) return inflight;

  inflight = (async () => {
    const response = await fetch(fontUrl);
    if (!response.ok) {
      throw new Error(
        `Failed to fetch booster font (${response.status} ${response.statusText})`,
      );
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const base64 = base64Encode(bytes);
    cachedDataUrl = `data:font/woff2;base64,${base64}`;
    inflight = null;
    return cachedDataUrl;
  })();
  return inflight;
}

function base64Encode(bytes: Uint8Array): string {
  // For tiny payloads (~2KB) the simple chunked approach is fastest and
  // avoids `String.fromCharCode(...big_array)` stack-overflow risks.
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, Math.min(i + chunk, bytes.length)),
    );
  }
  return btoa(binary);
}
