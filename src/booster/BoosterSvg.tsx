import type { CSSProperties, FC, ReactNode } from "react";

import {
  BLOB_SHADOW,
  BORDER_RING_FLOOD,
  BORDER_SHADOW,
  MULTIPLIER,
  STROKE_MASK_WIDTH,
  SVG_VIEW_H,
  SVG_VIEW_W,
  blobFloodToCssColor,
  type BlobShadowFlood,
  type GradientStop,
} from "./constants";

import styles from "./Booster.module.css";

/**
 * BoosterSvg — ported verbatim from the pachinkoparadise component
 * library so the canvas pipeline can serialize *this exact component*
 * to a string via `renderToStaticMarkup`.
 *
 * Source: /games/pachinkoparadise/src/components/booster/BoosterSvg.tsx
 *
 * Two things matter for the canvas pipeline downstream:
 *
 *   1. Classes come from a CSS module → the rendered output has hashed
 *      class names (e.g. `_booster__value_abc123`). The rasterizer
 *      injects an inline `<style>` block into the serialized SVG that
 *      targets the same hashed names, so the rasterized bitmap picks
 *      up the right typography even though the isolated SVG renderer
 *      can't see the parent document's stylesheet.
 *
 *   2. The font (`PP-plinko-new-ui`) is loaded as a base64 woff2 inside
 *      that same `<style>` block — the SVG-in-img sandbox doesn't see
 *      document-level `@font-face` rules.
 */

export interface BoosterSvgIds {
  fillGradId: string;
  borderGradId: string;
  fillClipId: string;
  strokeMaskId: string;
  blobFilterId: string;
  bsFilterId: string;
}

export interface BoosterSvgProps {
  ids: BoosterSvgIds;
  label: string;
  fillStops: GradientStop[];
  borderStops: GradientStop[];
  blobFlood: BlobShadowFlood;
  active: boolean;
  fillPaint: string;
  borderPaint: string;
  /** When true, gradients + blob + ring filters live in `<BoosterSprite />`. */
  hoistedDefs?: boolean;
  isPrefix?: boolean;
}

export const BoosterSvg: FC<BoosterSvgProps> = ({
  ids: {
    fillGradId,
    borderGradId,
    fillClipId,
    strokeMaskId,
    blobFilterId,
    bsFilterId,
  },
  label,
  fillStops,
  borderStops,
  blobFlood,
  active,
  fillPaint,
  borderPaint,
  hoistedDefs = false,
  isPrefix = false,
}) => {
  const textProps = {
    x: "50%",
    y: "50%",
    className: styles.booster__value,
    dominantBaseline: "central" as const,
    textAnchor: "middle" as const,
  };

  const hoistedLightweight = Boolean(hoistedDefs);

  let hoistedSvgStyle: CSSProperties | undefined;
  if (hoistedLightweight) {
    hoistedSvgStyle = {
      ["--pp-booster-blob-dx" as string]: `${BLOB_SHADOW.dx}px`,
      ["--pp-booster-blob-dy" as string]: `${BLOB_SHADOW.dy}px`,
      ["--pp-booster-blob-color" as string]: blobFloodToCssColor(blobFlood),
    } as CSSProperties;
  } else {
    hoistedSvgStyle = undefined;
  }

  const renderInnerLabel = (): ReactNode => {
    if (isPrefix) {
      return (
        <>
          <tspan className={styles.booster__sign} dy="-3">
            {MULTIPLIER}
          </tspan>
          <tspan dy="3">{label.slice(1)}</tspan>
        </>
      );
    }
    if (label.startsWith(MULTIPLIER)) {
      return (
        <>
          <tspan className={styles.booster__sign} dy="-3">
            {MULTIPLIER}
          </tspan>
          <tspan dy="3">{label.slice(1)}</tspan>
        </>
      );
    }
    if (label.endsWith(MULTIPLIER)) {
      return (
        <>
          <tspan>{label.slice(0, -1)}</tspan>
          <tspan className={styles.booster__sign} dy="-3">
            {MULTIPLIER}
          </tspan>
          <tspan dy="3" style={{ fontSize: 0 }}>
            {""}
          </tspan>
        </>
      );
    }
    return label;
  };

  return (
    <svg
      className={`${styles.booster__svg}${hoistedLightweight ? ` ${styles.booster__svg_hoistedLightweight}` : ""}`}
      style={hoistedSvgStyle}
      viewBox={`0 0 ${SVG_VIEW_W} ${SVG_VIEW_H}`}
      preserveAspectRatio="xMidYMid meet"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {!hoistedDefs && active && (
          <>
            <linearGradient
              id={fillGradId}
              x1="0%"
              y1="100%"
              x2="0%"
              y2="0%"
            >
              {fillStops.map((s) => (
                <stop key={s.offset} offset={s.offset} stopColor={s.color} />
              ))}
            </linearGradient>

            <linearGradient
              id={borderGradId}
              x1="0%"
              y1="100%"
              x2="0%"
              y2="0%"
            >
              {borderStops.map((s) => (
                <stop key={s.offset} offset={s.offset} stopColor={s.color} />
              ))}
            </linearGradient>
          </>
        )}

        {!hoistedDefs && (
          <>
            <filter
              id={blobFilterId}
              x="-50%"
              y="-50%"
              width="200%"
              height="200%"
              colorInterpolationFilters="sRGB"
            >
              {BLOB_SHADOW.blur > 0 ? (
                <>
                  <feGaussianBlur
                    in="SourceAlpha"
                    stdDeviation={BLOB_SHADOW.blur}
                    result="blobBlur"
                  />
                  <feOffset
                    in="blobBlur"
                    dx={BLOB_SHADOW.dx}
                    dy={BLOB_SHADOW.dy}
                    result="offsetBlur"
                  />
                </>
              ) : (
                <feOffset
                  in="SourceAlpha"
                  dx={BLOB_SHADOW.dx}
                  dy={BLOB_SHADOW.dy}
                  result="offsetBlur"
                />
              )}
              <feFlood
                floodColor={blobFlood.floodColor}
                floodOpacity={blobFlood.floodOpacity}
                result="color"
              />
              <feComposite
                in="color"
                in2="offsetBlur"
                operator="in"
                result="shadow"
              />
              <feMerge>
                <feMergeNode in="shadow" />
              </feMerge>
            </filter>

            <filter
              id={bsFilterId}
              x="-35%"
              y="-35%"
              width="170%"
              height="170%"
              colorInterpolationFilters="sRGB"
            >
              {BORDER_SHADOW.blur > 0 ? (
                <>
                  <feGaussianBlur
                    in="SourceAlpha"
                    stdDeviation={BORDER_SHADOW.blur}
                    result="ringBlur"
                  />
                  <feOffset
                    in="ringBlur"
                    dx={BORDER_SHADOW.dx}
                    dy={BORDER_SHADOW.dy}
                    result="ringOffset"
                  />
                </>
              ) : (
                <feOffset
                  in="SourceAlpha"
                  dx={BORDER_SHADOW.dx}
                  dy={BORDER_SHADOW.dy}
                  result="ringOffset"
                />
              )}
              <feFlood
                floodColor={BORDER_RING_FLOOD.floodColor}
                floodOpacity={BORDER_RING_FLOOD.floodOpacity}
                result="ringFlood"
              />
              <feComposite
                in="ringFlood"
                in2="ringOffset"
                operator="in"
                result="ringShadow"
              />
              <feMerge>
                <feMergeNode in="ringShadow" />
              </feMerge>
            </filter>
          </>
        )}

        <clipPath id={fillClipId}>
          <text {...textProps} fill="black">
            {renderInnerLabel()}
          </text>
        </clipPath>

        <mask id={strokeMaskId}>
          <text
            {...textProps}
            fill="white"
            stroke="white"
            strokeWidth={STROKE_MASK_WIDTH}
            strokeLinejoin="round"
          >
            {renderInnerLabel()}
          </text>
          <text {...textProps} fill="black">
            {renderInnerLabel()}
          </text>
        </mask>
      </defs>

      {hoistedLightweight ? null : (
        <g filter={`url(#${blobFilterId})`}>
          <text
            {...textProps}
            fill="black"
            stroke="black"
            strokeWidth={BLOB_SHADOW.spread}
            strokeLinejoin="round"
          >
            {renderInnerLabel()}
          </text>
        </g>
      )}

      <rect
        width="100%"
        height="100%"
        fill={fillPaint}
        clipPath={`url(#${fillClipId})`}
      />

      {hoistedLightweight ? (
        <rect
          width="100%"
          height="100%"
          fill={borderPaint}
          mask={`url(#${strokeMaskId})`}
        />
      ) : (
        <>
          <rect
            width="100%"
            height="100%"
            fill={borderPaint}
            mask={`url(#${strokeMaskId})`}
            filter={`url(#${bsFilterId})`}
          />

          <rect
            width="100%"
            height="100%"
            fill={borderPaint}
            mask={`url(#${strokeMaskId})`}
          />
        </>
      )}
    </svg>
  );
};

