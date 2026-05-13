/**
 * Logo — the same glyph that ships as the browser favicon, paired
 * with the wordmark "SVG → Canvas". Pinned top-left, mirrored
 * across the page from the MouseEyes widget on the right.
 *
 * The glyph is intentionally re-rendered inline (not as an <img>
 * pointing at /favicon.svg) so it can:
 *   - inherit page CSS variables (gold accent), making the gold
 *     identical on both the curve and the page,
 *   - get a subtle hover animation on the rasterized pixel blocks,
 *     so the icon hints at the tutorial's whole idea on first hover.
 */
export function Logo() {
  return (
    <a
      href="#"
      className="logo"
      aria-label="SVG → Canvas — back to top"
      title="Back to top"
    >
      <span className="logo__icon" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="32" height="32">
          {/* Canvas frame */}
          <rect width="32" height="32" rx="7" fill="#003060" />

          {/* Vector segment — the smooth curve */}
          <path
            d="M 5 11 Q 10 6, 14 11 T 17 16"
            stroke="var(--color-accent, #FDD01D)"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Raster segment — three pixel blocks */}
          <g fill="var(--color-accent, #FDD01D)" className="logo__pixels">
            <rect
              x="17"
              y="15.5"
              width="3"
              height="3"
              rx="0.4"
              className="logo__pixel logo__pixel--1"
            />
            <rect
              x="20.6"
              y="18.6"
              width="3"
              height="3"
              rx="0.4"
              className="logo__pixel logo__pixel--2"
            />
            <rect
              x="24"
              y="22"
              width="3.6"
              height="3.6"
              rx="0.5"
              className="logo__pixel logo__pixel--3"
            />
          </g>
        </svg>
      </span>

      <span className="logo__text">
        <span className="logo__word">SVG</span>
        <span className="logo__arrow" aria-hidden="true">
          →
        </span>
        <span className="logo__word logo__word--accent">Canvas</span>
      </span>
    </a>
  );
}
