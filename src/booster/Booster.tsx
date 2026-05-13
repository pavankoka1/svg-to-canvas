import type { HTMLAttributes } from "react";
import { forwardRef, useId } from "react";

import { BoosterSvg } from "./BoosterSvg";
import {
  ACTIVE_FILL_GRADIENT,
  BLOB_SHADOW_FLOOD,
  BORDER_GRADIENT,
  INACTIVE_BORDER,
  INACTIVE_FILL,
  MULTIPLIER,
  type BallColors,
} from "./constants";

import styles from "./Booster.module.css";

/**
 * Booster — ported from /games/pachinkoparadise/src/components/booster/Booster.tsx
 *
 * The wrapper that resolves color → gradients / paints, mints per-instance
 * SVG ids so multiple `<Booster>`s on the page don't share `url(#…)`
 * lookups, and renders the live `<BoosterSvg>`.
 */

export interface BoosterProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  color: BallColors;
  isPrefix?: boolean;
  active?: boolean;
  bare?: boolean;
  hoistedDefs?: boolean;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

export const Booster = forwardRef<HTMLDivElement, BoosterProps>(
  function Booster(
    {
      value,
      color,
      isPrefix = false,
      active = true,
      bare = false,
      hoistedDefs = false,
      style,
      className,
      ...rest
    },
    ref,
  ) {
    const uid = sanitizeId(useId());
    const id = `pk-${uid}-${color}`;

    const hoistedIds = {
      fillGradId: `pk-fill-${color}`,
      borderGradId: `pk-border-${color}`,
      fillClipId: `${id}-fc`,
      strokeMaskId: `${id}-sm`,
      blobFilterId: active
        ? `pk-blob-${color}`
        : `pk-blob-${color}-inactive`,
      bsFilterId: "pk-bs",
    };
    const inlineIds = {
      fillGradId: `${id}-fg`,
      borderGradId: `${id}-bg`,
      fillClipId: `${id}-fc`,
      strokeMaskId: `${id}-sm`,
      blobFilterId: `${id}-blob`,
      bsFilterId: `${id}-bs`,
    };
    const ids = hoistedDefs ? hoistedIds : inlineIds;

    const label = isPrefix ? `${MULTIPLIER}${value}` : `${value}${MULTIPLIER}`;
    const fillStops = ACTIVE_FILL_GRADIENT[color].stops;
    const borderStops = BORDER_GRADIENT[color].stops;
    const blobFlood = active
      ? BLOB_SHADOW_FLOOD[color].active
      : BLOB_SHADOW_FLOOD[color].inactive;

    const fillPaint = active
      ? `url(#${ids.fillGradId})`
      : INACTIVE_FILL[color];
    const borderPaint = active
      ? `url(#${ids.borderGradId})`
      : INACTIVE_BORDER[color];

    const svg = (
      <BoosterSvg
        ids={ids}
        label={label}
        fillStops={fillStops}
        borderStops={borderStops}
        blobFlood={blobFlood}
        active={active}
        fillPaint={fillPaint}
        borderPaint={borderPaint}
        hoistedDefs={hoistedDefs}
        isPrefix={isPrefix}
      />
    );

    return (
      <div
        ref={ref}
        className={
          className ? `${styles.booster} ${className}` : styles.booster
        }
        style={style}
        {...rest}
        data-pp-booster=""
        data-pp-booster-value={String(value)}
      >
        {bare ? svg : <div className={styles.booster__firstLayer}>{svg}</div>}
      </div>
    );
  },
);
